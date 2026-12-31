import { Inject, Injectable, Logger, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import { DomainsRepository } from './domains.repository';
import { DomainsExpirationService } from './domains-expiration/domains-expiration.service';
import { CreateDomainInput, FindDomainsByUserInput } from './domains.interfaces';
import { NotificationsService } from '@src/notifications/notifications.service';
import { DomainsConfig, domainsConfig } from '@src/config/domains.config';
import { DomainsOwnershipService } from './domains-ownership/domains-ownership.service';
import { Domain, NotificationTopic } from '@prisma/client';
import { SslCertificatesService } from './ssl-certificates/ssl-certificates.service';

const SEVEN_DAYS = 60 * 60 * 24 * 7 * 1000;
const THIRTY_DAYS = 60 * 60 * 24 * 30 * 1000;

@Injectable()
export class DomainsService {
  private readonly logger = new Logger(DomainsService.name);
  private readonly NOTIFICATION_THRESHOLD = SEVEN_DAYS;
  private readonly EXPIRATION_THRESHOLD = THIRTY_DAYS;

  constructor(
    private readonly domainsRepository: DomainsRepository,
    private readonly expirationService: DomainsExpirationService,
    private readonly notificationsService: NotificationsService,
    private readonly sslCertificateService: SslCertificatesService,
    private readonly ownershipService: DomainsOwnershipService,
    @Inject(domainsConfig.KEY) private readonly config: DomainsConfig,
  ) {}

  public async create(name: string, userId: string) {
    const input: CreateDomainInput = { name: name.toLowerCase(), userId };
    const domain = await this.domainsRepository.create(input);

    this.logger.log(`Domain created: ${domain.name} (ID: ${domain.id}) for user ${userId}`);

    if (!this.isVerificationPending(domain)) {
      this.startChecks(domain);
    }

    return domain;
  }

  /** Domain is not checked until its owner proves that it belongs to them. */
  public isVerificationPending({ verifiedAt }: Pick<Domain, 'verifiedAt'>): boolean {
    return this.config.verificationRequired && !verifiedAt;
  }

  public async verifyWithUser(id: string, userId: string) {
    const domain = await this.findDomainWithUserValidation(id, userId);
    if (domain.verifiedAt) {
      return domain;
    }

    const isOwner = await this.ownershipService.hasVerificationRecord(domain.name, domain.verificationToken);
    if (!isOwner) {
      throw new UnprocessableEntityException('DNS record not found. New records can be visible after some time');
    }

    const verifiedDomain = await this.domainsRepository.markAsVerified(id);
    this.logger.log(`Domain verified: ${domain.name} (ID: ${id}) for user ${userId}`);
    this.startChecks(verifiedDomain);

    return verifiedDomain;
  }

  public async addHostnameWithUser(id: string, userId: string, name: string) {
    const domain = await this.findDomainWithUserValidation(id, userId);
    this.assertVerified(domain);

    const hostname = name.toLowerCase();
    // ownership of other domains is not verified
    if (!hostname.endsWith(`.${domain.name.toLowerCase()}`)) {
      throw new UnprocessableEntityException(`${hostname} is not a subdomain of ${domain.name}`);
    }

    this.logger.log(`Adding hostname ${hostname} to domain ${domain.name} (ID: ${id})`);
    return this.sslCertificateService.addHostname(id, hostname);
  }

  private async getExpirationMetadata(name: string) {
    try {
      return await this.expirationService.getExpirationMetadata(name);
    } catch (error) {
      this.logger.warn(`Whois server did not respond for domain ${name}: ${(error as Error).message}`);
      throw new UnprocessableEntityException('The registry of this domain is not responding. Try again later');
    }
  }

  private assertVerified(domain: Domain) {
    if (this.isVerificationPending(domain)) {
      throw new UnprocessableEntityException('Ownership of the domain is not verified');
    }
  }

  private startChecks({ id }: Domain) {
    this.updateDomainExpirationDates(id).catch((error: Error) =>
      this.logger.error(`Error updating domain expiration date: ${error.message}`),
    );
  }

  public async findAllWithUser(userId: string) {
    const input: FindDomainsByUserInput = { userId };
    return this.domainsRepository.findAllWithUser(input);
  }

  public async findOneWithUser(id: string, userId: string) {
    return this.findDomainWithUserValidation(id, userId);
  }

  public async removeWithUser(id: string, userId: string) {
    const domain = await this.findDomainWithUserValidation(id, userId);
    this.logger.log(`Removing domain: ${domain.name} (ID: ${id}) for user ${userId}`);
    return this.domainsRepository.removeWithUser({ id });
  }

  public async updateDomainExpirationDateWithUser(id: string, userId: string) {
    await this.findDomainWithUserValidation(id, userId);
    return this.updateDomainExpirationDates(id);
  }

  public async findAll() {
    return this.domainsRepository.findAll();
  }

  public async findOne(id: string) {
    return this.findDomainWithValidation(id);
  }

  public async remove(id: string) {
    const domain = await this.findDomainWithValidation(id);
    this.logger.log(`Removing domain: ${domain.name} (ID: ${id})`);
    return this.domainsRepository.remove({ id });
  }

  public async updateDomainExpirationDates(id: string) {
    const domain = await this.findDomainWithValidation(id);
    this.assertVerified(domain);

    // certificates do not depend on whois, so they are checked even if it fails
    this.sslCertificateService
      .queueDomainRefresh(id)
      .catch((error: Error) => this.logger.error(`Error queueing SSL certificates refresh: ${error.message}`));

    const expirationMetadata = await this.getExpirationMetadata(domain.name);

    if (!expirationMetadata) {
      await this.notificationsService.createNotification(domain.userId, {
        message: `Error updating expiration date for domain ${domain.name}`,
        topic: NotificationTopic.DOMAIN_EXPIRATION,
      });
      throw new UnprocessableEntityException('Could not get expiration date');
    }

    const updatedDomain = await this.domainsRepository.updateExpirationMetadata({
      id,
      // registries limit the number of requests, then responses do not contain the date, but it is still valid
      expirationDate: expirationMetadata.expirationDate ?? domain.expirationDate,
      renewalDate: expirationMetadata.renewalDate ?? domain.renewalDate,
    });
    const isExpiringSoon =
      updatedDomain.expirationDate &&
      updatedDomain.expirationDate < new Date(Date.now() + this.EXPIRATION_THRESHOLD) &&
      updatedDomain.expirationDate > new Date();
    const wasNotRecentlyNotified =
      updatedDomain.lastNotifiedAt === null ||
      updatedDomain.lastNotifiedAt < new Date(Date.now() - this.NOTIFICATION_THRESHOLD);

    if (isExpiringSoon && wasNotRecentlyNotified) {
      this.logger.log(`Creating notification for domain: ${updatedDomain.name}`);
      await this.notificationsService.createNotification(
        updatedDomain.userId,
        {
          message: `Domain ${updatedDomain.name} is expiring on ${updatedDomain.expirationDate?.toISOString()}`,
          topic: NotificationTopic.DOMAIN_EXPIRATION,
        },
        { sendEmail: true },
      );
      await this.domainsRepository.updateLastNotifiedAt(updatedDomain.id);
    }

    return updatedDomain;
  }

  private async findDomainWithValidation(id: string) {
    if (!id) {
      throw new UnprocessableEntityException('Id is required');
    }

    const domain = await this.domainsRepository.findOne({ id });
    if (!domain) {
      throw new NotFoundException(`Domain with ID ${id} not found`);
    }

    return domain;
  }

  private async findDomainWithUserValidation(id: string, userId: string) {
    if (!id || !userId) {
      throw new UnprocessableEntityException('Id and userId are required');
    }

    const domain = await this.domainsRepository.findOneWithUserWithCertificates({ id, userId });
    if (!domain) {
      throw new NotFoundException(`Domain with ID ${id} not found for user ${userId}`);
    }

    return domain;
  }
}

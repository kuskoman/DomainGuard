import { Inject, Injectable, Logger } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Domain, NotificationTopic } from '@prisma/client';
import { Queue } from 'bullmq';
import { DomainsConfig, domainsConfig } from '@src/config/domains.config';
import { SslCertificatesRepository } from '@src/domains/ssl-certificates/ssl-certificates.repository';
import { SslCertificatesService } from '@src/domains/ssl-certificates/ssl-certificates.service';
import { CrtshService } from '@src/lib/crtsh/crtsh.service';
import { NOTIFICATIONS_QUEUE } from '@src/lib/queue/queue.const';
import { NotificationJobData } from '@src/lib/queue/queue.interfaces';
import { NOT_PUBLIC_ADDRESS_CODE } from './publicLookup';
import { SslCheckerService } from './ssl-checker.service';

const DAY = 60 * 60 * 24 * 1000;
const SEVEN_DAYS = DAY * 7;
const CRTSH_TIMEOUT = 60 * 1000;

const DEFAULT_CHECK_ERROR = 'Could not connect to the host';
const CHECK_ERRORS: Record<string, string> = {
  ENOTFOUND: 'Hostname not found',
  ECONNREFUSED: 'Connection refused',
  [NOT_PUBLIC_ADDRESS_CODE]: 'Hostname does not have a public address',
  ETIMEDOUT: 'Connection timed out',
};

@Injectable()
export class SslWorkerService {
  private readonly logger = new Logger(SslWorkerService.name);
  private readonly NOTIFICATION_THRESHOLD = SEVEN_DAYS;
  private readonly EXPIRATION_THRESHOLD = SEVEN_DAYS;

  constructor(
    private readonly crtshService: CrtshService,
    private readonly sslCheckerService: SslCheckerService,
    private readonly sslCertificatesRepository: SslCertificatesRepository,
    private readonly sslCertificatesService: SslCertificatesService,
    @InjectQueue(NOTIFICATIONS_QUEUE) private readonly notificationsQueue: Queue<NotificationJobData>,
    @Inject(domainsConfig.KEY) private readonly config: DomainsConfig,
  ) {}

  /**
   * Queues a check of all known certificates, and then finds new hostnames of the domain.
   * crt.sh is often slow or unavailable, so certificate of the domain itself is always checked without it.
   */
  public async refreshDomain(domainId: string) {
    const domain = await this.sslCertificatesRepository.findDomainById(domainId);
    this.logger.log(`Refreshing SSL certificates for domain: ${domain.name} (ID: ${domain.id})`);

    await this.saveNewHostnames(domain, [domain.name]);
    const knownCertificates = await this.sslCertificatesRepository.findCertificatesByDomainId(domain.id);
    await this.queueChecks(knownCertificates);

    const hostnames = await this.crtshService.getHostnames(domain.name, { axiosConfig: { timeout: CRTSH_TIMEOUT } });
    // a certificate can be shared with domains of someone else
    const ownHostnames = hostnames.filter((name) => name === domain.name || name.endsWith(`.${domain.name}`));
    const newHostnames = await this.saveNewHostnames(domain, ownHostnames);
    this.logger.log(`Found ${newHostnames.length} new hostnames for domain: ${domain.name}`);

    const certificates = await this.sslCertificatesRepository.findCertificatesByDomainId(domain.id);
    await this.queueChecks(certificates.filter(({ hostname }) => newHostnames.includes(hostname)));
  }

  private async saveNewHostnames(domain: Domain, hostnames: string[]) {
    const newHostnames = await this.sslCertificatesRepository.findNewHostnames(domain.id, hostnames);
    if (newHostnames.length > 0) {
      await this.sslCertificatesRepository.createMultipleHostnames(domain, newHostnames);
    }
    return newHostnames;
  }

  private async queueChecks(certificates: { id: string }[]) {
    await Promise.all(certificates.map(({ id }) => this.sslCertificatesService.queueCertificateCheck(id)));
  }

  public async checkCertificate(certificateId: string) {
    const certificate = await this.sslCertificatesRepository.findOneWithDomain(certificateId);
    if (!certificate) {
      this.logger.warn(`Certificate with ID ${certificateId} not found`);
      return;
    }

    const { hostname, lastNotifiedAt, domain } = certificate;
    // the domain could have been added when verification was not required
    if (this.config.verificationRequired && !domain.verifiedAt) {
      this.logger.warn(`Skipping certificate of ${hostname}, the domain is not verified`);
      return;
    }

    let expirationDate: Date;
    try {
      expirationDate = await this.sslCheckerService.checkSslExpiration(hostname);
    } catch (error) {
      // hostnames found in crt.sh are often not available publicly, so this is not an exceptional situation
      const { message, code } = error as NodeJS.ErrnoException;
      this.logger.warn(`Could not check certificate of ${hostname}: ${message}`);
      await this.sslCertificatesRepository.updateLastError(certificateId, this.getPublicError(code));
      return;
    }

    await this.sslCertificatesRepository.updateCertificateExpirationDate(certificateId, expirationDate);
    this.logger.log(`Updated expiration date for certificate: ${hostname}`);

    if (this.isExpiringSoon(expirationDate) && this.wasNotRecentlyNotified(lastNotifiedAt)) {
      await this.queueNotification(domain.userId, hostname, expirationDate);
      await this.sslCertificatesRepository.updateLastNotifiedAt(certificateId);
    }
  }

  /** Original messages contain IP addresses, which could reveal the internal network, so they are only logged. */
  private getPublicError(code?: string): string {
    return (code && CHECK_ERRORS[code]) || DEFAULT_CHECK_ERROR;
  }

  private wasNotRecentlyNotified(lastNotifiedAt: Date | null): boolean {
    return lastNotifiedAt === null || lastNotifiedAt < new Date(Date.now() - this.NOTIFICATION_THRESHOLD);
  }

  private isExpiringSoon(expirationDate: Date): boolean {
    return expirationDate < new Date(Date.now() + this.EXPIRATION_THRESHOLD) && expirationDate > new Date();
  }

  private async queueNotification(userId: string, hostname: string, expirationDate: Date) {
    const expiresOn = expirationDate.toISOString();
    const expiresIn = Math.floor((expirationDate.getTime() - Date.now()) / DAY);

    await this.notificationsQueue.add('create', {
      userId,
      data: {
        message: `Certificate for ${hostname} is expiring on ${expiresOn} (${expiresIn} days)`,
        topic: NotificationTopic.SSL_EXPIRATION,
      },
    });
    this.logger.log(`Notification queued for certificate: ${hostname}`);
  }
}

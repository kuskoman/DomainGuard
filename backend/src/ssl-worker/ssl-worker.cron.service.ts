import { Inject, Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { DomainsConfig, domainsConfig } from '@src/config/domains.config';
import { SslCertificatesRepository } from '@src/domains/ssl-certificates/ssl-certificates.repository';
import { SslCertificatesService } from '@src/domains/ssl-certificates/ssl-certificates.service';

@Injectable()
export class SslWorkerCronService {
  private readonly logger = new Logger(SslWorkerCronService.name);

  constructor(
    private readonly sslCertificatesService: SslCertificatesService,
    private readonly sslCertificatesRepository: SslCertificatesRepository,
    @Inject(domainsConfig.KEY) private readonly config: DomainsConfig,
  ) {}

  @Cron('0 1/2 * * *') // At minute 0 past every 2nd hour from 1 through 23.
  public async queueAllDomains() {
    const allDomains = await this.sslCertificatesRepository.findAllDomains(this.config.verificationRequired);
    await Promise.all(allDomains.map(({ id }) => this.sslCertificatesService.queueDomainRefresh(id)));
    this.logger.log(`Queued SSL certificates refresh for ${allDomains.length} domains`);
  }
}

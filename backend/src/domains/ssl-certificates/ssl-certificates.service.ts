import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { SSL_CERTIFICATES_QUEUE } from '@src/lib/queue/queue.const';
import { SslCertificatesJob, SslCertificatesJobData } from '@src/lib/queue/queue.interfaces';
import { SslCertificatesRepository } from './ssl-certificates.repository';

const CRTSH_ATTEMPTS = 5;
const CRTSH_RETRY_DELAY = 30 * 1000;

/** Certificates are checked by a separate process (see src/ssl-worker), this service only queues the work. */
@Injectable()
export class SslCertificatesService {
  private readonly logger = new Logger(SslCertificatesService.name);

  constructor(
    private readonly sslCertificatesRepository: SslCertificatesRepository,
    @InjectQueue(SSL_CERTIFICATES_QUEUE) private readonly queue: Queue<SslCertificatesJobData>,
  ) {}

  public async findOneWithUser(id: string, userId: string) {
    const certificate = await this.sslCertificatesRepository.findOneWithUser(id, userId);
    if (!certificate) {
      throw new NotFoundException(`Certificate with ID ${id} not found`);
    }

    return certificate;
  }

  public async queueCertificateRefreshWithUser(id: string, userId: string) {
    const certificate = await this.findOneWithUser(id, userId);
    await this.queueCertificateCheck(certificate.id);
  }

  public async addHostname(domainId: string, hostname: string) {
    const certificate = await this.sslCertificatesRepository.saveManualHostname(domainId, hostname);
    this.queueCertificateCheck(certificate.id).catch((error: Error) =>
      this.logger.error(`Error queueing check of certificate ${certificate.id}: ${error.message}`),
    );

    return certificate;
  }

  /** Jobs are deduplicated, so queueing a domain that is already waiting or being processed does nothing. */
  public async queueDomainRefresh(domainId: string) {
    this.logger.log(`Queueing certificates refresh for domain ${domainId}`);
    await this.queue.add(
      SslCertificatesJob.RefreshDomain,
      { domainId },
      {
        deduplication: { id: `domain-${domainId}` },
        attempts: CRTSH_ATTEMPTS,
        backoff: { type: 'exponential', delay: CRTSH_RETRY_DELAY },
      },
    );
  }

  public async queueCertificateCheck(certificateId: string) {
    this.logger.verbose(`Queueing check of certificate ${certificateId}`);
    await this.queue.add(
      SslCertificatesJob.CheckCertificate,
      { certificateId },
      { deduplication: { id: `certificate-${certificateId}` } },
    );
  }
}

import { OnWorkerEvent, Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { SSL_CERTIFICATES_QUEUE } from '@src/lib/queue/queue.const';
import {
  CheckCertificateJobData,
  RefreshDomainJobData,
  SslCertificatesJob,
  SslCertificatesJobData,
} from '@src/lib/queue/queue.interfaces';
import { SslWorkerService } from './ssl-worker.service';

const CONCURRENCY = 10;

@Processor(SSL_CERTIFICATES_QUEUE, { concurrency: CONCURRENCY })
export class SslWorkerProcessor extends WorkerHost {
  private readonly logger = new Logger(SslWorkerProcessor.name);

  constructor(private readonly sslWorkerService: SslWorkerService) {
    super();
  }

  public async process({ name, data }: Job<SslCertificatesJobData>) {
    switch (name) {
      case SslCertificatesJob.RefreshDomain:
        return await this.sslWorkerService.refreshDomain((data as RefreshDomainJobData).domainId);
      case SslCertificatesJob.CheckCertificate:
        return await this.sslWorkerService.checkCertificate((data as CheckCertificateJobData).certificateId);
      default:
        throw new Error(`Unknown job: ${name}`);
    }
  }

  @OnWorkerEvent('failed')
  public onFailed(job: Job | undefined, error: Error) {
    this.logger.error(`Job ${job?.name} (ID: ${job?.id}) failed: ${error.message}`);
  }
}

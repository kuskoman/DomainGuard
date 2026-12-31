import { Module } from '@nestjs/common';
import { EmailsWorkerModule } from './emails/emails-worker.module';
import { SslWorkerModule } from './ssl-worker/ssl-worker.module';

/** Root module of the process started from worker.ts */
@Module({
  imports: [SslWorkerModule, EmailsWorkerModule],
})
export class WorkerModule {}

import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { ScheduleModule } from '@nestjs/schedule';
import { AppConfigModule } from '@src/config/config.module';
import { SslCertificatesModule } from '@src/domains/ssl-certificates/ssl-certificates.module';
import { EncryptionModule } from '@src/encryption/encryption.module';
import { CrtshModule } from '@src/lib/crtsh/crtsh.module';
import { DbModule } from '@src/lib/db/db.module';
import { NOTIFICATIONS_QUEUE } from '@src/lib/queue/queue.const';
import { QueueModule } from '@src/lib/queue/queue.module';
import { SessionsModule } from '@src/sessions/sessions.module';
import { SslCheckerService } from './ssl-checker.service';
import { SslWorkerCronService } from './ssl-worker.cron.service';
import { SslWorkerProcessor } from './ssl-worker.processor';
import { SslWorkerService } from './ssl-worker.service';

/** Root module of the process started from src/worker.ts */
@Module({
  imports: [
    AppConfigModule,
    DbModule,
    QueueModule,
    ScheduleModule.forRoot(),
    CrtshModule,
    // required by guards of controllers in SslCertificatesModule
    EncryptionModule,
    SessionsModule,
    SslCertificatesModule,
    BullModule.registerQueue({ name: NOTIFICATIONS_QUEUE }),
  ],
  providers: [SslCheckerService, SslWorkerService, SslWorkerProcessor, SslWorkerCronService],
})
export class SslWorkerModule {}

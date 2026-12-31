import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { DbModule } from '@src/lib/db/db.module';
import { EMAILS_QUEUE } from '@src/lib/queue/queue.const';
import { EmailsProcessor } from './emails.processor';
import { EmailsRepository } from './emails.repository';
import { MailerService } from './mailer.service';

/** Sends emails, imported only by the worker */
@Module({
  providers: [EmailsProcessor, EmailsRepository, MailerService],
  imports: [DbModule, BullModule.registerQueue({ name: EMAILS_QUEUE })],
})
export class EmailsWorkerModule {}

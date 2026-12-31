import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { EMAILS_QUEUE } from '@src/lib/queue/queue.const';
import { EmailsService } from './emails.service';

@Module({
  providers: [EmailsService],
  imports: [BullModule.registerQueue({ name: EMAILS_QUEUE })],
  exports: [EmailsService],
})
export class EmailsModule {}

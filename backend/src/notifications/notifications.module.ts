import { Module } from '@nestjs/common';
import { NotificationsService } from './notifications.service';
import { NotificationsRepository } from './notifications.repository';
import { NotificationsController } from './notifications.controller';
import { NotificationsGateway } from './notifications.gateway';
import { NotificationsProcessor } from './notifications.processor';
import { EmailsModule } from '@src/emails/emails.module';
import { BullModule } from '@nestjs/bullmq';
import { NOTIFICATIONS_QUEUE } from '@src/lib/queue/queue.const';

@Module({
  providers: [NotificationsService, NotificationsRepository, NotificationsGateway, NotificationsProcessor],
  imports: [EmailsModule, BullModule.registerQueue({ name: NOTIFICATIONS_QUEUE })],
  controllers: [NotificationsController],
  exports: [NotificationsService],
})
export class NotificationsModule {}

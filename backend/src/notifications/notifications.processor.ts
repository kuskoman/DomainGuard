import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { NOTIFICATIONS_QUEUE } from '@src/lib/queue/queue.const';
import { NotificationJobData } from '@src/lib/queue/queue.interfaces';
import { NotificationsService } from './notifications.service';

/** Creates notifications requested by other processes, as only this one has access to websocket clients. */
@Processor(NOTIFICATIONS_QUEUE)
export class NotificationsProcessor extends WorkerHost {
  constructor(private readonly notificationsService: NotificationsService) {
    super();
  }

  public async process({ data: { userId, data } }: Job<NotificationJobData>) {
    await this.notificationsService.createNotification(userId, data, { sendEmail: true });
  }
}

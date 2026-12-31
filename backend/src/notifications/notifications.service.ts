import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { NotificationsRepository } from './notifications.repository';
import { NotificationCreateData, NotificationOptions } from './notifications.interfaces';
import { NotificationsGateway } from './notifications.gateway';
import { EmailsService } from '@src/emails/emails.service';
import { Notification } from '@prisma/client';

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);
  constructor(
    private readonly notificationsRepository: NotificationsRepository,
    private readonly notificationsGateway: NotificationsGateway,
    private readonly emailsService: EmailsService,
  ) {}

  public async createNotification(
    userId: string,
    data: NotificationCreateData,
    { sendEmail = false }: NotificationOptions = {},
  ) {
    const notification = await this.notificationsRepository.createNotification(userId, data, sendEmail);
    try {
      await this.sendNotificationUsingGateway(notification);
    } catch (error) {
      this.logger.error(`Error sending notification: ${JSON.stringify(error)}`);
    }

    if (sendEmail) {
      await this.emailsService
        .queueNotificationsDigest(userId)
        .catch((error: Error) => this.logger.error(`Error queueing email: ${error.message}`));
    }

    return notification;
  }

  public async markAsRead(userId: string, notificationId: string) {
    if (!userId || !notificationId) {
      this.logger.error(`Invalid userId: ${userId} or notificationId: ${notificationId}`);
      throw new NotFoundException('Invalid userId or notificationId');
    }
    await this.get(userId, notificationId);
    return this.notificationsRepository.markAsRead(userId, notificationId);
  }

  public async findUnreadNotifications(userId: string) {
    return this.notificationsRepository.findUnreadNotifications(userId);
  }

  public async findAll(userId: string) {
    return this.notificationsRepository.findAll(userId);
  }

  public async markAllAsRead(userId: string) {
    return this.notificationsRepository.markAllAsRead(userId);
  }

  public async get(userId: string, notificationId: string) {
    const notification = await this.notificationsRepository.get(userId, notificationId);
    if (!notification) {
      throw new NotFoundException(`Notification with id ${notificationId} not found`);
    }
    return notification;
  }

  private sendNotificationUsingGateway(notification: Notification) {
    return this.notificationsGateway.sendNotification(notification);
  }
}

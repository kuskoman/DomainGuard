import { Test, TestingModule } from '@nestjs/testing';
import { Notification } from '@prisma/client';
import { LoggedGuard } from '@src/auth/guards/logged.guard';
import { GetNotificationDto } from './dto/getNotificationDto';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';

describe(NotificationsController.name, () => {
  let controller: NotificationsController;

  const userId = 'test-user-id';
  const testNotification: Notification = {
    id: '1',
    userId,
    message: 'test',
    topic: 'DOMAIN_EXPIRATION',
    status: 'UNREAD',
    isEmailPending: false,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  const testDto = new GetNotificationDto(testNotification);

  const notificationsServiceMock = {
    findUnreadNotifications: jest.fn().mockResolvedValue([testNotification]),
    findAll: jest.fn().mockResolvedValue([testNotification]),
    get: jest.fn().mockResolvedValue(testNotification),
    markAsRead: jest.fn().mockResolvedValue(testNotification),
    markAllAsRead: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [NotificationsController],
      providers: [{ provide: NotificationsService, useValue: notificationsServiceMock }],
    })
      .overrideGuard(LoggedGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<NotificationsController>(NotificationsController);
  });

  it('should not expose internal fields', () => {
    expect(testDto).not.toHaveProperty('userId');
    expect(testDto).not.toHaveProperty('updatedAt');
  });

  it('should return unread notifications', async () => {
    await expect(controller.findUnreadNotifications(userId)).resolves.toEqual([testDto]);
  });

  it('should return all notifications', async () => {
    await expect(controller.findAll(userId)).resolves.toEqual([testDto]);
  });

  it('should return a single notification', async () => {
    await expect(controller.getNotification(userId, '1')).resolves.toEqual(testDto);
    expect(notificationsServiceMock.get).toHaveBeenCalledWith(userId, '1');
  });

  it('should mark a notification as read', async () => {
    await expect(controller.markAsRead(userId, '1')).resolves.toEqual(testDto);
    expect(notificationsServiceMock.markAsRead).toHaveBeenCalledWith(userId, '1');
  });

  it('should mark all notifications as read and return them', async () => {
    await expect(controller.markAllAsRead(userId)).resolves.toEqual([testDto]);
    expect(notificationsServiceMock.markAllAsRead).toHaveBeenCalledWith(userId);
  });
});

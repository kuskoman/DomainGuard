import { NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { EmailsService } from '@src/emails/emails.service';
import { NotificationsGateway } from './notifications.gateway';
import { NotificationsRepository } from './notifications.repository';
import { NotificationsService } from './notifications.service';

describe(NotificationsService.name, () => {
  let service: NotificationsService;

  const userId = 'test-user-id';
  const testNotification = { id: '1', userId, message: 'test' };
  const createData = { message: 'test', topic: 'DOMAIN_EXPIRATION' } as const;

  const repositoryMock = {
    createNotification: jest.fn().mockResolvedValue(testNotification),
    markAsRead: jest.fn().mockResolvedValue(testNotification),
    findUnreadNotifications: jest.fn().mockResolvedValue([testNotification]),
    findAll: jest.fn().mockResolvedValue([testNotification]),
    markAllAsRead: jest.fn().mockResolvedValue({ count: 1 }),
    get: jest.fn().mockResolvedValue(testNotification),
  };
  const gatewayMock = { sendNotification: jest.fn() };

  const emailsServiceMock = { queueNotificationsDigest: jest.fn().mockResolvedValue(undefined) };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        NotificationsService,
        { provide: NotificationsRepository, useValue: repositoryMock },
        { provide: NotificationsGateway, useValue: gatewayMock },
        { provide: EmailsService, useValue: emailsServiceMock },
      ],
    }).compile();

    service = module.get<NotificationsService>(NotificationsService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('createNotification', () => {
    it('should save and send the notification', async () => {
      await expect(service.createNotification(userId, createData)).resolves.toEqual(testNotification);
      expect(repositoryMock.createNotification).toHaveBeenCalledWith(userId, createData, false);
      expect(gatewayMock.sendNotification).toHaveBeenCalledWith(testNotification);
    });

    it('should return the notification even if sending fails', async () => {
      gatewayMock.sendNotification.mockRejectedValueOnce(new Error('Gateway error'));
      await expect(service.createNotification(userId, createData)).resolves.toEqual(testNotification);
    });
  });

  describe('markAsRead', () => {
    it('should mark the notification as read', async () => {
      await expect(service.markAsRead(userId, '1')).resolves.toEqual(testNotification);
      expect(repositoryMock.markAsRead).toHaveBeenCalledWith(userId, '1');
    });

    it('should throw NotFoundException when userId or notificationId is missing', async () => {
      await expect(service.markAsRead('', '1')).rejects.toThrow(NotFoundException);
      await expect(service.markAsRead(userId, '')).rejects.toThrow(NotFoundException);
    });
  });

  describe('get', () => {
    it('should return the notification', async () => {
      await expect(service.get(userId, '1')).resolves.toEqual(testNotification);
    });

    it('should throw NotFoundException when notification is not found', async () => {
      repositoryMock.get.mockResolvedValueOnce(null);
      await expect(service.get(userId, 'wrong-id')).rejects.toThrow(NotFoundException);
    });
  });

  it('should find and update notifications of the user', async () => {
    await expect(service.findAll(userId)).resolves.toEqual([testNotification]);
    await expect(service.findUnreadNotifications(userId)).resolves.toEqual([testNotification]);
    await expect(service.markAllAsRead(userId)).resolves.toEqual({ count: 1 });

    expect(repositoryMock.findAll).toHaveBeenCalledWith(userId);
    expect(repositoryMock.findUnreadNotifications).toHaveBeenCalledWith(userId);
    expect(repositoryMock.markAllAsRead).toHaveBeenCalledWith(userId);
  });

  describe('emails', () => {
    it('should queue an email only when it is requested', async () => {
      emailsServiceMock.queueNotificationsDigest.mockClear();
      await service.createNotification(userId, createData);
      expect(emailsServiceMock.queueNotificationsDigest).not.toHaveBeenCalled();

      await service.createNotification(userId, createData, { sendEmail: true });
      expect(repositoryMock.createNotification).toHaveBeenLastCalledWith(userId, createData, true);
      expect(emailsServiceMock.queueNotificationsDigest).toHaveBeenCalledWith(userId);
    });

    it('should create a notification even if the email cannot be queued', async () => {
      emailsServiceMock.queueNotificationsDigest.mockRejectedValueOnce(new Error('Redis error'));
      await expect(service.createNotification(userId, createData, { sendEmail: true })).resolves.toEqual(
        testNotification,
      );
    });
  });
});

import { Test, TestingModule } from '@nestjs/testing';
import { DbService } from '@src/lib/db/db.service';
import { NotificationsRepository } from './notifications.repository';

describe(NotificationsRepository.name, () => {
  let repository: NotificationsRepository;

  const userId = 'test-user-id';
  const mockDbService = {
    notification: {
      create: jest.fn(),
      findFirst: jest.fn(),
      findMany: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [NotificationsRepository, { provide: DbService, useValue: mockDbService }],
    }).compile();

    repository = module.get<NotificationsRepository>(NotificationsRepository);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should create a notification connected to the user', async () => {
    await repository.createNotification(userId, { message: 'test', topic: 'SSL_EXPIRATION' });
    expect(mockDbService.notification.create).toHaveBeenCalledWith({
      data: { message: 'test', topic: 'SSL_EXPIRATION', isEmailPending: false, user: { connect: { id: userId } } },
    });
  });

  it('should get a notification of the user', async () => {
    await repository.get(userId, '1');
    expect(mockDbService.notification.findFirst).toHaveBeenCalledWith({ where: { id: '1', userId } });
  });

  it('should mark a notification of the user as read', async () => {
    await repository.markAsRead(userId, '1');
    expect(mockDbService.notification.update).toHaveBeenCalledWith({
      where: { id: '1', userId },
      data: { status: 'READ' },
    });
  });

  it('should find all notifications of the user', async () => {
    await repository.findAll(userId);
    expect(mockDbService.notification.findMany).toHaveBeenCalledWith({ where: { userId } });
  });

  it('should find unread notifications of the user', async () => {
    await repository.findUnreadNotifications(userId);
    expect(mockDbService.notification.findMany).toHaveBeenCalledWith({ where: { userId, status: 'UNREAD' } });
  });

  it('should mark all unread notifications of the user as read', async () => {
    await repository.markAllAsRead(userId);
    expect(mockDbService.notification.updateMany).toHaveBeenCalledWith({
      where: { userId, status: 'UNREAD' },
      data: { status: 'READ' },
    });
  });
});

import { Test, TestingModule } from '@nestjs/testing';
import { Job } from 'bullmq';
import { NotificationsProcessor } from './notifications.processor';
import { NotificationsService } from './notifications.service';

describe(NotificationsProcessor.name, () => {
  let processor: NotificationsProcessor;

  const notificationsServiceMock = { createNotification: jest.fn() };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [NotificationsProcessor, { provide: NotificationsService, useValue: notificationsServiceMock }],
    }).compile();

    processor = module.get<NotificationsProcessor>(NotificationsProcessor);
  });

  it('should create a notification', async () => {
    const data = { message: 'test', topic: 'SSL_EXPIRATION' };
    await processor.process({ data: { userId: '1', data } } as Job);
    expect(notificationsServiceMock.createNotification).toHaveBeenCalledWith('1', data, { sendEmail: true });
  });
});

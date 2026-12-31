import { Test, TestingModule } from '@nestjs/testing';
import { Job } from 'bullmq';
import { emailsConfig } from '@src/config/emails.config';
import { EmailsProcessor } from './emails.processor';
import { EmailsRepository } from './emails.repository';
import { MailerService } from './mailer.service';

describe(EmailsProcessor.name, () => {
  let processor: EmailsProcessor;

  const testUser = {
    email: 'test@example.com',
    emailVerifiedAt: new Date() as Date | null,
    emailNotifications: true,
    notifications: [
      { id: '1', message: 'Domain a.com is expiring' },
      { id: '2', message: 'Domain b.com is expiring' },
    ],
  };
  const repositoryMock = { findUserWithPendingNotifications: jest.fn(), markNotificationsAsSent: jest.fn() };
  const mailerServiceMock = { send: jest.fn() };

  beforeEach(async () => {
    jest.resetAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EmailsProcessor,
        { provide: EmailsRepository, useValue: repositoryMock },
        { provide: MailerService, useValue: mailerServiceMock },
        { provide: emailsConfig.KEY, useValue: { frontendUrl: 'https://dg.example' } },
      ],
    }).compile();

    processor = module.get<EmailsProcessor>(EmailsProcessor);
  });

  it.each([
    ['password-reset', 'https://dg.example/user/reset-password#token=abc'],
    ['email-verification', 'https://dg.example/user/verify-email#token=abc'],
  ])('should send a link in %s email', async (name, link) => {
    await processor.process({ name, data: { email: testUser.email, token: 'abc' } } as Job);
    expect(mailerServiceMock.send).toHaveBeenCalledWith(
      expect.objectContaining({ to: testUser.email, text: expect.stringContaining(link) }),
    );
  });

  describe('notifications digest', () => {
    const sendDigest = () => processor.process({ name: 'notifications-digest', data: { userId: '1' } } as Job);

    it('should send all notifications in one email', async () => {
      repositoryMock.findUserWithPendingNotifications.mockResolvedValue(testUser);
      await sendDigest();
      expect(mailerServiceMock.send).toHaveBeenCalledTimes(1);
      const { subject, text } = mailerServiceMock.send.mock.calls[0][0];
      expect(subject).toEqual('2 domains or certificates are expiring');
      expect(text).toContain('- Domain a.com is expiring\n- Domain b.com is expiring');
      expect(repositoryMock.markNotificationsAsSent).toHaveBeenCalledWith(['1', '2']);
    });

    it.each([
      ['the address is not verified', { emailVerifiedAt: null }],
      ['the user turned emails off', { emailNotifications: false }],
    ])('should not send an email when %s', async (_name, data) => {
      repositoryMock.findUserWithPendingNotifications.mockResolvedValue({ ...testUser, ...data });
      await sendDigest();
      expect(mailerServiceMock.send).not.toHaveBeenCalled();
      expect(repositoryMock.markNotificationsAsSent).toHaveBeenCalledWith(['1', '2']);
    });

    it('should keep notifications for the next attempt when the email was not sent', async () => {
      repositoryMock.findUserWithPendingNotifications.mockResolvedValue(testUser);
      mailerServiceMock.send.mockRejectedValue(new Error('SMTP error'));
      await expect(sendDigest()).rejects.toThrow('SMTP error');
      expect(repositoryMock.markNotificationsAsSent).not.toHaveBeenCalled();
    });

    it('should ignore a user without notifications', async () => {
      repositoryMock.findUserWithPendingNotifications.mockResolvedValue(null);
      await sendDigest();
      expect(mailerServiceMock.send).not.toHaveBeenCalled();
    });
  });
});

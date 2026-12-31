import { OnWorkerEvent, Processor, WorkerHost } from '@nestjs/bullmq';
import { Inject, Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { EmailsConfig, emailsConfig } from '@src/config/emails.config';
import { EMAILS_QUEUE } from '@src/lib/queue/queue.const';
import {
  EmailsJob,
  EmailsJobData,
  NotificationsDigestJobData,
  TokenEmailJobData,
} from '@src/lib/queue/queue.interfaces';
import { EmailsRepository } from './emails.repository';
import { MailerService } from './mailer.service';

@Processor(EMAILS_QUEUE)
export class EmailsProcessor extends WorkerHost {
  private readonly logger = new Logger(EmailsProcessor.name);

  constructor(
    private readonly emailsRepository: EmailsRepository,
    private readonly mailerService: MailerService,
    @Inject(emailsConfig.KEY) private readonly config: EmailsConfig,
  ) {
    super();
  }

  public async process({ name, data }: Job<EmailsJobData>) {
    switch (name) {
      case EmailsJob.PasswordReset:
        return await this.sendPasswordReset(data as TokenEmailJobData);
      case EmailsJob.EmailVerification:
        return await this.sendEmailVerification(data as TokenEmailJobData);
      case EmailsJob.NotificationsDigest:
        return await this.sendNotificationsDigest(data as NotificationsDigestJobData);
      default:
        throw new Error(`Unknown job: ${name}`);
    }
  }

  @OnWorkerEvent('failed')
  public onFailed(job: Job | undefined, error: Error) {
    this.logger.error(`Job ${job?.name} (ID: ${job?.id}) failed: ${error.message}`);
  }

  private async sendPasswordReset({ email, token }: TokenEmailJobData) {
    await this.mailerService.send({
      to: email,
      subject: 'Reset your DomainGuard password',
      text: [
        'Someone asked to reset the password of your DomainGuard account. To set a new one, open:',
        this.getLink('/user/reset-password', token),
        'The link works once, for an hour. If it was not you, ignore this email and your password will not change.',
      ].join('\n\n'),
    });
  }

  private async sendEmailVerification({ email, token }: TokenEmailJobData) {
    await this.mailerService.send({
      to: email,
      subject: 'Confirm your email address',
      text: [
        'Confirm your email address to receive notifications from DomainGuard:',
        this.getLink('/user/verify-email', token),
        'The link works once, for 24 hours. If you did not create an account, ignore this email.',
      ].join('\n\n'),
    });
  }

  private async sendNotificationsDigest({ userId }: NotificationsDigestJobData) {
    const user = await this.emailsRepository.findUserWithPendingNotifications(userId);
    if (!user || user.notifications.length === 0) {
      return;
    }

    const { email, emailVerifiedAt, emailNotifications, notifications } = user;
    if (emailVerifiedAt && emailNotifications) {
      const count = notifications.length;
      await this.mailerService.send({
        to: email,
        subject: count === 1 ? notifications[0].message : `${count} domains or certificates are expiring`,
        text: [
          notifications.map(({ message }) => `- ${message}`).join('\n'),
          `Your domains: ${this.config.frontendUrl}/domains`,
          `You can turn these emails off in your account: ${this.config.frontendUrl}/user`,
        ].join('\n\n'),
      });
    }

    // skipped notifications are marked as well, otherwise old ones would be sent after enabling emails
    await this.emailsRepository.markNotificationsAsSent(notifications.map(({ id }) => id));
  }

  /** The token is in the hash, which is not sent to servers, so it does not appear in their logs. */
  private getLink(path: string, token: string) {
    return `${this.config.frontendUrl}${path}#token=${token}`;
  }
}

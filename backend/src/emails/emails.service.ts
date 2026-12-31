import { Inject, Injectable } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { JobsOptions, Queue } from 'bullmq';
import { EmailsConfig, emailsConfig } from '@src/config/emails.config';
import { EMAILS_QUEUE } from '@src/lib/queue/queue.const';
import { EmailsJob, EmailsJobData } from '@src/lib/queue/queue.interfaces';

const SECOND = 1000;

const JOB_OPTIONS: JobsOptions = {
  attempts: 5,
  backoff: { type: 'exponential', delay: 30 * SECOND },
  // jobs contain tokens, so they cannot be kept
  removeOnComplete: true,
  removeOnFail: true,
};

/** Emails are sent by the worker, this service only queues them. */
@Injectable()
export class EmailsService {
  constructor(
    @InjectQueue(EMAILS_QUEUE) private readonly queue: Queue<EmailsJobData>,
    @Inject(emailsConfig.KEY) private readonly config: EmailsConfig,
  ) {}

  public async queuePasswordReset(email: string, token: string) {
    await this.queue.add(EmailsJob.PasswordReset, { email, token }, JOB_OPTIONS);
  }

  public async queueEmailVerification(email: string, token: string) {
    await this.queue.add(EmailsJob.EmailVerification, { email, token }, JOB_OPTIONS);
  }

  /** Certificates of many hostnames usually expire together, so the email waits for other notifications. */
  public async queueNotificationsDigest(userId: string) {
    const delay = this.config.digestDelay * SECOND;
    await this.queue.add(
      EmailsJob.NotificationsDigest,
      { userId },
      { ...JOB_OPTIONS, delay, deduplication: { id: `digest-${userId}`, ttl: delay } },
    );
  }
}

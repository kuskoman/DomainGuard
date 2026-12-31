import { Inject, Injectable, Logger } from '@nestjs/common';
import { createTransport } from 'nodemailer';
import { EmailsConfig, emailsConfig } from '@src/config/emails.config';

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
}

@Injectable()
export class MailerService {
  private readonly logger = new Logger(MailerService.name);
  private readonly transport: ReturnType<typeof createTransport> | null;

  constructor(@Inject(emailsConfig.KEY) private readonly config: EmailsConfig) {
    this.transport = config.smtpUrl ? createTransport(config.smtpUrl) : null;
  }

  public async send({ to, subject, text }: EmailMessage) {
    if (!this.transport) {
      this.logger.warn(`SMTP_URL is not set, email "${subject}" was not sent`);
      // links in emails allow to take over an account, so they cannot be logged in production
      this.config.isContentLogged && this.logger.log(`Email to ${to}:\n${text}`);
      return;
    }

    await this.transport.sendMail({ from: this.config.from, to, subject, text });
    this.logger.log(`Email "${subject}" sent`);
  }
}

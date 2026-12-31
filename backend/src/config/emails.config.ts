import { ConfigType, registerAs } from '@nestjs/config';

export const EMAILS_CONFIG_KEY = 'EMAILS_CONFIG_KEY';

const DEFAULT_DIGEST_DELAY = 60;

export const emailsConfig = registerAs(EMAILS_CONFIG_KEY, () => ({
  /** Emails are only logged when it is not set */
  smtpUrl: process.env.SMTP_URL,
  from: process.env.EMAIL_FROM || 'DomainGuard <no-reply@localhost>',
  /** Address of the frontend, used in links */
  frontendUrl: (process.env.FRONTEND_URL || 'http://localhost:4000').replace(/\/$/, ''),
  isContentLogged: process.env.NODE_ENV !== 'production',
  /** Notifications created during this time (in seconds) are sent in a single email */
  digestDelay: +(process.env.EMAIL_DIGEST_DELAY || DEFAULT_DIGEST_DELAY),
}));

export type EmailsConfig = ConfigType<typeof emailsConfig>;

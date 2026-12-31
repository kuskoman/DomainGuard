import { NotificationCreateData } from '@src/notifications/notifications.interfaces';

export enum SslCertificatesJob {
  /** Finds hostnames of the domain in crt.sh and queues a check for each of them */
  RefreshDomain = 'refresh-domain',
  /** Checks expiration of a single certificate */
  CheckCertificate = 'check-certificate',
}

export interface RefreshDomainJobData {
  domainId: string;
}

export interface CheckCertificateJobData {
  certificateId: string;
}

export type SslCertificatesJobData = RefreshDomainJobData | CheckCertificateJobData;

export interface NotificationJobData {
  userId: string;
  data: NotificationCreateData;
}

export enum EmailsJob {
  PasswordReset = 'password-reset',
  EmailVerification = 'email-verification',
  /** Sends all notifications of the user that wait for being sent */
  NotificationsDigest = 'notifications-digest',
}

export interface TokenEmailJobData {
  email: string;
  token: string;
}

export interface NotificationsDigestJobData {
  userId: string;
}

export type EmailsJobData = TokenEmailJobData | NotificationsDigestJobData;

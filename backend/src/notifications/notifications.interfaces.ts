import { Prisma } from '@prisma/client';

export type NotificationCreateData = Omit<Prisma.NotificationCreateInput, 'user' | 'isEmailPending'>;

export interface NotificationOptions {
  /** Sends the notification also in an email, if the user wants it */
  sendEmail?: boolean;
}

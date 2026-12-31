import { INestApplication, INestApplicationContext } from '@nestjs/common';
import request from 'supertest';
import { createTestApp, createTestWorker } from './helpers/createTestApp';
import { mailerServiceMock } from './helpers/externalServices.mock';
import { createDomain, registerUser, TEST_PASSWORD, TestUser, uniqueEmail, waitFor } from './helpers/testUtils';

describe('Emails (e2e)', () => {
  let app: INestApplication;
  let worker: INestApplicationContext;
  let user: TestUser;

  const post = (path: string, payload = {}) => request(app.getHttpServer()).post(`/api/${path}`).send(payload);
  const getEmails = (subject: string) =>
    mailerServiceMock.sentEmails.filter((email) => email.to === user.email && email.subject.includes(subject));
  const getToken = async (subject: string, count = 1) => {
    const emails = await waitFor(
      async () => getEmails(subject),
      ({ length }) => length === count,
    );
    return emails[count - 1].text.match(/#token=(\S+)/)?.[1] as string;
  };
  const verifyEmail = async () => post('auth/verify-email', { token: await getToken('Confirm') }).expect(201);

  beforeAll(async () => {
    app = await createTestApp();
    await app.init();
    worker = await createTestWorker();
  });

  afterAll(async () => {
    await worker.close();
    await app.close();
  });

  beforeEach(async () => {
    user = await registerUser(app);
  });

  describe('verification', () => {
    it('should verify the email with a link that works once', async () => {
      const token = await getToken('Confirm');
      await post('auth/verify-email', { token }).expect(201);
      const { body } = await request(app.getHttpServer()).get('/api/users/me').set(user.auth);
      expect(body.isEmailVerified).toBe(true);
      await post('auth/verify-email', { token }).expect(422);
      await post('users/me/verification-email').set(user.auth).expect(422);
    });

    it('should replace the previous link', async () => {
      const oldToken = await getToken('Confirm');
      await post('users/me/verification-email').set(user.auth).expect(201);
      const token = await getToken('Confirm', 2);
      await post('auth/verify-email', { token: oldToken }).expect(422);
      await post('auth/verify-email', { token }).expect(201);
    });
  });

  describe('password reset', () => {
    it('should set a new password and remove all sessions', async () => {
      await post('auth/forgot-password', { email: user.email }).expect(201);
      const token = await getToken('Reset');
      await post('auth/reset-password', { token, password: 'short' }).expect(400);
      await post('auth/reset-password', { token, password: 'newPassword' }).expect(201);

      await request(app.getHttpServer()).get('/api/users/me').set(user.auth).expect(401);
      await post('auth/login', { email: user.email, password: TEST_PASSWORD }).expect(401);
      await post('auth/login', { email: user.email, password: 'newPassword' }).expect(201);
      await post('auth/reset-password', { token, password: 'otherPassword' }).expect(422);
    });

    it('should not reveal whether an account exists', async () => {
      const existing = await post('auth/forgot-password', { email: user.email });
      const unknown = await post('auth/forgot-password', { email: uniqueEmail() });
      expect([unknown.status, unknown.body]).toEqual([existing.status, existing.body]);
    });

    it('should not work after the password was changed', async () => {
      await post('auth/forgot-password', { email: user.email }).expect(201);
      const token = await getToken('Reset');
      await request(app.getHttpServer())
        .patch('/api/users/me/password')
        .set(user.auth)
        .send({ currentPassword: TEST_PASSWORD, newPassword: 'newPassword' })
        .expect(200);
      await post('auth/reset-password', { token, password: 'otherPassword' }).expect(422);
    });

    it('should not accept a verification link', async () => {
      const token = await getToken('Confirm');
      await post('auth/reset-password', { token, password: 'newPassword' }).expect(422);
    });
  });

  describe('notifications', () => {
    const getNotificationsCount = async () =>
      (await request(app.getHttpServer()).get('/api/notifications').set(user.auth)).body.length;

    it('should send notifications together to a verified address', async () => {
      await verifyEmail();
      const { name } = await createDomain(app, user);
      const [{ text }] = await waitFor(
        async () => getEmails('are expiring'),
        ({ length }) => length > 0,
      );
      expect(text).toContain(`Domain ${name} is expiring`);
      expect(text).toContain(`Certificate for www.${name} is expiring`);
    });

    it.each([
      ['the address is not verified', false, true],
      ['emails are turned off', true, false],
    ])('should not send notifications when %s', async (_name, isVerified, emailNotifications) => {
      if (isVerified) await verifyEmail();
      await request(app.getHttpServer()).patch('/api/users/me').set(user.auth).send({ emailNotifications }).expect(200);
      await createDomain(app, user);
      await waitFor(getNotificationsCount, (count) => count === 3);
      // longer than EMAIL_DIGEST_DELAY
      await new Promise((resolve) => setTimeout(resolve, 2000));
      expect(getEmails('expiring')).toEqual([]);
    });
  });
});

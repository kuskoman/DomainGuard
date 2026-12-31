import { INestApplication } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { AddressInfo } from 'net';
import { io, Socket } from 'socket.io-client';
import request from 'supertest';
import { NotificationsService } from '@src/notifications/notifications.service';
import { createTestApp } from './helpers/createTestApp';
import { registerUser, TEST_PASSWORD, uniqueEmail } from './helpers/testUtils';

describe('Security (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createTestApp();
    await app.listen(0);
  });

  afterAll(async () => {
    await app.close();
  });

  const post = (path: string, payload: object) => request(app.getHttpServer()).post(`/api/${path}`).send(payload);

  describe('registration', () => {
    it('should not allow to choose a role or an id', async () => {
      const id = randomUUID();
      const { body } = await post('users/register', {
        email: uniqueEmail(),
        password: TEST_PASSWORD,
        role: 'ADMIN',
        id,
      }).expect(201);

      expect(body.user.role).toEqual('USER');
      expect(body.user.id).not.toEqual(id);
    });

    it.each([
      ['too short', 'short'],
      ['longer than bcrypt can handle', 'a'.repeat(73)],
      ['longer than bcrypt can handle because of multibyte characters', 'ą'.repeat(37)],
      ['not a string', { length: 10 }],
    ])('should reject a password that is %s', async (_name, password) => {
      await post('users/register', { email: uniqueEmail(), password }).expect(400);
    });
  });

  describe('login', () => {
    it('should not reveal whether an account exists', async () => {
      const { email } = await registerUser(app);
      const wrongPassword = await post('auth/login', { email, password: 'wrongPassword' });
      const unknownUser = await post('auth/login', { email: uniqueEmail(), password: 'wrongPassword' });

      expect(wrongPassword.status).toEqual(401);
      expect(unknownUser.status).toEqual(401);
      expect(unknownUser.body).toEqual(wrongPassword.body);
    });

    it.each([
      ['email', { email: { contains: '@' }, password: TEST_PASSWORD }],
      ['password', { email: 'test@example.com', password: { a: 1 } }],
    ])('should reject %s that is not a string', async (_name, payload) => {
      await post('auth/login', payload).expect(400);
    });
  });

  describe('session token', () => {
    it.each([
      ['without a secret', (parts: string[]) => parts.slice(0, 2)],
      ['with an empty secret', (parts: string[]) => [parts[0], parts[1], '']],
      ['with an additional part', (parts: string[]) => [...parts, 'x']],
    ])('should reject a token %s', async (_name, modify) => {
      const { accessToken } = await registerUser(app);
      const parts = Buffer.from(accessToken, 'base64').toString().split(':');
      const token = Buffer.from(modify(parts).join(':')).toString('base64');

      await request(app.getHttpServer()).get('/api/users/me').set('Authorization', `Bearer ${token}`).expect(401);
    });
  });

  describe('websocket', () => {
    const sockets: Socket[] = [];

    afterEach(() => {
      sockets.splice(0).forEach((socket) => socket.disconnect());
    });

    it('should not send notifications to a session that was logged out', async () => {
      const user = await registerUser(app);
      const { body } = await post('auth/login', { email: user.email, password: TEST_PASSWORD }).expect(201);
      const { port } = app.getHttpServer().address() as AddressInfo;

      const connect = async (token: string) => {
        const socket = io(`http://localhost:${port}/api/notifications`, { auth: { token }, transports: ['websocket'] });
        const received: unknown[] = [];
        socket.on('notification', (notification) => received.push(notification));
        sockets.push(socket);
        await new Promise<void>((resolve) => socket.on('connect', () => resolve()));
        return received;
      };
      const activeSession = await connect(user.accessToken);
      const loggedOutSession = await connect(body.accessToken);
      // rooms are joined after the token is verified
      await new Promise((resolve) => setTimeout(resolve, 500));

      const notify = () =>
        app
          .get(NotificationsService, { strict: false })
          .createNotification(user.id, { message: 'test', topic: 'DOMAIN_EXPIRATION' });
      await notify();
      await new Promise((resolve) => setTimeout(resolve, 300));
      expect([activeSession.length, loggedOutSession.length]).toEqual([1, 1]);

      await request(app.getHttpServer())
        .delete('/api/sessions/current')
        .set('Authorization', `Bearer ${body.accessToken}`)
        .expect(200);
      await notify();
      await new Promise((resolve) => setTimeout(resolve, 300));
      expect([activeSession.length, loggedOutSession.length]).toEqual([2, 1]);
    });
  });
});

describe('Rate limiting (e2e)', () => {
  let app: INestApplication;
  const { AUTH_RATE_LIMIT } = process.env;

  beforeAll(async () => {
    process.env.AUTH_RATE_LIMIT = '3';
    app = await createTestApp();
    await app.init();
  });

  afterAll(async () => {
    process.env.AUTH_RATE_LIMIT = AUTH_RATE_LIMIT;
    await app.close();
  });

  it('should block guessing passwords', async () => {
    const statuses: number[] = [];
    for (let attempt = 0; attempt < 4; attempt++) {
      const { status } = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ email: 'test@example.com', password: `guess-${attempt}` });
      statuses.push(status);
    }
    expect(statuses).toEqual([401, 401, 401, 429]);
  });
});

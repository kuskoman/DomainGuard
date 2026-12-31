import { INestApplication } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { AddressInfo } from 'net';
import { io, Socket } from 'socket.io-client';
import request from 'supertest';
import { NotificationsService } from '@src/notifications/notifications.service';
import { createTestApp } from './helpers/createTestApp';
import { registerUser, TestUser } from './helpers/testUtils';

describe('Notifications (e2e)', () => {
  let app: INestApplication;
  let user: TestUser;
  let sockets: Socket[] = [];

  const notify = (message: string, { id } = user) =>
    app.get(NotificationsService, { strict: false }).createNotification(id, { message, topic: 'DOMAIN_EXPIRATION' });

  const connect = (token?: string) => {
    const { port } = app.getHttpServer().address() as AddressInfo;
    const socket = io(`http://localhost:${port}/api/notifications`, {
      auth: { token },
      transports: ['websocket'],
      reconnection: false,
    });
    sockets.push(socket);
    return socket;
  };

  const waitForEvent = (socket: Socket, event: string) => new Promise<any>((resolve) => socket.once(event, resolve));

  beforeAll(async () => {
    app = await createTestApp();
    await app.listen(0);
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    user = await registerUser(app);
  });

  afterEach(() => {
    sockets.forEach((socket) => socket.disconnect());
    sockets = [];
  });

  describe('REST', () => {
    it('should return a single notification', async () => {
      const { id } = await notify('first');
      const { body } = await request(app.getHttpServer()).get(`/api/notifications/${id}`).set(user.auth).expect(200);
      expect(body).toMatchObject({ id, message: 'first', topic: 'DOMAIN_EXPIRATION', status: 'UNREAD' });
    });

    it('should mark a single notification as read', async () => {
      const { id } = await notify('first');
      const second = await notify('second');

      const { body } = await request(app.getHttpServer())
        .patch(`/api/notifications/${id}/read`)
        .set(user.auth)
        .expect(200);
      expect(body.status).toEqual('READ');

      const { body: unread } = await request(app.getHttpServer()).get('/api/notifications/unread').set(user.auth);
      expect(unread.map((notification: { id: string }) => notification.id)).toEqual([second.id]);
    });

    it('should mark all notifications as read', async () => {
      await notify('first');
      await notify('second');

      const { body } = await request(app.getHttpServer())
        .patch('/api/notifications/read-all')
        .set(user.auth)
        .expect(200);
      expect(body.map(({ status }: { status: string }) => status)).toEqual(['READ', 'READ']);
    });

    it('should not expose notifications of another user', async () => {
      const { id } = await notify('secret');
      const otherUser = await registerUser(app);

      await request(app.getHttpServer()).get(`/api/notifications/${id}`).set(otherUser.auth).expect(404);
      await request(app.getHttpServer()).get('/api/notifications').set(otherUser.auth).expect(200).expect([]);
    });

    // BUG: Prisma "record not found" error is not mapped to NotFoundException
    it.failing('should respond with 404 when marking a notification that does not exist', async () => {
      const { status } = await request(app.getHttpServer())
        .patch(`/api/notifications/${randomUUID()}/read`)
        .set(user.auth);
      expect(status).toEqual(404);
    });
  });

  describe('WebSocket', () => {
    const waitForRoom = async (userId: string) => {
      const gateway = (app.get(NotificationsService, { strict: false }) as any).notificationsGateway;
      while (!gateway.server.adapter.rooms.has(userId)) {
        await new Promise((resolve) => setTimeout(resolve, 20));
      }
    };

    it('should deliver a notification only to its owner', async () => {
      const otherUser = await registerUser(app);
      const otherUserListener = jest.fn();
      connect(otherUser.accessToken).on('notification', otherUserListener);
      const received = waitForEvent(connect(user.accessToken), 'notification');
      await Promise.all([waitForRoom(user.id), waitForRoom(otherUser.id)]);

      const { id } = await notify('live');

      expect(await received).toMatchObject({ id, message: 'live' });
      expect(otherUserListener).not.toHaveBeenCalled();
    });

    it.each([
      ['missing', undefined],
      ['invalid', 'invalid'],
    ])('should disconnect a client with %s token', async (_name, token) => {
      expect(await waitForEvent(connect(token), 'disconnect')).toEqual('io server disconnect');
    });
  });
});

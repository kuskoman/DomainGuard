import { Test, TestingModule } from '@nestjs/testing';
import { Notification } from '@prisma/client';
import { SessionsService } from '@src/sessions/sessions.service';
import { Socket } from 'socket.io';
import { GetNotificationDto } from './dto/getNotificationDto';
import { NotificationsGateway } from './notifications.gateway';

describe(NotificationsGateway.name, () => {
  let gateway: NotificationsGateway;

  const sessionsServiceMock = { retrieveSession: jest.fn(), isSessionActive: jest.fn() };
  const createClient = (token?: string) => ({
    id: 'client-id',
    handshake: { auth: { token } },
    rooms: new Set(['client-id', 'test-user-id']),
    join: jest.fn(),
    leave: jest.fn(),
    disconnect: jest.fn(),
  });

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [NotificationsGateway, { provide: SessionsService, useValue: sessionsServiceMock }],
    }).compile();

    gateway = module.get<NotificationsGateway>(NotificationsGateway);
  });

  describe('handleConnection', () => {
    it('should add the client to the room of the user', async () => {
      sessionsServiceMock.retrieveSession.mockResolvedValueOnce({ userId: 'test-user-id' });
      const client = createClient('token');

      await gateway.handleConnection(client as unknown as Socket);
      expect(client.join).toHaveBeenCalledWith('test-user-id');
      expect(client.disconnect).not.toHaveBeenCalled();
    });

    it('should disconnect the client without a token', async () => {
      const client = createClient();
      await gateway.handleConnection(client as unknown as Socket);
      expect(client.disconnect).toHaveBeenCalled();
    });

    it('should disconnect the client with an invalid token', async () => {
      sessionsServiceMock.retrieveSession.mockResolvedValueOnce(null);
      const client = createClient('invalid');

      await gateway.handleConnection(client as unknown as Socket);
      expect(client.join).not.toHaveBeenCalled();
      expect(client.disconnect).toHaveBeenCalled();
    });
  });

  describe('handleDisconnect', () => {
    it('should remove the client from user rooms', async () => {
      const client = createClient('token');
      await gateway.handleDisconnect(client as unknown as Socket);
      expect(client.leave.mock.calls).toEqual([['test-user-id']]);
    });
  });

  describe('sendNotification', () => {
    const testNotification = { id: '1', userId: 'test-user-id', message: 'test' } as Notification;

    it('should emit the notification only to active sessions of the user', async () => {
      const emit = jest.fn();
      const createSocket = (sessionId: string) => ({ data: { sessionId }, disconnect: jest.fn() });
      const activeSocket = createSocket('active');
      const inactiveSocket = createSocket('inactive');
      sessionsServiceMock.isSessionActive.mockImplementation(async (_userId, sessionId) => sessionId === 'active');
      const server = {
        in: jest.fn(() => ({ fetchSockets: async () => [activeSocket, inactiveSocket] })),
        to: jest.fn(() => ({ emit })),
      };
      Object.assign(gateway, { server });

      await gateway.sendNotification(testNotification);
      expect(activeSocket.disconnect).not.toHaveBeenCalled();
      expect(inactiveSocket.disconnect).toHaveBeenCalled();
      expect(server.to).toHaveBeenCalledWith('test-user-id');
      expect(emit).toHaveBeenCalledWith('notification', new GetNotificationDto(testNotification));
    });

    it('should throw an error when the server is not initialized', async () => {
      await expect(gateway.sendNotification(testNotification)).rejects.toThrow('Socket server is not initialized');
    });
  });
});

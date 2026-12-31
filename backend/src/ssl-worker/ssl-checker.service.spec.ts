import { Test, TestingModule } from '@nestjs/testing';
import { EventEmitter } from 'events';
import * as tls from 'tls';
import { publicLookup } from './publicLookup';
import { SslCheckerService } from './ssl-checker.service';

jest.mock('tls', () => {
  const originalTls = jest.requireActual('tls');
  return { ...originalTls, connect: jest.fn(originalTls.connect) };
});

describe(SslCheckerService.name, () => {
  let service: SslCheckerService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [SslCheckerService],
    }).compile();

    service = module.get<SslCheckerService>(SslCheckerService);
  });

  describe('checkSslExpiration', () => {
    describe('online test', () => {
      it('should return the correct certificate expiration date when the certificate is valid', async () => {
        const expirationDate = await service.checkSslExpiration('www.google.com');
        expect(expirationDate.getTime()).toBeGreaterThan(Date.now());
      });
    });

    describe('offline test', () => {
      const mockSocket = (certificate = {}) => {
        const emitter = new EventEmitter();
        const socket = Object.assign(emitter, {
          getPeerCertificate: jest.fn(() => certificate),
          destroy: jest.fn((error?: Error) => error && emitter.emit('error', error)),
        });
        (tls.connect as jest.Mock).mockReturnValueOnce(socket);
        return socket;
      };

      it('should return the correct certificate expiration date', async () => {
        const socket = mockSocket({ valid_to: 'Feb 28 12:00:00 2030 GMT' });
        const result = service.checkSslExpiration('example.com');
        socket.emit('secureConnect');

        await expect(result).resolves.toEqual(new Date('2030-02-28T12:00:00Z'));
        expect(tls.connect).toHaveBeenLastCalledWith(
          expect.objectContaining({ host: 'example.com', servername: 'example.com', port: 443, lookup: publicLookup }),
        );
        expect(socket.destroy).toHaveBeenCalled();
      });

      it('should not connect to a private IP address', async () => {
        (tls.connect as jest.Mock).mockClear();
        await expect(service.checkSslExpiration('10.0.0.1')).rejects.toThrow('does not have a public address');
        expect(tls.connect).not.toHaveBeenCalled();
      });

      it('should throw an error when expiration date cannot be retrieved', async () => {
        const socket = mockSocket();
        const result = service.checkSslExpiration('example.com');
        socket.emit('secureConnect');

        await expect(result).rejects.toThrow('Could not retrieve certificate expiration');
      });

      it('should throw an error if the socket encounters an error', async () => {
        const socket = mockSocket();
        const result = service.checkSslExpiration('example.com');
        socket.emit('error', new Error('Socket error'));

        await expect(result).rejects.toThrow('Socket error');
      });

      it('should throw an error when the host does not respond in time', async () => {
        const socket = mockSocket();
        const result = service.checkSslExpiration('example.com');
        socket.emit('timeout');

        await expect(result).rejects.toThrow('Connection timed out');
      });
    });
  });
});

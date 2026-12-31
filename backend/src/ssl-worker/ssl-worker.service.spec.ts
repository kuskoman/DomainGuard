import { getQueueToken } from '@nestjs/bullmq';
import { Test, TestingModule } from '@nestjs/testing';
import { domainsConfig } from '@src/config/domains.config';
import { SslCertificatesRepository } from '@src/domains/ssl-certificates/ssl-certificates.repository';
import { SslCertificatesService } from '@src/domains/ssl-certificates/ssl-certificates.service';
import { CrtshService } from '@src/lib/crtsh/crtsh.service';
import { NOTIFICATIONS_QUEUE } from '@src/lib/queue/queue.const';
import { SslCheckerService } from './ssl-checker.service';
import { SslWorkerService } from './ssl-worker.service';

describe(SslWorkerService.name, () => {
  let service: SslWorkerService;

  const DAY = 24 * 60 * 60 * 1000;
  const daysFromNow = (days: number) => new Date(Date.now() + days * DAY);

  const testDomain = { id: 'domain-1', name: 'example.com', userId: 'test-user-id', verifiedAt: new Date() };
  const testCertificate = { id: '1', hostname: 'example.com', lastNotifiedAt: null, domain: testDomain };

  const crtshServiceMock = { getHostnames: jest.fn() };
  const sslCheckerServiceMock = { checkSslExpiration: jest.fn() };
  const repositoryMock = {
    findDomainById: jest.fn(),
    findNewHostnames: jest.fn(),
    createMultipleHostnames: jest.fn(),
    findCertificatesByDomainId: jest.fn(),
    findOneWithDomain: jest.fn(),
    updateCertificateExpirationDate: jest.fn(),
    updateLastError: jest.fn(),
    updateLastNotifiedAt: jest.fn(),
  };
  const sslCertificatesServiceMock = { queueCertificateCheck: jest.fn() };
  const notificationsQueueMock = { add: jest.fn() };

  beforeEach(async () => {
    jest.resetAllMocks();
    repositoryMock.findDomainById.mockResolvedValue(testDomain);
    repositoryMock.findOneWithDomain.mockResolvedValue(testCertificate);
    repositoryMock.findCertificatesByDomainId.mockResolvedValue([{ id: '1' }, { id: '2' }]);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SslWorkerService,
        { provide: CrtshService, useValue: crtshServiceMock },
        { provide: SslCheckerService, useValue: sslCheckerServiceMock },
        { provide: SslCertificatesRepository, useValue: repositoryMock },
        { provide: SslCertificatesService, useValue: sslCertificatesServiceMock },
        { provide: getQueueToken(NOTIFICATIONS_QUEUE), useValue: notificationsQueueMock },
        { provide: domainsConfig.KEY, useValue: { verificationRequired: true } },
      ],
    }).compile();

    service = module.get<SslWorkerService>(SslWorkerService);
  });

  describe('refreshDomain', () => {
    const domainCertificate = { id: '1', hostname: 'example.com' };
    const wwwCertificate = { id: '2', hostname: 'www.example.com' };

    it('should check known certificates and hostnames found in crt.sh', async () => {
      crtshServiceMock.getHostnames.mockResolvedValue([
        'example.com',
        'www.example.com',
        'other.com',
        'notexample.com',
      ]);
      repositoryMock.findNewHostnames.mockResolvedValueOnce([]).mockResolvedValueOnce(['www.example.com']);
      repositoryMock.findCertificatesByDomainId
        .mockResolvedValueOnce([domainCertificate])
        .mockResolvedValueOnce([domainCertificate, wwwCertificate]);

      await service.refreshDomain(testDomain.id);
      expect(repositoryMock.findNewHostnames).toHaveBeenLastCalledWith(testDomain.id, [
        'example.com',
        'www.example.com',
      ]);
      expect(repositoryMock.createMultipleHostnames.mock.calls).toEqual([[testDomain, ['www.example.com']]]);
      expect(sslCertificatesServiceMock.queueCertificateCheck.mock.calls).toEqual([['1'], ['2']]);
    });

    it('should check the domain itself, and throw (to retry the job) when crt.sh fails', async () => {
      crtshServiceMock.getHostnames.mockRejectedValue(new Error('crt.sh error'));
      repositoryMock.findNewHostnames.mockResolvedValueOnce(['example.com']);
      repositoryMock.findCertificatesByDomainId.mockResolvedValueOnce([domainCertificate]);

      await expect(service.refreshDomain(testDomain.id)).rejects.toThrow('crt.sh error');
      expect(repositoryMock.createMultipleHostnames).toHaveBeenCalledWith(testDomain, ['example.com']);
      expect(sslCertificatesServiceMock.queueCertificateCheck.mock.calls).toEqual([['1']]);
    });
  });

  describe('checkCertificate', () => {
    it('should save the expiration date', async () => {
      const expirationDate = daysFromNow(30);
      sslCheckerServiceMock.checkSslExpiration.mockResolvedValue(expirationDate);

      await service.checkCertificate('1');
      expect(repositoryMock.updateCertificateExpirationDate).toHaveBeenCalledWith('1', expirationDate);
    });

    it.each([
      ['ENOTFOUND', 'Hostname not found'],
      ['ECONNREFUSED', 'Connection refused'],
      ['OTHER', 'Could not connect to the host'],
    ])('should save the reason without internal details when the host is unreachable (%s)', async (code, reason) => {
      const error = Object.assign(new Error('connect 10.0.0.5:443'), { code });
      sslCheckerServiceMock.checkSslExpiration.mockRejectedValue(error);

      await expect(service.checkCertificate('1')).resolves.toBeUndefined();
      expect(repositoryMock.updateLastError).toHaveBeenCalledWith('1', reason);
      expect(repositoryMock.updateCertificateExpirationDate).not.toHaveBeenCalled();
    });

    it('should ignore a certificate removed in the meantime', async () => {
      repositoryMock.findOneWithDomain.mockResolvedValue(null);

      await service.checkCertificate('1');
      expect(sslCheckerServiceMock.checkSslExpiration).not.toHaveBeenCalled();
    });

    it.each([
      ['expires soon and user was never notified', 3, null, 1],
      ['expires soon and user was notified long ago', 3, -8, 1],
      ['expires soon but user was notified recently', 3, -1, 0],
      ['does not expire soon', 8, null, 0],
      ['is already expired', -1, null, 0],
    ])(
      'should handle notification when certificate %s',
      async (_name, expiresInDays, notifiedInDays, expectedCalls) => {
        sslCheckerServiceMock.checkSslExpiration.mockResolvedValue(daysFromNow(expiresInDays));
        const lastNotifiedAt = notifiedInDays === null ? null : daysFromNow(notifiedInDays);
        repositoryMock.findOneWithDomain.mockResolvedValue({ ...testCertificate, lastNotifiedAt });

        await service.checkCertificate('1');
        expect(notificationsQueueMock.add).toHaveBeenCalledTimes(expectedCalls);
        expect(repositoryMock.updateLastNotifiedAt).toHaveBeenCalledTimes(expectedCalls);
      },
    );
  });

  it('should not connect to hosts of an unverified domain', async () => {
    repositoryMock.findOneWithDomain.mockResolvedValue({
      ...testCertificate,
      domain: { ...testDomain, verifiedAt: null },
    });
    await service.checkCertificate('1');
    expect(sslCheckerServiceMock.checkSslExpiration).not.toHaveBeenCalled();
  });
});

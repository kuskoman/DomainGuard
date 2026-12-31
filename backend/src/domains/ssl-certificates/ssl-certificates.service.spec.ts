import { Test, TestingModule } from '@nestjs/testing';
import { Domain } from '@prisma/client';
import { CrtshService } from '@src/lib/crtsh/crtsh.service';
import { NotificationsService } from '@src/notifications/notifications.service';
import { SslCertificatesRepository } from './ssl-certificates.repository';
import { SslCertificatesService } from './ssl-certificates.service';

describe(SslCertificatesService.name, () => {
  let service: SslCertificatesService;

  const DAY = 24 * 60 * 60 * 1000;
  const daysFromNow = (days: number) => new Date(Date.now() + days * DAY);

  const testDomain = { id: 'domain-1', name: 'example.com', userId: 'test-user-id' } as Domain;
  const testCertificate = { id: '1', domainId: testDomain.id, hostname: 'example.com', lastNotifiedAt: null };

  const repositoryMock = {
    findDomainById: jest.fn(),
    findNewHostnames: jest.fn(),
    createMultipleHostnames: jest.fn(),
    findOne: jest.fn(),
    findCertificatesByDomainId: jest.fn(),
    updateCertificateExpirationDate: jest.fn(),
    updateLastNotifiedAt: jest.fn(),
  };
  const crtshServiceMock = { getHostnames: jest.fn() };
  const notificationsServiceMock = { createNotification: jest.fn() };

  beforeEach(async () => {
    jest.resetAllMocks();
    repositoryMock.findDomainById.mockResolvedValue(testDomain);
    repositoryMock.findOne.mockResolvedValue(testCertificate);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SslCertificatesService,
        { provide: SslCertificatesRepository, useValue: repositoryMock },
        { provide: CrtshService, useValue: crtshServiceMock },
        { provide: NotificationsService, useValue: notificationsServiceMock },
      ],
    }).compile();

    service = module.get<SslCertificatesService>(SslCertificatesService);
  });

  describe('findAndInsertCertificatesForDomain', () => {
    it('should create certificates for new hostnames', async () => {
      crtshServiceMock.getHostnames.mockResolvedValue(['example.com', 'www.example.com']);
      repositoryMock.findNewHostnames.mockResolvedValue(['www.example.com']);

      await service.findAndInsertCertificatesForDomain(testDomain.id);
      expect(crtshServiceMock.getHostnames).toHaveBeenCalledWith(testDomain.name);
      expect(repositoryMock.createMultipleHostnames).toHaveBeenCalledWith(testDomain, ['www.example.com']);
    });

    it('should not create certificates when there are no new hostnames', async () => {
      crtshServiceMock.getHostnames.mockResolvedValue(['example.com']);
      repositoryMock.findNewHostnames.mockResolvedValue([]);

      await expect(service.findAndInsertCertificatesForDomain(testDomain.id)).resolves.toEqual([]);
      expect(repositoryMock.createMultipleHostnames).not.toHaveBeenCalled();
    });
  });

  describe('refreshCertificateById', () => {
    it('should update the expiration date', async () => {
      const expirationDate = daysFromNow(30);
      jest.spyOn(service, 'checkSslExpiration').mockResolvedValue(expirationDate);

      await service.refreshCertificateById(testCertificate.id);
      expect(repositoryMock.updateCertificateExpirationDate).toHaveBeenCalledWith(testCertificate.id, expirationDate);
    });

    it('should not update the certificate when expiration date is not available', async () => {
      jest.spyOn(service, 'checkSslExpiration').mockResolvedValue(null);

      await service.refreshCertificateById(testCertificate.id);
      expect(repositoryMock.updateCertificateExpirationDate).not.toHaveBeenCalled();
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
        jest.spyOn(service, 'checkSslExpiration').mockResolvedValue(daysFromNow(expiresInDays));
        const lastNotifiedAt = notifiedInDays === null ? null : daysFromNow(notifiedInDays);
        repositoryMock.findOne.mockResolvedValue({ ...testCertificate, lastNotifiedAt });

        await service.refreshCertificateById(testCertificate.id);
        expect(notificationsServiceMock.createNotification).toHaveBeenCalledTimes(expectedCalls);
        expect(repositoryMock.updateLastNotifiedAt).toHaveBeenCalledTimes(expectedCalls);
      },
    );
  });

  describe('updateCertificateExpirationDatesForDomain', () => {
    const certificates = [testCertificate, { ...testCertificate, id: '2', hostname: 'www.example.com' }];

    beforeEach(() => {
      repositoryMock.findCertificatesByDomainId.mockResolvedValue(certificates);
    });

    it('should update all certificates of the domain', async () => {
      jest.spyOn(service, 'checkSslExpiration').mockResolvedValue(daysFromNow(30));

      await service.updateCertificateExpirationDatesForDomain(testDomain);
      expect(repositoryMock.updateCertificateExpirationDate).toHaveBeenCalledTimes(2);
    });

    // BUG: hostnames from crt.sh are often offline, and one of them rejects the whole Promise.all
    it.failing('should not reject when one of the hosts is unreachable', async () => {
      jest
        .spyOn(service, 'checkSslExpiration')
        .mockRejectedValueOnce(new Error('ENOTFOUND'))
        .mockResolvedValueOnce(daysFromNow(30));

      await service.updateCertificateExpirationDatesForDomain(testDomain);
    });
  });
});

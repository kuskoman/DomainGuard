import { Test, TestingModule } from '@nestjs/testing';
import { Domain } from '@prisma/client';
import { DbService } from '@src/lib/db/db.service';
import { SslCertificatesRepository } from './ssl-certificates.repository';

describe(SslCertificatesRepository.name, () => {
  let repository: SslCertificatesRepository;

  const testDomain = { id: 'domain-1', name: 'example.com' } as Domain;
  const testCertificate = { id: '1', hostname: 'example.com' };

  const mockDbService = {
    domain: {
      findMany: jest.fn().mockResolvedValue([testDomain]),
      findUniqueOrThrow: jest.fn().mockResolvedValue(testDomain),
    },
    sslCertificate: {
      findMany: jest.fn().mockResolvedValue([testCertificate]),
      findFirst: jest.fn().mockResolvedValue(testCertificate),
      findUnique: jest.fn().mockResolvedValue(testCertificate),
      update: jest.fn().mockResolvedValue(testCertificate),
      createMany: jest.fn().mockResolvedValue({ count: 2 }),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [SslCertificatesRepository, { provide: DbService, useValue: mockDbService }],
    }).compile();

    repository = module.get<SslCertificatesRepository>(SslCertificatesRepository);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('finding domains', () => {
    it('should find all domains', async () => {
      await expect(repository.findAllDomains()).resolves.toEqual([testDomain]);
    });

    it('should find a domain by id', async () => {
      await expect(repository.findDomainById(testDomain.id)).resolves.toEqual(testDomain);
      expect(mockDbService.domain.findUniqueOrThrow).toHaveBeenCalledWith({ where: { id: testDomain.id } });
    });
  });

  describe('finding certificates', () => {
    it('should find a certificate of the user', async () => {
      await expect(repository.findOneWithUser('1', 'user-id')).resolves.toEqual(testCertificate);
      expect(mockDbService.sslCertificate.findFirst).toHaveBeenCalledWith({
        where: { id: '1', domain: { userId: 'user-id' } },
      });
    });

    it('should find a certificate with its domain', async () => {
      await expect(repository.findOneWithDomain('1')).resolves.toEqual(testCertificate);
      expect(mockDbService.sslCertificate.findUnique).toHaveBeenCalledWith({
        where: { id: '1' },
        include: { domain: true },
      });
    });

    it('should find new hostnames of the domain', async () => {
      const hostnames = ['example.com', 'www.example.com'];
      await expect(repository.findNewHostnames('1', hostnames)).resolves.toEqual(['www.example.com']);
      expect(mockDbService.sslCertificate.findMany).toHaveBeenCalledWith({
        where: { domainId: '1', hostname: { in: hostnames } },
        select: { hostname: true },
      });
    });

    it('should find certificates by domain id', async () => {
      await expect(repository.findCertificatesByDomainId(testDomain.id)).resolves.toEqual([testCertificate]);
      expect(mockDbService.sslCertificate.findMany).toHaveBeenCalledWith({
        where: { domain: { id: testDomain.id } },
      });
    });

    it('should find existing hostnames', async () => {
      await expect(repository.getExistingHostnames(['example.com'])).resolves.toEqual([testCertificate]);
      expect(mockDbService.sslCertificate.findMany).toHaveBeenCalledWith({
        where: { hostname: { in: ['example.com'] } },
        select: { hostname: true },
      });
    });
  });

  describe('findExpiringCertificates', () => {
    it('should find certificates expiring within the threshold (in seconds)', async () => {
      const lastNotifiedAt = new Date();
      const threshold = 60;
      const now = Date.now();
      await repository.findExpiringCertificates(threshold, lastNotifiedAt);

      const [{ where }] = mockDbService.sslCertificate.findMany.mock.calls[0];
      expect(where.lastNotifiedAt).toEqual({ lte: lastNotifiedAt });
      expect(where.expirationDate.lte.getTime()).toBeGreaterThanOrEqual(now + threshold * 1000);
      expect(where.expirationDate.lte.getTime()).toBeLessThan(now + threshold * 1000 + 5000);
    });

    it('should find only certificates without notifications by default', async () => {
      await repository.findExpiringCertificates();
      const [{ where }] = mockDbService.sslCertificate.findMany.mock.calls[0];
      expect(where.lastNotifiedAt).toBeNull();
    });
  });

  describe('updating certificates', () => {
    it('should update last notified at', async () => {
      const lastNotifiedAt = new Date();
      await repository.updateLastNotifiedAt('1', lastNotifiedAt);
      expect(mockDbService.sslCertificate.update).toHaveBeenCalledWith({
        where: { id: '1' },
        data: { lastNotifiedAt },
      });
    });

    it('should update expiration date and last checked at', async () => {
      const expirationDate = new Date();
      await repository.updateCertificateExpirationDate('1', expirationDate);
      expect(mockDbService.sslCertificate.update).toHaveBeenCalledWith({
        where: { id: '1' },
        data: { expirationDate, lastCheckedAt: expect.any(Date), lastError: null },
      });
    });
  });

  describe('updateLastError', () => {
    it('should save the error', async () => {
      await repository.updateLastError('1', 'ENOTFOUND');
      expect(mockDbService.sslCertificate.update).toHaveBeenCalledWith({
        where: { id: '1' },
        data: { lastError: 'ENOTFOUND', lastCheckedAt: expect.any(Date) },
      });
    });
  });

  describe('createMultipleHostnames', () => {
    it('should create a certificate for every hostname', async () => {
      await repository.createMultipleHostnames(testDomain, ['a.example.com', 'b.example.com']);
      expect(mockDbService.sslCertificate.createMany).toHaveBeenCalledWith({
        data: [
          { domainId: testDomain.id, hostname: 'a.example.com' },
          { domainId: testDomain.id, hostname: 'b.example.com' },
        ],
        skipDuplicates: true,
      });
    });
  });
});

import { Test, TestingModule } from '@nestjs/testing';
import { DomainsRepository } from './domains.repository';
import { DbService } from '@src/lib/db/db.service';
import {
  CreateDomainInput,
  FindDomainsByUserInput,
  FindDomainInput,
  RemoveDomainInput,
  UpdateExpirationDateInput,
} from './domains.interfaces';
import { NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import { DomainsService } from './domains.service';
import { domainsConfig } from '@src/config/domains.config';
import { DomainsOwnershipService } from './domains-ownership/domains-ownership.service';
import { DomainsExpirationService } from './domains-expiration/domains-expiration.service';
import { NotificationsService } from '@src/notifications/notifications.service';
import { SslCertificatesService } from './ssl-certificates/ssl-certificates.service';

describe(DomainsRepository.name, () => {
  let repository: DomainsRepository;

  const testDomain = {
    id: '1',
    name: 'example.com',
    userId: 'test-user-id',
  };

  const testExpirationDate = new Date();

  const testUpdatedDomain = {
    ...testDomain,
    expirationDate: testExpirationDate,
  };

  const mockDbService = {
    domain: {
      create: jest.fn().mockResolvedValue(testDomain),
      findMany: jest.fn().mockResolvedValue([testDomain]),
      findFirst: jest.fn().mockResolvedValue(testDomain),
      findUnique: jest.fn().mockResolvedValue(testDomain),
      delete: jest.fn().mockResolvedValue(testDomain),
      update: jest.fn().mockResolvedValue(testUpdatedDomain),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DomainsRepository,
        {
          provide: DbService,
          useValue: mockDbService,
        },
      ],
    }).compile();

    repository = module.get<DomainsRepository>(DomainsRepository);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('create', () => {
    it('should create a domain', async () => {
      const input: CreateDomainInput = { name: testDomain.name, userId: testDomain.userId };

      mockDbService.domain.findFirst.mockResolvedValueOnce(null);

      const result = await repository.create(input);
      expect(result).toEqual(testDomain);
      expect(mockDbService.domain.create).toHaveBeenCalledWith({
        data: {
          name: input.name,
          user: { connect: { id: input.userId } },
        },
      });
    });

    it('should throw an error when a domain with the same name already exists', async () => {
      const input: CreateDomainInput = { name: testDomain.name, userId: testDomain.userId };

      mockDbService.domain.findFirst.mockResolvedValueOnce(testDomain);

      await expect(repository.create(input)).rejects.toThrow(UnprocessableEntityException);
    });
  });

  describe('findAllWithUser', () => {
    it('should find all domains for a user', async () => {
      const input: FindDomainsByUserInput = { userId: testDomain.userId };
      const result = await repository.findAllWithUser(input);
      expect(result).toEqual([testDomain]);
      expect(mockDbService.domain.findMany).toHaveBeenCalledWith({
        where: { user: { id: input.userId } },
        include: { sslCertificates: { select: { hostname: true, expirationDate: true, lastCheckedAt: true } } },
      });
    });
  });

  describe('findOneWithUser', () => {
    it('should find one domain by id for a user', async () => {
      const input: FindDomainInput = { id: testDomain.id, userId: testDomain.userId };
      const result = await repository.findOneWithUser(input);
      expect(result).toEqual(testDomain);
      expect(mockDbService.domain.findFirst).toHaveBeenCalledWith({
        where: { id: input.id, user: { id: input.userId } },
      });
    });

    it('should find one domain by id when userId is not provided', async () => {
      const input: FindDomainInput = { id: testDomain.id };
      const result = await repository.findOneWithUser(input);
      expect(result).toEqual(testDomain);
      expect(mockDbService.domain.findFirst).toHaveBeenCalledWith({
        where: { id: input.id },
      });
    });
  });

  describe('removeWithUser', () => {
    it('should remove a domain by id for a user', async () => {
      const input: RemoveDomainInput = { id: testDomain.id, userId: testDomain.userId };
      const result = await repository.removeWithUser(input);
      expect(result).toEqual(testDomain);
      expect(mockDbService.domain.delete).toHaveBeenCalledWith({
        where: { id: input.id, user: { id: input.userId } },
      });
    });

    it('should remove a domain by id when userId is not provided', async () => {
      const input: RemoveDomainInput = { id: testDomain.id };
      const result = await repository.removeWithUser(input);
      expect(result).toEqual(testDomain);
      expect(mockDbService.domain.delete).toHaveBeenCalledWith({
        where: { id: input.id },
      });
    });
  });

  describe('findAll', () => {
    it('should find all domains', async () => {
      const result = await repository.findAll();
      expect(result).toEqual([testDomain]);
      expect(mockDbService.domain.findMany).toHaveBeenCalledWith();
    });
  });

  describe('findOne', () => {
    it('should find one domain by id', async () => {
      const input: FindDomainInput = { id: testDomain.id };
      const result = await repository.findOne(input);
      expect(result).toEqual(testDomain);
      expect(mockDbService.domain.findUnique).toHaveBeenCalledWith({
        where: { id: input.id },
      });
    });
  });

  describe('remove', () => {
    it('should remove a domain by id', async () => {
      const input: RemoveDomainInput = { id: testDomain.id };
      const result = await repository.remove(input);
      expect(result).toEqual(testDomain);
      expect(mockDbService.domain.delete).toHaveBeenCalledWith({
        where: { id: input.id },
      });
    });
  });

  describe('updateExpirationMetadata', () => {
    it('should update a domain expiration date', async () => {
      const mockedDate = new Date();
      const mockedResult = { ...testDomain, lastCheckedAt: mockedDate, expirationDate: testExpirationDate };
      mockDbService.domain.update.mockResolvedValueOnce(mockedResult);

      const input: UpdateExpirationDateInput = {
        id: testDomain.id,
        expirationDate: testExpirationDate,
        renewalDate: null,
      };
      const result = await repository.updateExpirationMetadata(input);

      expect(result.expirationDate).toEqual(input.expirationDate);
      expect(result.lastCheckedAt).toEqual(mockedResult.lastCheckedAt);

      expect(mockDbService.domain.update).toHaveBeenCalledWith({
        where: { id: input.id },
        data: { expirationDate: input.expirationDate, renewalDate: null, lastCheckedAt: expect.any(Date) },
      });
    });
  });

  describe('findDomainsNotCheckedInLastDays', () => {
    it('should find domains that were not checked in the last days', async () => {
      const days = 30;
      const date = new Date();
      date.setDate(date.getDate() - days);
      const mockedResult = [testDomain];
      mockDbService.domain.findMany.mockResolvedValueOnce(mockedResult);

      const result = await repository.findDomainsNotCheckedInLastDays(days);

      expect(result).toEqual(mockedResult);
      expect(mockDbService.domain.findMany).toHaveBeenCalledWith({
        where: {
          OR: [
            {
              lastCheckedAt: {
                lt: date,
              },
            },
            {
              lastCheckedAt: null,
            },
          ],
        },
      });
    });
  });
});

describe(DomainsService.name, () => {
  let service: DomainsService;

  const DAY = 24 * 60 * 60 * 1000;
  const daysFromNow = (days: number) => new Date(Date.now() + days * DAY);

  const testDomain = {
    id: '1',
    name: 'example.com',
    userId: 'test-user-id',
    expirationDate: daysFromNow(100),
    renewalDate: null,
    lastNotifiedAt: null,
    verificationToken: 'verification-token',
    verifiedAt: new Date() as Date | null,
  };
  const unverifiedDomain = { ...testDomain, verifiedAt: null };

  const config = { verificationRequired: true };
  const ownershipServiceMock = { hasVerificationRecord: jest.fn() };
  const repositoryMock = {
    create: jest.fn(),
    findAll: jest.fn(),
    findAllWithUser: jest.fn(),
    findOne: jest.fn(),
    findOneWithUserWithCertificates: jest.fn(),
    remove: jest.fn(),
    removeWithUser: jest.fn(),
    updateExpirationMetadata: jest.fn(),
    updateLastNotifiedAt: jest.fn(),
    markAsVerified: jest.fn(),
  };
  const expirationServiceMock = { getExpirationMetadata: jest.fn() };
  const notificationsServiceMock = { createNotification: jest.fn() };
  const sslCertificatesServiceMock = { queueDomainRefresh: jest.fn(), addHostname: jest.fn() };

  beforeEach(async () => {
    jest.resetAllMocks();
    repositoryMock.create.mockResolvedValue(testDomain);
    repositoryMock.findAll.mockResolvedValue([testDomain]);
    repositoryMock.findAllWithUser.mockResolvedValue([testDomain]);
    repositoryMock.findOne.mockResolvedValue(testDomain);
    repositoryMock.findOneWithUserWithCertificates.mockResolvedValue(testDomain);
    repositoryMock.remove.mockResolvedValue(testDomain);
    repositoryMock.removeWithUser.mockResolvedValue(testDomain);
    repositoryMock.updateExpirationMetadata.mockResolvedValue(testDomain);
    expirationServiceMock.getExpirationMetadata.mockResolvedValue({
      expirationDate: testDomain.expirationDate,
      renewalDate: null,
    });
    sslCertificatesServiceMock.queueDomainRefresh.mockResolvedValue(undefined);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DomainsService,
        { provide: DomainsRepository, useValue: repositoryMock },
        { provide: DomainsExpirationService, useValue: expirationServiceMock },
        { provide: NotificationsService, useValue: notificationsServiceMock },
        { provide: SslCertificatesService, useValue: sslCertificatesServiceMock },
        { provide: DomainsOwnershipService, useValue: ownershipServiceMock },
        { provide: domainsConfig.KEY, useValue: config },
      ],
    }).compile();

    service = module.get<DomainsService>(DomainsService);
  });

  describe('create', () => {
    it('should create a domain and queue refresh of its certificates', async () => {
      await expect(service.create(testDomain.name, testDomain.userId)).resolves.toEqual(testDomain);
      expect(repositoryMock.create).toHaveBeenCalledWith({ name: testDomain.name, userId: testDomain.userId });
      expect(sslCertificatesServiceMock.queueDomainRefresh).toHaveBeenCalledWith(testDomain.id);
    });

    it('should create a domain even if background updates fail', async () => {
      expirationServiceMock.getExpirationMetadata.mockRejectedValue(new Error('whois error'));
      sslCertificatesServiceMock.queueDomainRefresh.mockRejectedValue(new Error('Redis error'));

      await expect(service.create(testDomain.name, testDomain.userId)).resolves.toEqual(testDomain);
    });
  });

  describe('finding domains', () => {
    it('should find all domains', async () => {
      await expect(service.findAll()).resolves.toEqual([testDomain]);
    });

    it('should find all domains for a user', async () => {
      await expect(service.findAllWithUser(testDomain.userId)).resolves.toEqual([testDomain]);
      expect(repositoryMock.findAllWithUser).toHaveBeenCalledWith({ userId: testDomain.userId });
    });

    it('should find one domain', async () => {
      await expect(service.findOne(testDomain.id)).resolves.toEqual(testDomain);
    });

    it('should find one domain for a user', async () => {
      await expect(service.findOneWithUser(testDomain.id, testDomain.userId)).resolves.toEqual(testDomain);
    });

    it('should throw NotFoundException when domain is not found', async () => {
      repositoryMock.findOne.mockResolvedValue(null);
      repositoryMock.findOneWithUserWithCertificates.mockResolvedValue(null);

      await expect(service.findOne('wrong-id')).rejects.toThrow(NotFoundException);
      await expect(service.findOneWithUser('wrong-id', testDomain.userId)).rejects.toThrow(NotFoundException);
    });

    it('should throw UnprocessableEntityException when id is missing', async () => {
      await expect(service.findOne('')).rejects.toThrow(UnprocessableEntityException);
      await expect(service.findOneWithUser('', testDomain.userId)).rejects.toThrow(UnprocessableEntityException);
      await expect(service.findOneWithUser(testDomain.id, '')).rejects.toThrow(UnprocessableEntityException);
    });
  });

  describe('removing domains', () => {
    it('should remove a domain', async () => {
      await expect(service.remove(testDomain.id)).resolves.toEqual(testDomain);
      expect(repositoryMock.remove).toHaveBeenCalledWith({ id: testDomain.id });
    });

    it('should remove a domain of a user', async () => {
      await expect(service.removeWithUser(testDomain.id, testDomain.userId)).resolves.toEqual(testDomain);
    });

    it('should not remove a domain of another user', async () => {
      repositoryMock.findOneWithUserWithCertificates.mockResolvedValue(null);

      await expect(service.removeWithUser(testDomain.id, 'other-user')).rejects.toThrow(NotFoundException);
      expect(repositoryMock.removeWithUser).not.toHaveBeenCalled();
    });
  });

  describe('updateDomainExpirationDateWithUser', () => {
    it('should update a domain of a user', async () => {
      await expect(service.updateDomainExpirationDateWithUser(testDomain.id, testDomain.userId)).resolves.toEqual(
        testDomain,
      );
    });

    it('should not update a domain of another user', async () => {
      repositoryMock.findOneWithUserWithCertificates.mockResolvedValue(null);

      await expect(service.updateDomainExpirationDateWithUser(testDomain.id, 'other-user')).rejects.toThrow(
        NotFoundException,
      );
      expect(repositoryMock.updateExpirationMetadata).not.toHaveBeenCalled();
    });
  });

  describe('updateDomainExpirationDates', () => {
    it('should save expiration metadata', async () => {
      await service.updateDomainExpirationDates(testDomain.id);
      expect(repositoryMock.updateExpirationMetadata).toHaveBeenCalledWith({
        id: testDomain.id,
        expirationDate: testDomain.expirationDate,
        renewalDate: null,
      });
    });

    it('should notify the user and throw when whois data is not available', async () => {
      expirationServiceMock.getExpirationMetadata.mockResolvedValue(null);

      await expect(service.updateDomainExpirationDates(testDomain.id)).rejects.toThrow(UnprocessableEntityException);
      expect(notificationsServiceMock.createNotification).toHaveBeenCalledWith(testDomain.userId, {
        message: expect.stringContaining('Error updating expiration date'),
        topic: 'DOMAIN_EXPIRATION',
      });
    });

    it.each([
      ['expires soon and user was never notified', 10, null, 1],
      ['expires soon and user was notified long ago', 10, -8, 1],
      ['expires soon but user was notified recently', 10, -1, 0],
      ['does not expire soon', 31, null, 0],
      ['is already expired', -1, null, 0],
    ])('should handle notification when domain %s', async (_name, expiresInDays, notifiedInDays, expectedCalls) => {
      repositoryMock.updateExpirationMetadata.mockResolvedValue({
        ...testDomain,
        expirationDate: daysFromNow(expiresInDays),
        lastNotifiedAt: notifiedInDays === null ? null : daysFromNow(notifiedInDays),
      });

      await service.updateDomainExpirationDates(testDomain.id);
      expect(notificationsServiceMock.createNotification).toHaveBeenCalledTimes(expectedCalls);
      expect(repositoryMock.updateLastNotifiedAt).toHaveBeenCalledTimes(expectedCalls);
    });
  });

  describe('verification of ownership', () => {
    beforeEach(() => {
      config.verificationRequired = true;
      repositoryMock.create.mockResolvedValue(unverifiedDomain);
      repositoryMock.findOne.mockResolvedValue(unverifiedDomain);
      repositoryMock.findOneWithUserWithCertificates.mockResolvedValue(unverifiedDomain);
      repositoryMock.markAsVerified.mockResolvedValue(testDomain);
    });

    it('should not check an unverified domain', async () => {
      await service.create(testDomain.name, testDomain.userId);
      await expect(service.updateDomainExpirationDates(testDomain.id)).rejects.toThrow('is not verified');
      expect(expirationServiceMock.getExpirationMetadata).not.toHaveBeenCalled();
      expect(sslCertificatesServiceMock.queueDomainRefresh).not.toHaveBeenCalled();
    });

    it('should check an unverified domain when verification is not required', async () => {
      config.verificationRequired = false;
      await service.create(testDomain.name, testDomain.userId);
      // checks are started in the background
      await new Promise(setImmediate);
      expect(sslCertificatesServiceMock.queueDomainRefresh).toHaveBeenCalledWith(testDomain.id);
    });

    it('should verify the domain and start checking it', async () => {
      ownershipServiceMock.hasVerificationRecord.mockResolvedValue(true);
      repositoryMock.findOne.mockResolvedValue(testDomain);
      await expect(service.verifyWithUser(testDomain.id, testDomain.userId)).resolves.toEqual(testDomain);
      expect(ownershipServiceMock.hasVerificationRecord).toHaveBeenCalledWith(testDomain.name, 'verification-token');
      // checks are started in the background
      await new Promise(setImmediate);
      expect(sslCertificatesServiceMock.queueDomainRefresh).toHaveBeenCalledWith(testDomain.id);
    });

    it('should not verify the domain without the DNS record', async () => {
      ownershipServiceMock.hasVerificationRecord.mockResolvedValue(false);
      await expect(service.verifyWithUser(testDomain.id, testDomain.userId)).rejects.toThrow(
        UnprocessableEntityException,
      );
      expect(repositoryMock.markAsVerified).not.toHaveBeenCalled();
    });
  });

  it('should keep the known date when the registry does not return it', async () => {
    expirationServiceMock.getExpirationMetadata.mockResolvedValue({ expirationDate: null, renewalDate: null });
    await service.updateDomainExpirationDates(testDomain.id);
    expect(repositoryMock.updateExpirationMetadata).toHaveBeenCalledWith({
      id: testDomain.id,
      expirationDate: testDomain.expirationDate,
      renewalDate: null,
    });
  });

  describe('addHostnameWithUser', () => {
    it('should add a subdomain', async () => {
      await service.addHostnameWithUser(testDomain.id, testDomain.userId, 'API.example.com');
      expect(sslCertificatesServiceMock.addHostname).toHaveBeenCalledWith(testDomain.id, 'api.example.com');
    });

    it.each(['example.com', 'other.com', 'notexample.com', 'example.com.evil.com'])(
      'should reject %s',
      async (hostname) => {
        await expect(service.addHostnameWithUser(testDomain.id, testDomain.userId, hostname)).rejects.toThrow(
          'is not a subdomain',
        );
        expect(sslCertificatesServiceMock.addHostname).not.toHaveBeenCalled();
      },
    );

    it('should reject a subdomain of an unverified domain', async () => {
      repositoryMock.findOneWithUserWithCertificates.mockResolvedValue(unverifiedDomain);
      await expect(service.addHostnameWithUser(testDomain.id, testDomain.userId, 'api.example.com')).rejects.toThrow(
        'is not verified',
      );
    });
  });

  it('should check certificates even if whois is not available', async () => {
    expirationServiceMock.getExpirationMetadata.mockRejectedValue(new Error('getaddrinfo ENOTFOUND'));
    await expect(service.updateDomainExpirationDates(testDomain.id)).rejects.toThrow(UnprocessableEntityException);
    expect(sslCertificatesServiceMock.queueDomainRefresh).toHaveBeenCalledWith(testDomain.id);
    expect(notificationsServiceMock.createNotification).not.toHaveBeenCalled();
  });
});

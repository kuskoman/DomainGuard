import { Test, TestingModule } from '@nestjs/testing';
import { DomainsCronService } from './domains.cron.service';
import { DomainsService } from './domains.service';
import { DomainsRepository } from './domains.repository';

describe(DomainsCronService.name, () => {
  let service: DomainsCronService;

  const testDomains = [
    { id: '1', name: 'example.com' },
    { id: '2', name: 'example.org' },
  ];

  const domainsServiceMock = {
    updateDomainExpirationDates: jest.fn(),
    isVerificationPending: jest.fn().mockReturnValue(false),
  };
  const domainsRepositoryMock = { findAll: jest.fn().mockResolvedValue(testDomains) };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DomainsCronService,
        { provide: DomainsService, useValue: domainsServiceMock },
        { provide: DomainsRepository, useValue: domainsRepositoryMock },
      ],
    }).compile();

    service = module.get<DomainsCronService>(DomainsCronService);
  });

  describe('updateAllDomains', () => {
    it('should update every domain and return their number', async () => {
      await expect(service.updateAllDomains()).resolves.toEqual(2);
      expect(domainsServiceMock.updateDomainExpirationDates.mock.calls).toEqual([['1'], ['2']]);
    });

    it('should continue when updating one of the domains fails', async () => {
      domainsServiceMock.updateDomainExpirationDates.mockReset().mockRejectedValueOnce(new Error('whois error'));

      await service.updateAllDomains();
      expect(domainsServiceMock.updateDomainExpirationDates).toHaveBeenCalledTimes(2);
    });
  });

  it('should skip domains that are not verified', async () => {
    domainsServiceMock.isVerificationPending.mockReturnValueOnce(true);
    await expect(service.updateAllDomains()).resolves.toEqual(1);
  });
});

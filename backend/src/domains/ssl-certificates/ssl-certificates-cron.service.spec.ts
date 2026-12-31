import { Test, TestingModule } from '@nestjs/testing';
import { SslCertificatesCronService } from './ssl-certificates-cron.service';
import { SslCertificatesRepository } from './ssl-certificates.repository';
import { SslCertificatesService } from './ssl-certificates.service';

describe(SslCertificatesCronService.name, () => {
  let service: SslCertificatesCronService;

  const testDomains = [
    { id: '1', name: 'example.com' },
    { id: '2', name: 'example.org' },
  ];

  const sslCertificatesServiceMock = {
    findAndInsertCertificatesForDomain: jest.fn(),
    updateCertificateExpirationDatesForDomain: jest.fn(),
  };
  const sslCertificatesRepositoryMock = { findAllDomains: jest.fn().mockResolvedValue(testDomains) };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SslCertificatesCronService,
        { provide: SslCertificatesService, useValue: sslCertificatesServiceMock },
        { provide: SslCertificatesRepository, useValue: sslCertificatesRepositoryMock },
      ],
    }).compile();

    service = module.get<SslCertificatesCronService>(SslCertificatesCronService);
  });

  describe('updateAllCertificates', () => {
    it('should find and update certificates of every domain', async () => {
      await service.updateAllCertificates();

      expect(sslCertificatesServiceMock.findAndInsertCertificatesForDomain.mock.calls).toEqual([['1'], ['2']]);
      expect(sslCertificatesServiceMock.updateCertificateExpirationDatesForDomain.mock.calls).toEqual(
        testDomains.map((domain) => [domain]),
      );
    });

    // BUG: single failing crt.sh query stops the whole update
    it.failing('should continue when updating one of the domains fails', async () => {
      sslCertificatesServiceMock.findAndInsertCertificatesForDomain
        .mockReset()
        .mockRejectedValueOnce(new Error('crt.sh error'));

      await service.updateAllCertificates().catch(() => undefined);
      expect(sslCertificatesServiceMock.findAndInsertCertificatesForDomain).toHaveBeenCalledTimes(2);
    });
  });
});

import { Test, TestingModule } from '@nestjs/testing';
import { SslCertificatesRepository } from '@src/domains/ssl-certificates/ssl-certificates.repository';
import { SslCertificatesService } from '@src/domains/ssl-certificates/ssl-certificates.service';
import { domainsConfig } from '@src/config/domains.config';
import { SslWorkerCronService } from './ssl-worker.cron.service';

describe(SslWorkerCronService.name, () => {
  let service: SslWorkerCronService;

  const sslCertificatesServiceMock = { queueDomainRefresh: jest.fn() };
  const sslCertificatesRepositoryMock = { findAllDomains: jest.fn().mockResolvedValue([{ id: '1' }, { id: '2' }]) };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SslWorkerCronService,
        { provide: SslCertificatesService, useValue: sslCertificatesServiceMock },
        { provide: SslCertificatesRepository, useValue: sslCertificatesRepositoryMock },
        { provide: domainsConfig.KEY, useValue: { verificationRequired: true } },
      ],
    }).compile();

    service = module.get<SslWorkerCronService>(SslWorkerCronService);
  });

  it('should queue refresh of every verified domain', async () => {
    await service.queueAllDomains();
    expect(sslCertificatesRepositoryMock.findAllDomains).toHaveBeenCalledWith(true);
    expect(sslCertificatesServiceMock.queueDomainRefresh.mock.calls).toEqual([['1'], ['2']]);
  });
});

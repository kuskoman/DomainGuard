import { Test, TestingModule } from '@nestjs/testing';
import { SslCertificatesRepository } from '@src/domains/ssl-certificates/ssl-certificates.repository';
import { SslCertificatesService } from '@src/domains/ssl-certificates/ssl-certificates.service';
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
      ],
    }).compile();

    service = module.get<SslWorkerCronService>(SslWorkerCronService);
  });

  it('should queue refresh of every domain', async () => {
    await service.queueAllDomains();
    expect(sslCertificatesServiceMock.queueDomainRefresh.mock.calls).toEqual([['1'], ['2']]);
  });
});

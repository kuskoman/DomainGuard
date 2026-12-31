import { getQueueToken } from '@nestjs/bullmq';
import { NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { SSL_CERTIFICATES_QUEUE } from '@src/lib/queue/queue.const';
import { SslCertificatesRepository } from './ssl-certificates.repository';
import { SslCertificatesService } from './ssl-certificates.service';

describe(SslCertificatesService.name, () => {
  let service: SslCertificatesService;

  const testCertificate = { id: '1', hostname: 'example.com' };
  const repositoryMock = { findOneWithUser: jest.fn() };
  const queueMock = { add: jest.fn() };

  beforeEach(async () => {
    jest.resetAllMocks();
    repositoryMock.findOneWithUser.mockResolvedValue(testCertificate);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SslCertificatesService,
        { provide: SslCertificatesRepository, useValue: repositoryMock },
        { provide: getQueueToken(SSL_CERTIFICATES_QUEUE), useValue: queueMock },
      ],
    }).compile();

    service = module.get<SslCertificatesService>(SslCertificatesService);
  });

  it('should find a certificate of the user', async () => {
    await expect(service.findOneWithUser('1', 'user-id')).resolves.toEqual(testCertificate);
    expect(repositoryMock.findOneWithUser).toHaveBeenCalledWith('1', 'user-id');
  });

  it('should not find or queue a certificate of another user', async () => {
    repositoryMock.findOneWithUser.mockResolvedValue(null);

    await expect(service.findOneWithUser('1', 'other-id')).rejects.toThrow(NotFoundException);
    await expect(service.queueCertificateRefreshWithUser('1', 'other-id')).rejects.toThrow(NotFoundException);
    expect(queueMock.add).not.toHaveBeenCalled();
  });

  it('should queue a deduplicated certificate check', async () => {
    await service.queueCertificateRefreshWithUser('1', 'user-id');
    expect(queueMock.add).toHaveBeenCalledWith(
      'check-certificate',
      { certificateId: '1' },
      { deduplication: { id: 'certificate-1' } },
    );
  });

  it('should queue a deduplicated and retried domain refresh', async () => {
    await service.queueDomainRefresh('1');
    expect(queueMock.add).toHaveBeenCalledWith(
      'refresh-domain',
      { domainId: '1' },
      expect.objectContaining({ deduplication: { id: 'domain-1' }, attempts: 5 }),
    );
  });
});

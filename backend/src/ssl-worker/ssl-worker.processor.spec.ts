import { Test, TestingModule } from '@nestjs/testing';
import { Job } from 'bullmq';
import { SslCertificatesJob } from '@src/lib/queue/queue.interfaces';
import { SslWorkerProcessor } from './ssl-worker.processor';
import { SslWorkerService } from './ssl-worker.service';

describe(SslWorkerProcessor.name, () => {
  let processor: SslWorkerProcessor;

  const sslWorkerServiceMock = { refreshDomain: jest.fn(), checkCertificate: jest.fn() };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [SslWorkerProcessor, { provide: SslWorkerService, useValue: sslWorkerServiceMock }],
    }).compile();

    processor = module.get<SslWorkerProcessor>(SslWorkerProcessor);
  });

  it('should refresh a domain', async () => {
    await processor.process({ name: SslCertificatesJob.RefreshDomain, data: { domainId: '1' } } as Job);
    expect(sslWorkerServiceMock.refreshDomain).toHaveBeenCalledWith('1');
  });

  it('should check a certificate', async () => {
    await processor.process({ name: SslCertificatesJob.CheckCertificate, data: { certificateId: '2' } } as Job);
    expect(sslWorkerServiceMock.checkCertificate).toHaveBeenCalledWith('2');
  });

  it('should throw an error for an unknown job', async () => {
    await expect(processor.process({ name: 'other' } as Job)).rejects.toThrow('Unknown job: other');
  });
});

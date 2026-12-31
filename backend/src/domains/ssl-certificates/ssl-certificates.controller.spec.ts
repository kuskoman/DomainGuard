import { Test, TestingModule } from '@nestjs/testing';
import { SslCertificate } from '@prisma/client';
import { LoggedGuard } from '@src/auth/guards/logged.guard';
import { SslCertificateDto } from './dto/ssl-certificate.dto';
import { SslCertificatesController } from './ssl-certificates.controller';
import { SslCertificatesService } from './ssl-certificates.service';

describe(SslCertificatesController.name, () => {
  let controller: SslCertificatesController;

  const userId = 'test-user-id';
  const testCertificate = { id: '1', hostname: 'example.com' } as SslCertificate;
  const sslCertificatesServiceMock = {
    findOneWithUser: jest.fn().mockResolvedValue(testCertificate),
    queueCertificateRefreshWithUser: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [SslCertificatesController],
      providers: [{ provide: SslCertificatesService, useValue: sslCertificatesServiceMock }],
    })
      .overrideGuard(LoggedGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<SslCertificatesController>(SslCertificatesController);
  });

  it('should return a certificate of the user', async () => {
    await expect(controller.findOne(userId, '1')).resolves.toEqual(new SslCertificateDto(testCertificate));
    expect(sslCertificatesServiceMock.findOneWithUser).toHaveBeenCalledWith('1', userId);
  });

  it('should queue the refresh', async () => {
    await expect(controller.refresh(userId, '1')).resolves.toEqual({ message: 'Certificate refresh queued' });
    expect(sslCertificatesServiceMock.queueCertificateRefreshWithUser).toHaveBeenCalledWith('1', userId);
  });
});

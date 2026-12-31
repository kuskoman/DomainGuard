import { Test, TestingModule } from '@nestjs/testing';
import { LoggedGuard } from '@src/auth/guards/logged.guard';
import { SslCertificatesController } from './ssl-certificates.controller';
import { SslCertificatesService } from './ssl-certificates.service';

describe(SslCertificatesController.name, () => {
  let controller: SslCertificatesController;

  const testCertificate = { id: '1', hostname: 'example.com' };
  const sslCertificatesServiceMock = {
    findOne: jest.fn().mockResolvedValue(testCertificate),
    refreshCertificateById: jest.fn().mockResolvedValue(undefined),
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

  describe('findOne', () => {
    it('should return a certificate', async () => {
      await expect(controller.findOne('1')).resolves.toEqual(testCertificate);
      expect(sslCertificatesServiceMock.findOne).toHaveBeenCalledWith('1');
    });
  });

  describe('refresh', () => {
    it('should start the refresh', async () => {
      await expect(controller.refresh('1')).resolves.toEqual({ message: 'Certificate refresh started' });
      expect(sslCertificatesServiceMock.refreshCertificateById).toHaveBeenCalledWith('1');
    });

    it('should not throw when the background refresh fails', async () => {
      sslCertificatesServiceMock.refreshCertificateById.mockRejectedValueOnce(new Error('Refresh error'));
      await expect(controller.refresh('1')).resolves.toEqual({ message: 'Certificate refresh started' });
    });
  });
});

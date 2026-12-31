import { Module } from '@nestjs/common';
import { SslCertificatesService } from './ssl-certificates.service';
import { BullModule } from '@nestjs/bullmq';
import { SSL_CERTIFICATES_QUEUE } from '@src/lib/queue/queue.const';
import { SslCertificatesRepository } from './ssl-certificates.repository';
import { SslCertificatesController } from './ssl-certificates.controller';

@Module({
  providers: [SslCertificatesService, SslCertificatesRepository],
  exports: [SslCertificatesService, SslCertificatesRepository],
  imports: [BullModule.registerQueue({ name: SSL_CERTIFICATES_QUEUE })],
  controllers: [SslCertificatesController],
})
export class SslCertificatesModule {}

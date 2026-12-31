import { Module } from '@nestjs/common';
import { DomainsService } from './domains.service';
import { DomainsExpirationModule } from './domains-expiration/domains-expiration.module';
import { SslCertificatesModule } from './ssl-certificates/ssl-certificates.module';
import { DomainsOwnershipModule } from './domains-ownership/domains-ownership.module';
import { DomainsController } from './domains.controller';
import { EncryptionModule } from '@src/encryption/encryption.module';
import { DomainsRepository } from './domains.repository';
import { NotificationsModule } from '@src/notifications/notifications.module';
import { DomainsCronService } from './domains.cron.service';

@Module({
  providers: [DomainsService, DomainsRepository, DomainsCronService],
  imports: [
    DomainsExpirationModule,
    DomainsOwnershipModule,
    SslCertificatesModule,
    EncryptionModule,
    NotificationsModule,
  ],
  exports: [DomainsService],
  controllers: [DomainsController],
})
export class DomainsModule {}

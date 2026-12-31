import { Module } from '@nestjs/common';
import { DomainsExpirationService } from './domains-expiration.service';

import { RdapModule } from '@src/lib/rdap/rdap.module';

@Module({
  imports: [RdapModule],
  providers: [DomainsExpirationService],
  exports: [DomainsExpirationService],
})
export class DomainsExpirationModule {}

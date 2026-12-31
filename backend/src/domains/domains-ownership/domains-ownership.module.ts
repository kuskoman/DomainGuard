import { Module } from '@nestjs/common';
import { DomainsOwnershipService } from './domains-ownership.service';

@Module({
  providers: [DomainsOwnershipService],
  exports: [DomainsOwnershipService],
})
export class DomainsOwnershipModule {}

import { HttpModule } from '@nestjs/axios';
import { Module } from '@nestjs/common';
import { RdapService } from './rdap.service';

@Module({
  providers: [RdapService],
  imports: [HttpModule],
  exports: [RdapService],
})
export class RdapModule {}

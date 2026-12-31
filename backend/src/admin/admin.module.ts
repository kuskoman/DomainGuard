import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { DomainsModule } from '@src/domains/domains.module';
import { SSL_CERTIFICATES_QUEUE } from '@src/lib/queue/queue.const';
import { UsersModule } from '@src/users/users.module';
import { AdminController } from './admin.controller';
import { AdminRepository } from './admin.repository';
import { AdminService } from './admin.service';

@Module({
  providers: [AdminService, AdminRepository],
  imports: [UsersModule, DomainsModule, BullModule.registerQueue({ name: SSL_CERTIFICATES_QUEUE })],
  controllers: [AdminController],
})
export class AdminModule {}

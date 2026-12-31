import { Module } from '@nestjs/common';
import { UsersService } from './users.service';
import { EncryptionModule } from '@src/encryption/encryption.module';
import { EmailsModule } from '@src/emails/emails.module';
import { TokensModule } from '@src/tokens/tokens.module';
import { UsersController } from './users.controller';

@Module({
  providers: [UsersService],
  exports: [UsersService],
  imports: [EncryptionModule, TokensModule, EmailsModule],
  controllers: [UsersController],
})
export class UsersModule {}

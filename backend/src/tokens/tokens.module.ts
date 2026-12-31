import { Module } from '@nestjs/common';
import { RedisModule } from '@src/lib/redis/redis.module';
import { TokensService } from './tokens.service';

@Module({
  providers: [TokensService],
  imports: [RedisModule],
  exports: [TokensService],
})
export class TokensModule {}

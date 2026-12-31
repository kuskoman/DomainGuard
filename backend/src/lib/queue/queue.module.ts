import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { RedisConfig, redisConfig } from '@src/config/redis.config';

const KEPT_JOBS = 1000;

@Module({
  imports: [
    BullModule.forRootAsync({
      inject: [redisConfig.KEY],
      useFactory: ({ url }: NonNullable<RedisConfig>) => ({
        connection: { url },
        defaultJobOptions: {
          removeOnComplete: KEPT_JOBS,
          removeOnFail: KEPT_JOBS,
        },
      }),
    }),
  ],
})
export class QueueModule {}

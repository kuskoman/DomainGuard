import { Module } from '@nestjs/common';
import { AppConfigModule } from './config/config.module';
import { HealthModule } from './health/health.module';
import { PrometheusModule } from '@willsoto/nestjs-prometheus';
import { DomainsModule } from './domains/domains.module';
import { DbModule } from './lib/db/db.module';
import { UsersModule } from './users/users.module';
import { AuthModule } from './auth/auth.module';
import { EncryptionModule } from './encryption/encryption.module';
import { SessionsModule } from './sessions/sessions.module';
import { RedisModule } from './lib/redis/redis.module';
import { NotificationsModule } from './notifications/notifications.module';
import { ScheduleModule } from '@nestjs/schedule';
import { QueueModule } from './lib/queue/queue.module';
import { minutes, ThrottlerModule } from '@nestjs/throttler';
import { BaseConfig, baseConfig } from './config/base.config';
import { AdminModule } from './admin/admin.module';

@Module({
  imports: [
    AppConfigModule,
    HealthModule,
    PrometheusModule.register(),
    DomainsModule,
    DbModule,
    UsersModule,
    AuthModule,
    EncryptionModule,
    RedisModule,
    SessionsModule,
    NotificationsModule,
    ScheduleModule.forRoot(),
    // applied only to endpoints that verify passwords, see usages of ThrottlerGuard
    ThrottlerModule.forRootAsync({
      inject: [baseConfig.KEY],
      useFactory: ({ authRateLimit }: BaseConfig) => [{ ttl: minutes(1), limit: authRateLimit }],
    }),
    QueueModule,
    AdminModule,
  ],
})
export class AppModule {}

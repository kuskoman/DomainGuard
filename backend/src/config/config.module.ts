import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { baseConfig } from './base.config';
import { redisConfig } from './redis.config';
import { emailsConfig } from './emails.config';
import { domainsConfig } from './domains.config';

@Module({
  imports: [
    ConfigModule.forRoot({
      load: [baseConfig, redisConfig, domainsConfig, emailsConfig],
      isGlobal: true,
      ignoreEnvFile: false,
      cache: true,
    }),
  ],
})
export class AppConfigModule {}

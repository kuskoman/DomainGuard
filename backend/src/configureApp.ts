import { ValidationPipe } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { BaseConfig, baseConfig } from './config/base.config';

/** Configuration shared by the server and e2e tests. */
export const configureApp = (app: NestExpressApplication) => {
  const { trustProxy } = app.get<BaseConfig>(baseConfig.KEY);

  app.set('trust proxy', trustProxy);
  app.setGlobalPrefix('api');
  // properties that are not declared in DTOs are removed, so they never reach the database
  app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
};

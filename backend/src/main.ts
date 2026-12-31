import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import { configureApp } from './configureApp';
import { BaseConfig, baseConfig } from './config/base.config';
import 'source-map-support/register';
import { setupSwagger } from './swagger';
import { CorsOptions } from '@nestjs/common/interfaces/external/cors-options.interface';
import { NestTransportLogger, DefaultTransportConsole } from 'nest-logging-transport';

const bootstrap = async () => {
  const customLogger = new NestTransportLogger({
    transports: [new DefaultTransportConsole('DG')],
  });
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    logger: customLogger,
    bufferLogs: true,
  });

  const corsOptions: CorsOptions = {
    origin: '*',
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE',
    allowedHeaders: 'Content-Type,Authorization',
  };
  app.enableCors(corsOptions);

  configureApp(app);
  const { port, swaggerEnabled } = app.get<BaseConfig>(baseConfig.KEY);

  if (swaggerEnabled) {
    setupSwagger(app);
  }

  const logger = new Logger('Bootstrap');

  await app.listen(port, () => {
    logger.log(`Server listening on http://localhost:${port}`);
    swaggerEnabled && logger.log(`Swagger available on http://localhost:${port}/api`);
  });
};

bootstrap();

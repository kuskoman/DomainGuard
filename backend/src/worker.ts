import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import 'source-map-support/register';
import { NestTransportLogger, DefaultTransportConsole } from 'nest-logging-transport';
import { SslWorkerModule } from './ssl-worker/ssl-worker.module';

const bootstrap = async () => {
  const customLogger = new NestTransportLogger({
    transports: [new DefaultTransportConsole('DG-WORKER')],
  });
  const app = await NestFactory.createApplicationContext(SslWorkerModule, {
    logger: customLogger,
    bufferLogs: true,
  });
  // lets running jobs finish before the process exits
  app.enableShutdownHooks();

  new Logger('Bootstrap').log('SSL worker is waiting for jobs');
};

bootstrap();

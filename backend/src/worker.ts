import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import 'source-map-support/register';
import { NestTransportLogger, DefaultTransportConsole } from 'nest-logging-transport';
import { WorkerModule } from './worker.module';

const bootstrap = async () => {
  const customLogger = new NestTransportLogger({
    transports: [new DefaultTransportConsole('DG-WORKER')],
  });
  const app = await NestFactory.createApplicationContext(WorkerModule, {
    logger: customLogger,
  });
  // lets running jobs finish before the process exits
  app.enableShutdownHooks();

  new Logger('Bootstrap').log('Worker is waiting for jobs');
};

bootstrap();

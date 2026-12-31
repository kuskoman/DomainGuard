import { INestApplication, INestApplicationContext } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from '@src/app.module';
import { DomainsExpirationService } from '@src/domains/domains-expiration/domains-expiration.service';
import { configureApp } from '@src/configureApp';
import { CrtshService } from '@src/lib/crtsh/crtsh.service';
import { SslCheckerService } from '@src/ssl-worker/ssl-checker.service';
import { SslWorkerModule } from '@src/ssl-worker/ssl-worker.module';
import { crtshServiceMock, domainsExpirationServiceMock, sslCheckerServiceMock } from './externalServices.mock';

/** Creates the real API (configured as in main.ts), replacing only calls to whois. */
export const createTestApp = async (): Promise<INestApplication> => {
  const module: TestingModule = await Test.createTestingModule({
    imports: [AppModule],
  })
    .overrideProvider(DomainsExpirationService)
    .useValue(domainsExpirationServiceMock)
    .compile();

  const app = module.createNestApplication<NestExpressApplication>();
  app.enableCors();
  configureApp(app);

  return app;
};

/** Creates the real SSL worker (as in worker.ts), replacing only calls to crt.sh and monitored hosts. */
export const createTestWorker = async (): Promise<INestApplicationContext> => {
  const module: TestingModule = await Test.createTestingModule({
    imports: [SslWorkerModule],
  })
    .overrideProvider(CrtshService)
    .useValue(crtshServiceMock)
    .overrideProvider(SslCheckerService)
    .useValue(sslCheckerServiceMock)
    .compile();

  return await module.init();
};

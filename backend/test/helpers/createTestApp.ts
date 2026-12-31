import { INestApplication, INestApplicationContext } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from '@src/app.module';
import { DomainsExpirationService } from '@src/domains/domains-expiration/domains-expiration.service';
import { configureApp } from '@src/configureApp';
import { CrtshService } from '@src/lib/crtsh/crtsh.service';
import { SslCheckerService } from '@src/ssl-worker/ssl-checker.service';
import { MailerService } from '@src/emails/mailer.service';
import { DomainsOwnershipService } from '@src/domains/domains-ownership/domains-ownership.service';
import { WorkerModule } from '@src/worker.module';
import {
  domainsOwnershipServiceMock,
  mailerServiceMock,
  crtshServiceMock,
  domainsExpirationServiceMock,
  sslCheckerServiceMock,
} from './externalServices.mock';

/** Creates the real API (configured as in main.ts), replacing only calls to registries and DNS. */
export const createTestApp = async (): Promise<INestApplication> => {
  const module: TestingModule = await Test.createTestingModule({
    imports: [AppModule],
  })
    .overrideProvider(DomainsExpirationService)
    .useValue(domainsExpirationServiceMock)
    .overrideProvider(DomainsOwnershipService)
    .useValue(domainsOwnershipServiceMock)
    .compile();

  const app = module.createNestApplication<NestExpressApplication>();
  app.enableCors();
  configureApp(app);

  return app;
};

/** Creates the real worker (as in worker.ts), replacing only calls to crt.sh, monitored hosts and SMTP. */
export const createTestWorker = async (): Promise<INestApplicationContext> => {
  const module: TestingModule = await Test.createTestingModule({
    imports: [WorkerModule],
  })
    .overrideProvider(CrtshService)
    .useValue(crtshServiceMock)
    .overrideProvider(SslCheckerService)
    .useValue(sslCheckerServiceMock)
    .overrideProvider(MailerService)
    .useValue(mailerServiceMock)
    .compile();

  return await module.init();
};

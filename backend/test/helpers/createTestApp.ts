import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '@src/app.module';
import { DomainsExpirationService } from '@src/domains/domains-expiration/domains-expiration.service';
import { SslCertificatesService } from '@src/domains/ssl-certificates/ssl-certificates.service';
import { CrtshService } from '@src/lib/crtsh/crtsh.service';
import { checkSslExpirationMock, crtshServiceMock, domainsExpirationServiceMock } from './externalServices.mock';

/** Creates the real application (configured as in main.ts), replacing only calls to whois, crt.sh and remote hosts. */
export const createTestApp = async (): Promise<INestApplication> => {
  const module: TestingModule = await Test.createTestingModule({
    imports: [AppModule],
  })
    .overrideProvider(DomainsExpirationService)
    .useValue(domainsExpirationServiceMock)
    .overrideProvider(CrtshService)
    .useValue(crtshServiceMock)
    .compile();

  module.get(SslCertificatesService, { strict: false }).checkSslExpiration = checkSslExpirationMock;

  const app = module.createNestApplication();
  app.enableCors();
  app.setGlobalPrefix('api');
  app.useGlobalPipes(new ValidationPipe());

  return app;
};

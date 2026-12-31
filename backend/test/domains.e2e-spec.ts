import { INestApplication } from '@nestjs/common';
import { SchedulerRegistry } from '@nestjs/schedule';
import request from 'supertest';
import { createTestApp } from './helpers/createTestApp';
import { UNKNOWN_DOMAIN_PREFIX } from './helpers/externalServices.mock';
import {
  createDomain,
  registerUser,
  TestUser,
  uniqueDomain,
  waitFor,
  waitForRefreshedDomain,
} from './helpers/testUtils';

describe('Domains (e2e)', () => {
  let app: INestApplication;
  let user: TestUser;

  beforeAll(async () => {
    app = await createTestApp();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    user = await registerUser(app);
  });

  describe('/api/domains (POST)', () => {
    it('should create a domain and refresh it in the background', async () => {
      const name = uniqueDomain();
      const created = await createDomain(app, user, name);
      expect(created).toMatchObject({ name, userId: user.id, expirationDate: null });

      const domain = await waitForRefreshedDomain(app, user, created.id);
      expect(new Date(domain.expirationDate).getTime()).toBeGreaterThan(Date.now());

      const hostnames = domain.sslCertificates.map(({ hostname }: { hostname: string }) => hostname);
      expect(hostnames).toEqual(expect.arrayContaining([name, `www.${name}`]));
    });

    it('should reject a domain that is already guarded', async () => {
      const { name } = await createDomain(app, user);
      await request(app.getHttpServer()).post('/api/domains').set(user.auth).send({ name }).expect(422);
    });

    // BUG: CreateDomainDto has no validators, so anything is accepted
    it.failing('should reject an invalid domain name', async () => {
      const { status } = await request(app.getHttpServer())
        .post('/api/domains')
        .set(user.auth)
        .send({ name: `not a domain ${uniqueDomain()}` });
      expect(status).toEqual(400);
    });

    // BUG: undefined name matches any domain in Prisma, so the response is "already exists" (or 500 on empty database)
    it.failing('should reject a missing domain name', async () => {
      const { status } = await request(app.getHttpServer()).post('/api/domains').set(user.auth).send({});
      expect(status).toEqual(400);
    });
  });

  describe('/api/domains (GET)', () => {
    it('should return only domains of the current user', async () => {
      const otherUser = await registerUser(app);
      const domain = await createDomain(app, user);
      await createDomain(app, otherUser);

      const { body } = await request(app.getHttpServer()).get('/api/domains').set(user.auth).expect(200);
      expect(body.map(({ id }: { id: string }) => id)).toEqual([domain.id]);
    });
  });

  describe('/api/domains/:id (GET)', () => {
    it('should not return a domain of another user', async () => {
      const otherUser = await registerUser(app);
      const { id } = await createDomain(app, otherUser);
      await request(app.getHttpServer()).get(`/api/domains/${id}`).set(user.auth).expect(404);
    });

    // BUG: DomainsRepository.updateExpirationMetadata ignores renewalDate
    it.failing('should return the renewal date', async () => {
      const { id } = await createDomain(app, user);
      const domain = await waitForRefreshedDomain(app, user, id);
      expect(domain.renewalDate).not.toBeNull();
    });
  });

  describe('/api/domains/:id/refresh (POST)', () => {
    it('should refresh the expiration date', async () => {
      const { id } = await createDomain(app, user);
      const { lastCheckedAt } = await waitForRefreshedDomain(app, user, id);

      const { body } = await request(app.getHttpServer()).post(`/api/domains/${id}/refresh`).set(user.auth).expect(201);
      expect(new Date(body.lastCheckedAt).getTime()).toBeGreaterThan(new Date(lastCheckedAt).getTime());
    });

    it('should respond with 422 when whois data is not available', async () => {
      const { id } = await createDomain(app, user, uniqueDomain(UNKNOWN_DOMAIN_PREFIX));
      await request(app.getHttpServer()).post(`/api/domains/${id}/refresh`).set(user.auth).expect(422);
    });

    it('should not refresh a domain of another user', async () => {
      const otherUser = await registerUser(app);
      const { id } = await createDomain(app, otherUser);
      await request(app.getHttpServer()).post(`/api/domains/${id}/refresh`).set(user.auth).expect(404);
    });

    // BUG: SslCertificatesRepository.findNewHostnames uses "notIn" instead of "in", so every hostname is always new.
    // Additionally creating a domain starts two concurrent certificate refreshes, which can race with each other.
    it.failing('should not duplicate certificates', async () => {
      const { id } = await createDomain(app, user);
      await waitForRefreshedDomain(app, user, id);
      await request(app.getHttpServer()).post(`/api/domains/${id}/refresh`).set(user.auth).expect(201);
      await new Promise((resolve) => setTimeout(resolve, 1000));

      const { body } = await request(app.getHttpServer()).get(`/api/domains/${id}`).set(user.auth);
      const hostnames = body.sslCertificates.map(({ hostname }: { hostname: string }) => hostname);
      expect(hostnames).toHaveLength(new Set(hostnames).size);
    });

    // BUG: lastNotifiedAt of a domain is never saved, so every refresh sends the same notification again
    it.failing('should not repeat the expiration notification', async () => {
      const { id } = await createDomain(app, user);
      const getDomainNotifications = async () => {
        const { body } = await request(app.getHttpServer()).get('/api/notifications').set(user.auth);
        return body.filter(({ topic }: { topic: string }) => topic === 'DOMAIN_EXPIRATION');
      };
      await waitFor(getDomainNotifications, (notifications) => notifications.length > 0);

      await request(app.getHttpServer()).post(`/api/domains/${id}/refresh`).set(user.auth).expect(201);
      expect(await getDomainNotifications()).toHaveLength(1);
    });
  });

  describe('/api/domains/:id (DELETE)', () => {
    // BUG: the endpoint does not exist, although frontend uses it and DomainsService.removeWithUser is implemented
    it.failing('should delete a domain', async () => {
      const { id } = await createDomain(app, user);
      await waitForRefreshedDomain(app, user, id);

      const { status } = await request(app.getHttpServer()).delete(`/api/domains/${id}`).set(user.auth);
      expect(status).toEqual(200);
    });
  });

  describe('cron jobs', () => {
    // BUG: ScheduleModule.forRoot() is not imported in AppModule, so @Cron decorators do nothing
    it.failing('should schedule domains and certificates updates', () => {
      const schedulerRegistry = app.get(SchedulerRegistry, { strict: false });
      expect(schedulerRegistry.getCronJobs().size).toEqual(2);
    });
  });
});

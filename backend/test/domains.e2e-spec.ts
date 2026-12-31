import { INestApplication, INestApplicationContext } from '@nestjs/common';
import { SchedulerRegistry } from '@nestjs/schedule';
import request from 'supertest';
import { createTestApp, createTestWorker } from './helpers/createTestApp';
import { UNKNOWN_DOMAIN_PREFIX, CRTSH_UNAVAILABLE_PREFIX } from './helpers/externalServices.mock';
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
  let worker: INestApplicationContext;
  let user: TestUser;

  beforeAll(async () => {
    app = await createTestApp();
    await app.init();
    worker = await createTestWorker();
  });

  afterAll(async () => {
    await worker.close();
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

    it('should reject a domain that the user already added', async () => {
      const { name } = await createDomain(app, user);
      await request(app.getHttpServer())
        .post('/api/domains')
        .set(user.auth)
        .send({ name: name.toUpperCase() })
        .expect(422);
    });

    it('should allow many users to add the same domain', async () => {
      const { id, name } = await createDomain(app, user);
      const domain = await createDomain(app, await registerUser(app), name);
      expect(domain.id).not.toEqual(id);
    });

    it('should reject an invalid domain name', async () => {
      const { status } = await request(app.getHttpServer())
        .post('/api/domains')
        .set(user.auth)
        .send({ name: `not a domain ${uniqueDomain()}` });
      expect(status).toEqual(400);
    });

    it('should reject a missing domain name', async () => {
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

  it('should return certificates on the list of domains', async () => {
    const { id, name } = await createDomain(app, user);
    await waitForRefreshedDomain(app, user, id);
    const { body } = await request(app.getHttpServer()).get('/api/domains').set(user.auth).expect(200);
    expect(body[0].sslCertificates).toContainEqual({
      hostname: name,
      expirationDate: expect.any(String),
      lastCheckedAt: expect.any(String),
    });
  });

  describe('/api/domains/:id (GET)', () => {
    it('should not return a domain of another user', async () => {
      const otherUser = await registerUser(app);
      const { id } = await createDomain(app, otherUser);
      await request(app.getHttpServer()).get(`/api/domains/${id}`).set(user.auth).expect(404);
    });

    it('should return the renewal date', async () => {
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

    it('should not duplicate certificates', async () => {
      const { id } = await createDomain(app, user);
      await waitForRefreshedDomain(app, user, id);
      await request(app.getHttpServer()).post(`/api/domains/${id}/refresh`).set(user.auth).expect(201);
      await new Promise((resolve) => setTimeout(resolve, 1000));

      const { body } = await request(app.getHttpServer()).get(`/api/domains/${id}`).set(user.auth);
      const hostnames = body.sslCertificates.map(({ hostname }: { hostname: string }) => hostname);
      expect(hostnames).toHaveLength(new Set(hostnames).size);
    });

    it('should not repeat the expiration notification', async () => {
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

  describe('/api/domains/:id/certificates (POST)', () => {
    const addHostname = (id: string, hostname: string, { auth } = user) =>
      request(app.getHttpServer()).post(`/api/domains/${id}/certificates`).set(auth).send({ hostname });

    it('should add and check a subdomain', async () => {
      const { id, name } = await createDomain(app, user, uniqueDomain(CRTSH_UNAVAILABLE_PREFIX));
      const { body } = await addHostname(id, `API.${name}`).expect(201);
      expect(body).toMatchObject({ hostname: `api.${name}`, isManual: true });
      const { body: repeated } = await addHostname(id, `api.${name}`).expect(201);
      expect(repeated.id).toEqual(body.id);

      await waitFor(
        async () => (await request(app.getHttpServer()).get(`/api/certificates/${body.id}`).set(user.auth)).body,
        ({ expirationDate }) => !!expirationDate,
      );
    });

    it('should reject hostnames outside of the domain, and domains of other users', async () => {
      const { id, name } = await createDomain(app, user);
      await addHostname(id, 'api.example.org').expect(422);
      await addHostname(id, 'invalid hostname').expect(400);
      await addHostname(id, `api.${name}`, await registerUser(app)).expect(404);
    });
  });

  describe('SSL worker', () => {
    it('should save why a host could not be checked', async () => {
      const { id, name } = await createDomain(app, user);
      const { sslCertificates } = await waitForRefreshedDomain(app, user, id);

      const findCertificate = (hostname: string) =>
        sslCertificates.find((certificate: { hostname: string }) => certificate.hostname === hostname);
      expect(findCertificate(`unreachable.${name}`)).toMatchObject({
        expirationDate: null,
        lastError: 'Connection timed out',
      });
      expect(findCertificate(name)).toMatchObject({ expirationDate: expect.any(String), lastError: null });
    });

    it('should check certificate of the domain even if crt.sh is not available', async () => {
      const { id, name } = await createDomain(app, user, uniqueDomain(CRTSH_UNAVAILABLE_PREFIX));
      const { sslCertificates } = await waitForRefreshedDomain(app, user, id);
      expect(sslCertificates).toMatchObject([{ hostname: name, expirationDate: expect.any(String) }]);
    });

    it('should notify the user about expiring certificates using the queue', async () => {
      const { name } = await createDomain(app, user);
      const getNotifications = async () =>
        (await request(app.getHttpServer()).get('/api/notifications').set(user.auth)).body.filter(
          ({ topic }: { topic: string }) => topic === 'SSL_EXPIRATION',
        );

      const notifications = await waitFor(getNotifications, ({ length }) => length === 2);
      expect(notifications.map(({ message }: { message: string }) => message)).toEqual(
        expect.arrayContaining([expect.stringContaining(`Certificate for www.${name} is expiring on`)]),
      );
    });
  });

  describe('/api/domains/:id (DELETE)', () => {
    it('should delete a domain', async () => {
      const { id } = await createDomain(app, user);
      await waitForRefreshedDomain(app, user, id);

      await request(app.getHttpServer()).delete(`/api/domains/${id}`).set(user.auth).expect(200);
      await request(app.getHttpServer()).get(`/api/domains/${id}`).set(user.auth).expect(404);
    });

    it('should not delete a domain of another user', async () => {
      const otherUser = await registerUser(app);
      const { id } = await createDomain(app, otherUser);
      await request(app.getHttpServer()).delete(`/api/domains/${id}`).set(user.auth).expect(404);
    });
  });

  describe('cron jobs', () => {
    it('should schedule domains update in the API and certificates update in the worker', () => {
      expect(app.get(SchedulerRegistry, { strict: false }).getCronJobs().size).toEqual(1);
      expect(worker.get(SchedulerRegistry, { strict: false }).getCronJobs().size).toEqual(1);
    });
  });
});

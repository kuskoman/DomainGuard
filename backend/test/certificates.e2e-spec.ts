import { INestApplication, INestApplicationContext } from '@nestjs/common';
import { randomUUID } from 'crypto';
import request from 'supertest';
import { createTestApp, createTestWorker } from './helpers/createTestApp';
import { createDomain, registerUser, TestUser, waitFor, waitForRefreshedDomain } from './helpers/testUtils';

describe('Certificates (e2e)', () => {
  let app: INestApplication;
  let worker: INestApplicationContext;
  let user: TestUser;
  let certificate: { id: string; hostname: string; lastCheckedAt: string };

  const getCertificate = async () =>
    (await request(app.getHttpServer()).get(`/api/certificates/${certificate.id}`).set(user.auth).expect(200)).body;

  beforeAll(async () => {
    app = await createTestApp();
    await app.init();
    worker = await createTestWorker();

    user = await registerUser(app);
    const { id } = await createDomain(app, user);
    const { sslCertificates } = await waitForRefreshedDomain(app, user, id);
    certificate = sslCertificates.find(({ lastError }: { lastError: string | null }) => !lastError);
  });

  afterAll(async () => {
    await worker.close();
    await app.close();
  });

  it('should return a certificate', async () => {
    const result = await getCertificate();
    expect(result).toMatchObject({ id: certificate.id, hostname: certificate.hostname });
    expect(new Date(result.expirationDate).getTime()).toBeGreaterThan(Date.now());
  });

  it('should refresh a certificate in the background', async () => {
    const { lastCheckedAt } = await getCertificate();

    await request(app.getHttpServer()).post(`/api/certificates/${certificate.id}/refresh`).set(user.auth).expect(201);

    await waitFor(getCertificate, (refreshed) => new Date(refreshed.lastCheckedAt) > new Date(lastCheckedAt));
  });

  it('should not return a certificate of another user', async () => {
    const otherUser = await registerUser(app);
    const { status } = await request(app.getHttpServer())
      .get(`/api/certificates/${certificate.id}`)
      .set(otherUser.auth);
    expect(status).toEqual(404);
  });

  it('should not refresh a certificate of another user', async () => {
    const otherUser = await registerUser(app);
    const { status } = await request(app.getHttpServer())
      .post(`/api/certificates/${certificate.id}/refresh`)
      .set(otherUser.auth);
    expect(status).toEqual(404);
  });

  it('should respond with 404 when the certificate does not exist', async () => {
    const { status } = await request(app.getHttpServer()).get(`/api/certificates/${randomUUID()}`).set(user.auth);
    expect(status).toEqual(404);
  });
});

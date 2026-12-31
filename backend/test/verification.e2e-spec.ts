import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp } from './helpers/createTestApp';
import { domainsOwnershipServiceMock } from './helpers/externalServices.mock';
import { createDomain, registerUser, TestUser, waitFor } from './helpers/testUtils';

describe('Verification of domains (e2e)', () => {
  let app: INestApplication;
  let user: TestUser;
  const { DOMAIN_VERIFICATION_REQUIRED } = process.env;

  const post = (path: string, { auth } = user) => request(app.getHttpServer()).post(`/api/domains/${path}`).set(auth);
  const getDomain = async (id: string) =>
    (await request(app.getHttpServer()).get(`/api/domains/${id}`).set(user.auth)).body;

  beforeAll(async () => {
    process.env.DOMAIN_VERIFICATION_REQUIRED = 'true';
    app = await createTestApp();
    await app.init();
  });

  afterAll(async () => {
    process.env.DOMAIN_VERIFICATION_REQUIRED = DOMAIN_VERIFICATION_REQUIRED;
    await app.close();
  });

  beforeEach(async () => {
    user = await registerUser(app);
  });

  it('should check the domain only after it is verified', async () => {
    const { id, name, verificationToken, isVerificationPending } = await createDomain(app, user);
    expect(isVerificationPending).toBe(true);
    await post(`${id}/refresh`).expect(422);
    await post(`${id}/verify`).expect(422);
    expect(await getDomain(id)).toMatchObject({ lastCheckedAt: null, isVerificationPending: true });

    domainsOwnershipServiceMock.records.set(name, verificationToken);
    const { body } = await post(`${id}/verify`).expect(201);
    expect(body).toMatchObject({ isVerificationPending: false, verifiedAt: expect.any(String) });
    await waitFor(
      () => getDomain(id),
      ({ expirationDate }) => !!expirationDate,
    );
  });

  it('should require a separate record from every user', async () => {
    const { name, verificationToken } = await createDomain(app, user);
    domainsOwnershipServiceMock.records.set(name, verificationToken);

    const otherUser = await registerUser(app);
    const domain = await createDomain(app, otherUser, name);
    await post(`${domain.id}/verify`, otherUser).expect(422);
    await post(`${domain.id}/verify`).expect(404);
  });
});

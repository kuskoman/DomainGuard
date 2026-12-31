import { INestApplication } from '@nestjs/common';
import { randomUUID } from 'crypto';
import request from 'supertest';

export const TEST_PASSWORD = 'testPassword';

export const uniqueEmail = () => `${randomUUID()}@example.com`;
export const uniqueDomain = (prefix = '') => `${prefix}${randomUUID()}.com`;

export interface TestUser {
  id: string;
  email: string;
  accessToken: string;
  auth: { Authorization: string };
}

export const registerUser = async (app: INestApplication): Promise<TestUser> => {
  const email = uniqueEmail();
  const { body } = await request(app.getHttpServer())
    .post('/api/users/register')
    .send({ email, password: TEST_PASSWORD })
    .expect(201);

  return {
    id: body.user.id,
    email,
    accessToken: body.accessToken,
    auth: { Authorization: `Bearer ${body.accessToken}` },
  };
};

export const createDomain = async (app: INestApplication, user: TestUser, name = uniqueDomain()) => {
  const { body } = await request(app.getHttpServer()).post('/api/domains').set(user.auth).send({ name }).expect(201);
  return body;
};

const WAIT_TIMEOUT = 5000;
const WAIT_INTERVAL = 50;

/** Domains are refreshed in the background, so results have to be polled. */
export const waitFor = async <T>(getValue: () => Promise<T>, isReady: (value: T) => boolean): Promise<T> => {
  const deadline = Date.now() + WAIT_TIMEOUT;
  let value = await getValue();

  while (!isReady(value)) {
    if (Date.now() > deadline) {
      throw new Error(`Condition was not met in ${WAIT_TIMEOUT}ms, last value: ${JSON.stringify(value)}`);
    }
    await new Promise((resolve) => setTimeout(resolve, WAIT_INTERVAL));
    value = await getValue();
  }

  return value;
};

/** Waits until the domain is refreshed by the API, and all its certificates by the worker. */
export const waitForRefreshedDomain = async (app: INestApplication, user: TestUser, id: string) => {
  const getDomain = async () => (await request(app.getHttpServer()).get(`/api/domains/${id}`).set(user.auth)).body;
  return waitFor(
    getDomain,
    ({ lastCheckedAt, sslCertificates }) =>
      !!lastCheckedAt && sslCertificates.length > 0 && sslCertificates.every((cert: any) => cert.lastCheckedAt),
  );
};

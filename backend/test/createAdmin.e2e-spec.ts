import { INestApplication } from '@nestjs/common';
import { spawnSync } from 'child_process';
import request from 'supertest';
import { createTestApp } from './helpers/createTestApp';
import { TEST_PASSWORD, uniqueEmail } from './helpers/testUtils';

describe('yarn admin:create (e2e)', () => {
  let app: INestApplication;

  const createAdmin = (email: string, password: string) =>
    spawnSync(
      process.execPath,
      ['-r', 'ts-node/register/transpile-only', '-r', 'tsconfig-paths/register', 'src/createAdmin.ts', email],
      { input: `${password}\n`, encoding: 'utf8' },
    );

  beforeAll(async () => {
    app = await createTestApp();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('should create an admin that can log in', async () => {
    const email = uniqueEmail();
    expect(createAdmin(email, TEST_PASSWORD)).toMatchObject({ status: 0 });

    const { body } = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email, password: TEST_PASSWORD });
    const auth = { Authorization: `Bearer ${body.accessToken}` };
    await request(app.getHttpServer()).get('/api/admin/stats').set(auth).expect(200);

    const { status, stderr } = createAdmin(email, TEST_PASSWORD);
    expect(status).toEqual(1);
    expect(stderr).toContain('already has an account');
  });

  it.each([
    ['invalid', TEST_PASSWORD, 'email must be an email'],
    [uniqueEmail(), 'short', 'password must be longer'],
    [uniqueEmail(), '', 'password must be longer'],
  ])('should reject email "%s" with password "%s"', (email, password, message) => {
    const { status, stderr } = createAdmin(email, password);
    expect(status).toEqual(1);
    expect(stderr).toContain(message);
  });
});

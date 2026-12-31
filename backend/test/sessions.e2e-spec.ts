import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp } from './helpers/createTestApp';
import { registerUser, TEST_PASSWORD, TestUser } from './helpers/testUtils';

describe('Sessions (e2e)', () => {
  let app: INestApplication;
  let user: TestUser;

  const login = async () => {
    const { body } = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: user.email, password: TEST_PASSWORD })
      .expect(201);
    return { Authorization: `Bearer ${body.accessToken}` };
  };

  const getSessions = async () =>
    (await request(app.getHttpServer()).get('/api/sessions/all').set(user.auth).expect(200)).body;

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

  it('should list all sessions of the user without secrets', async () => {
    await login();

    const sessions = await getSessions();
    expect(sessions).toHaveLength(2);
    expect(Object.keys(sessions[0]).sort()).toEqual(['createdAt', 'sessionId']);
  });

  it('should delete only the current session', async () => {
    const secondSession = await login();

    await request(app.getHttpServer()).delete('/api/sessions/current').set(secondSession).expect(200);

    await request(app.getHttpServer()).get('/api/users/me').set(secondSession).expect(401);
    await request(app.getHttpServer()).get('/api/users/me').set(user.auth).expect(200);
  });

  it('should delete a session by id', async () => {
    const secondSession = await login();
    const [, { sessionId }] = await getSessions();

    await request(app.getHttpServer()).delete(`/api/sessions/${sessionId}`).set(user.auth).expect(200);

    await request(app.getHttpServer()).get('/api/users/me').set(secondSession).expect(401);
  });

  it('should delete all sessions', async () => {
    const secondSession = await login();

    await request(app.getHttpServer()).delete('/api/sessions/all').set(user.auth).expect(200);

    await request(app.getHttpServer()).get('/api/users/me').set(user.auth).expect(401);
    await request(app.getHttpServer()).get('/api/users/me').set(secondSession).expect(401);
  });

  it('should not delete a session of another user', async () => {
    const otherUser = await registerUser(app);
    const [{ sessionId }] = await getSessions();

    await request(app.getHttpServer()).delete(`/api/sessions/${sessionId}`).set(otherUser.auth).expect(404);
    await request(app.getHttpServer()).get('/api/users/me').set(user.auth).expect(200);
  });
});

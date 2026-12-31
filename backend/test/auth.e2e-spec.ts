import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp } from './helpers/createTestApp';
import { registerUser, TEST_PASSWORD, uniqueEmail } from './helpers/testUtils';

describe('Auth (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createTestApp();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  describe('/api/users/register (POST)', () => {
    it('should register a user and return a working access token', async () => {
      const email = uniqueEmail();
      const { body } = await request(app.getHttpServer())
        .post('/api/users/register')
        .send({ email, password: TEST_PASSWORD })
        .expect(201);

      const { body: me } = await request(app.getHttpServer())
        .get('/api/users/me')
        .set('Authorization', `Bearer ${body.accessToken}`)
        .expect(200);

      expect(me).toEqual({ id: body.user.id, email, firstName: null, lastName: null });
    });

    it('should reject an email that is already taken', async () => {
      const { email } = await registerUser(app);
      await request(app.getHttpServer())
        .post('/api/users/register')
        .send({ email, password: TEST_PASSWORD })
        .expect(400);
    });

    it.each([
      ['invalid email', { email: 'not-an-email', password: TEST_PASSWORD }],
      ['empty password', { email: 'test@example.com', password: '' }],
      ['empty body', {}],
    ])('should reject %s', async (_name, payload) => {
      await request(app.getHttpServer()).post('/api/users/register').send(payload).expect(400);
    });

    // BUG: UsersController.register returns the raw database user instead of UserResponseDto
    it.failing('should not expose the password digest', async () => {
      const { body } = await request(app.getHttpServer())
        .post('/api/users/register')
        .send({ email: uniqueEmail(), password: TEST_PASSWORD });

      expect(body.user).not.toHaveProperty('passwordDigest');
    });
  });

  describe('/api/auth/login (POST)', () => {
    it('should log in with valid credentials', async () => {
      const { email, id } = await registerUser(app);
      const { body } = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ email, password: TEST_PASSWORD })
        .expect(201);

      const { body: me } = await request(app.getHttpServer())
        .get('/api/users/me')
        .set('Authorization', `Bearer ${body.accessToken}`)
        .expect(200);
      expect(me.id).toEqual(id);
    });

    it('should reject an invalid password', async () => {
      const { email } = await registerUser(app);
      await request(app.getHttpServer()).post('/api/auth/login').send({ email, password: 'wrong' }).expect(401);
    });

    it('should reject missing credentials', async () => {
      await request(app.getHttpServer()).post('/api/auth/login').send({}).expect(400);
    });

    // BUG: responds with 404, which reveals whether an account exists
    it.failing('should respond with 401 when the user does not exist', async () => {
      const { status } = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ email: uniqueEmail(), password: TEST_PASSWORD });

      expect(status).toEqual(401);
    });
  });

  describe('protected endpoints', () => {
    it.each(['/api/users/me', '/api/domains', '/api/notifications', '/api/sessions/all', '/api/certificates/1'])(
      'should reject unauthenticated requests to %s',
      async (path) => {
        await request(app.getHttpServer()).get(path).expect(401);
        await request(app.getHttpServer()).get(path).set('Authorization', 'Bearer invalid').expect(401);
      },
    );

    it('should reject a token with a tampered secret', async () => {
      const { accessToken } = await registerUser(app);
      const [userId, sessionId] = Buffer.from(accessToken, 'base64').toString().split(':');
      const tampered = Buffer.from(`${userId}:${sessionId}:tampered`).toString('base64');

      await request(app.getHttpServer()).get('/api/users/me').set('Authorization', `Bearer ${tampered}`).expect(401);
    });
  });
});

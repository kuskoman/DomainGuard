import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp } from './helpers/createTestApp';
import { createDomain, registerUser, TEST_PASSWORD, TestUser } from './helpers/testUtils';

describe('Account (e2e)', () => {
  let app: INestApplication;
  let user: TestUser;

  const login = (password: string) =>
    request(app.getHttpServer()).post('/api/auth/login').send({ email: user.email, password });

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

  describe('/api/users/me (PATCH)', () => {
    it('should update names, but not the role', async () => {
      const { body } = await request(app.getHttpServer())
        .patch('/api/users/me')
        .set(user.auth)
        .send({ firstName: 'Jan', lastName: 'Kowalski', role: 'ADMIN' })
        .expect(200);
      expect(body).toEqual({
        id: user.id,
        email: user.email,
        firstName: 'Jan',
        lastName: 'Kowalski',
        role: 'USER',
        isEmailVerified: false,
        emailNotifications: true,
      });
    });

    it('should reject too long names', async () => {
      await request(app.getHttpServer())
        .patch('/api/users/me')
        .set(user.auth)
        .send({ firstName: 'a'.repeat(101) })
        .expect(400);
    });
  });

  describe('/api/users/me/password (PATCH)', () => {
    const changePassword = (currentPassword: string, newPassword: string) =>
      request(app.getHttpServer())
        .patch('/api/users/me/password')
        .set(user.auth)
        .send({ currentPassword, newPassword });

    it('should change the password and log out other sessions', async () => {
      const { body: otherSession } = await login(TEST_PASSWORD).expect(201);

      await changePassword(TEST_PASSWORD, 'newPassword').expect(200);

      await request(app.getHttpServer()).get('/api/users/me').set(user.auth).expect(200);
      await request(app.getHttpServer())
        .get('/api/users/me')
        .set('Authorization', `Bearer ${otherSession.accessToken}`)
        .expect(401);
      await login(TEST_PASSWORD).expect(401);
      await login('newPassword').expect(201);
    });

    it('should reject an invalid current password', async () => {
      await changePassword('wrong', 'newPassword').expect(422);
      await login(TEST_PASSWORD).expect(201);
    });

    it('should reject too short password', async () => {
      await changePassword(TEST_PASSWORD, 'short').expect(400);
    });
  });

  describe('/api/users/me (DELETE)', () => {
    it('should delete the account with all its data', async () => {
      const { name } = await createDomain(app, user);

      await request(app.getHttpServer())
        .delete('/api/users/me')
        .set(user.auth)
        .send({ password: TEST_PASSWORD })
        .expect(200);

      await request(app.getHttpServer()).get('/api/users/me').set(user.auth).expect(401);
      // the domain can be guarded by someone else now
      await createDomain(app, await registerUser(app), name);
    });

    it('should reject an invalid password', async () => {
      await request(app.getHttpServer()).delete('/api/users/me').set(user.auth).send({ password: 'wrong' }).expect(422);
      await request(app.getHttpServer()).get('/api/users/me').set(user.auth).expect(200);
    });
  });
});

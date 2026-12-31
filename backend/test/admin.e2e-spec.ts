import { randomUUID } from 'crypto';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { DbService } from '@src/lib/db/db.service';
import { createTestApp } from './helpers/createTestApp';
import { createDomain, registerUser, TestUser } from './helpers/testUtils';

describe('Admin (e2e)', () => {
  let app: INestApplication;
  let admin: TestUser;
  let user: TestUser;

  const get = (path: string, { auth } = admin) => request(app.getHttpServer()).get(`/api/admin/${path}`).set(auth);

  beforeAll(async () => {
    app = await createTestApp();
    await app.init();

    admin = await registerUser(app);
    await app.get(DbService).user.update({ where: { id: admin.id }, data: { role: 'ADMIN' } });
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    user = await registerUser(app);
  });

  describe('access', () => {
    it.each(['stats', 'users', 'domains', 'queue'])('should allow only admins to get %s', async (path) => {
      await request(app.getHttpServer()).get(`/api/admin/${path}`).expect(401);
      await get(path, user).expect(403);
      await get(path).expect(200);
    });

    it('should reject modifications made by regular users', async () => {
      const server = app.getHttpServer();
      await request(server)
        .patch(`/api/admin/users/${user.id}/role`)
        .set(user.auth)
        .send({ role: 'ADMIN' })
        .expect(403);
      await request(server).delete(`/api/admin/users/${admin.id}`).set(user.auth).expect(403);
      await request(server).post('/api/admin/queue/retry').set(user.auth).expect(403);
    });
  });

  describe('users', () => {
    it('should search users by email without exposing password digests', async () => {
      await createDomain(app, user);
      const { body } = await get(`users?search=${user.email.toUpperCase()}`).expect(200);

      expect(body.total).toEqual(1);
      expect(body.items[0]).toMatchObject({ id: user.id, email: user.email, role: 'USER', domains: 1 });
      expect(body.items[0]).not.toHaveProperty('passwordDigest');
    });

    it('should paginate users', async () => {
      // other tests create users at the same time, so only these two are listed
      const prefix = randomUUID();
      await Promise.all([1, 2].map((number) => registerUser(app, `${prefix}-${number}@example.com`)));
      const { body: first } = await get(`users?limit=1&page=1&search=${prefix}`).expect(200);
      const { body: second } = await get(`users?limit=1&page=2&search=${prefix}`).expect(200);
      expect(first.items).toHaveLength(1);
      expect(first.items[0].id).not.toEqual(second.items[0].id);
    });

    it.each(['page=0', 'limit=1000', 'page=abc'])('should reject invalid pagination: %s', async (query) => {
      await get(`users?${query}`).expect(400);
    });

    it('should grant and revoke the admin role immediately', async () => {
      const setRole = (role: string) =>
        request(app.getHttpServer()).patch(`/api/admin/users/${user.id}/role`).set(admin.auth).send({ role });

      await setRole('ADMIN').expect(200);
      await get('stats', user).expect(200);
      await setRole('USER').expect(200);
      await get('stats', user).expect(403);
      await setRole('OTHER').expect(400);
    });

    it('should remove a user and log them out', async () => {
      await request(app.getHttpServer()).delete(`/api/admin/users/${user.id}`).set(admin.auth).expect(200);
      await request(app.getHttpServer()).get('/api/users/me').set(user.auth).expect(401);
    });

    it('should not allow admins to change their own account', async () => {
      const path = `/api/admin/users/${admin.id}`;
      await request(app.getHttpServer()).delete(path).set(admin.auth).expect(403);
      await request(app.getHttpServer()).patch(`${path}/role`).set(admin.auth).send({ role: 'USER' }).expect(403);
    });
  });

  describe('domains', () => {
    it('should search domains by name and by owner', async () => {
      const { id, name } = await createDomain(app, user);
      for (const search of [name, user.email]) {
        const { body } = await get(`domains?search=${search}`).expect(200);
        expect(body).toMatchObject({ total: 1, items: [{ id, name, user: { email: user.email } }] });
      }
    });

    it('should refresh and remove a domain of any user', async () => {
      const { id } = await createDomain(app, user);
      await request(app.getHttpServer()).post(`/api/admin/domains/${id}/refresh`).set(admin.auth).expect(201);
      await request(app.getHttpServer()).delete(`/api/admin/domains/${id}`).set(admin.auth).expect(200);
      await request(app.getHttpServer()).get(`/api/domains/${id}`).set(user.auth).expect(404);
    });
  });

  describe('queue', () => {
    it('should show jobs waiting for a worker', async () => {
      await createDomain(app, user);
      const { body } = await get('queue').expect(200);
      // there is no worker in this test, so jobs stay in the queue
      expect(body.counts.waiting).toBeGreaterThan(0);
    });
  });
});

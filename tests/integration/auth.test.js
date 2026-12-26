'use strict';

const jwt = require('jsonwebtoken');
const request = require('supertest');
const env = require('../../src/config/env');
const { createApp } = require('../../src/app');
const { createGatewayApp } = require('../../api/gateway');
const { hashToken } = require('../../src/utils/jwt');
const { db, resetAndSeedUsers } = require('../helpers/testDb');

describe('Integration: Auth Lifecycle, RBAC, Rate Limiting, & API Gateway', () => {
  let app;
  let gateway;
  let seeded;

  beforeAll(async () => {
    app = createApp();
    gateway = createGatewayApp({ backendApp: app });
    seeded = await resetAndSeedUsers();
  });

  afterAll(async () => {
    await db.sequelize.close();
  });

  describe('1. Registrasi, Login, & Profil (/api/v1/auth)', () => {
    test('POST /auth/register membuat akun anggota baru (201) tanpa membocorkan password_hash', async () => {
      const res = await request(gateway).post('/api/v1/auth/register').send({
        name: 'Citra Mahasiswa',
        email: 'citra@edulib.ac.id',
        password: 'Password123!',
      });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.role).toBe('anggota');
      expect(res.body.data.user.email).toBe('citra@edulib.ac.id');
      expect(res.body.data.user.password_hash).toBeUndefined();
      expect(res.body.data.tokens.accessToken).toBeDefined();
      expect(res.body.data.tokens.refreshToken).toBeDefined();
    });

    test('POST /auth/register menolak email duplikat (409) dan input tidak valid (400)', async () => {
      const dup = await request(gateway).post('/api/v1/auth/register').send({
        name: 'Duplikat',
        email: 'citra@edulib.ac.id',
        password: 'Password123!',
      });
      expect(dup.status).toBe(409);
      expect(dup.body.success).toBe(false);

      const invalid = await request(gateway).post('/api/v1/auth/register').send({
        name: 'A',
        email: 'bukan-email',
        password: '123',
      });
      expect(invalid.status).toBe(400);
      expect(invalid.body.errors.length).toBeGreaterThanOrEqual(3);
    });

    test('POST /auth/login mengembalikan 200 untuk kredensial valid, 401 bila salah, 403 bila nonaktif', async () => {
      const ok = await request(gateway).post('/api/v1/auth/login').send({
        email: 'admin@edulib.ac.id',
        password: 'Admin123!',
      });
      expect(ok.status).toBe(200);
      expect(ok.body.data.user.role).toBe('admin');

      const wrong = await request(gateway).post('/api/v1/auth/login').send({
        email: 'admin@edulib.ac.id',
        password: 'SalahPassword!',
      });
      expect(wrong.status).toBe(401);

      const inactive = await request(gateway).post('/api/v1/auth/login').send({
        email: 'nonaktif@edulib.ac.id',
        password: 'Anggota123!',
      });
      expect(inactive.status).toBe(403);
    });

    test('GET /auth/me berhasil dengan Bearer token valid dan menolak 401/403 untuk token bermasalah', async () => {
      const ok = await request(gateway)
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${seeded.tokens.anggota}`);
      expect(ok.status).toBe(200);
      expect(ok.body.data.email).toBe('anggota@edulib.ac.id');

      const missing = await request(gateway).get('/api/v1/auth/me');
      expect(missing.status).toBe(401);

      const expiredJwt = jwt.sign(
        { sub: seeded.users.anggota.id, role: 'anggota', type: 'access' },
        env.jwt.accessSecret,
        { expiresIn: -5, issuer: env.jwt.issuer, audience: env.jwt.audience }
      );
      const expired = await request(gateway)
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${expiredJwt}`);
      expect(expired.status).toBe(401);

      const inactiveRes = await request(gateway)
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${seeded.tokens.inactive}`);
      expect(inactiveRes.status).toBe(403);
    });
  });

  describe('2. Refresh Token Rotation, Reuse Detection, & Logout Revocation', () => {
    test('Rotasi refresh token menerbitkan token baru dan reuse token lama mencabut seluruh sesi (401)', async () => {
      const loginRes = await request(gateway).post('/api/v1/auth/login').send({
        email: 'anggota@edulib.ac.id',
        password: 'Anggota123!',
      });
      const initialRefresh = loginRes.body.data.tokens.refreshToken;

      // Rotasi pertama sukses
      const rotated = await request(gateway)
        .post('/api/v1/auth/refresh')
        .send({ refreshToken: initialRefresh });
      expect(rotated.status).toBe(200);
      const nextRefresh = rotated.body.data.tokens.refreshToken;
      expect(nextRefresh).not.toBe(initialRefresh);

      // Token lama dipakai lagi -> terdeteksi reuse -> 401 dan token baru ikut dicabut!
      const reused = await request(gateway)
        .post('/api/v1/auth/refresh')
        .send({ refreshToken: initialRefresh });
      expect(reused.status).toBe(401);

      const afterReuse = await request(gateway)
        .post('/api/v1/auth/refresh')
        .send({ refreshToken: nextRefresh });
      expect(afterReuse.status).toBe(401);
    });

    test('POST /auth/logout mencabut refresh token sehingga tidak dapat dipakai refresh lagi (401)', async () => {
      const loginRes = await request(gateway).post('/api/v1/auth/login').send({
        email: 'budi@edulib.ac.id',
        password: 'Anggota123!',
      });
      const rt = loginRes.body.data.tokens.refreshToken;

      const logoutRes = await request(gateway)
        .post('/api/v1/auth/logout')
        .send({ refreshToken: rt });
      expect(logoutRes.status).toBe(200);
      expect(logoutRes.body.data.revoked).toBe(true);

      // Cek baris di DB benar-benar is_revoked = true
      const row = await db.RefreshToken.findOne({ where: { token: hashToken(rt) } });
      expect(row.is_revoked).toBe(true);

      // Refresh setelah logout harus 401
      const refreshAfterLogout = await request(gateway)
        .post('/api/v1/auth/refresh')
        .send({ refreshToken: rt });
      expect(refreshAfterLogout.status).toBe(401);

      // Logout dua kali dengan token sama -> 401
      const secondLogout = await request(gateway)
        .post('/api/v1/auth/logout')
        .send({ refreshToken: rt });
      expect(secondLogout.status).toBe(401);
    });

    test('POST /auth/refresh menolak refresh token yang sudah kedaluwarsa di DB (401)', async () => {
      const loginRes = await request(gateway).post('/api/v1/auth/login').send({
        email: 'pustakawan@edulib.ac.id',
        password: 'Pustakawan123!',
      });
      const rt = loginRes.body.data.tokens.refreshToken;

      // Paksa expires_at menjadi masa lalu di DB
      await db.RefreshToken.update(
        { expires_at: new Date(Date.now() - 60 * 1000) },
        { where: { token: hashToken(rt) } }
      );

      const res = await request(gateway)
        .post('/api/v1/auth/refresh')
        .send({ refreshToken: rt });
      expect(res.status).toBe(401);
    });
  });

  describe('3. RBAC Authorization Matrix (Admin, Pustakawan, Anggota)', () => {
    test('Anggota ditolak (403) pada endpoint khusus Admin/Pustakawan', async () => {
      const authHeader = { Authorization: `Bearer ${seeded.tokens.anggota}` };

      const [rUsers, rAuthor, rCategory, rBook] = await Promise.all([
        request(gateway).get('/api/v1/users').set(authHeader),
        request(gateway).post('/api/v1/authors').set(authHeader).send({ name: 'Tes Penulis' }),
        request(gateway).post('/api/v1/categories').set(authHeader).send({ name: 'Tes Kategori' }),
        request(gateway)
          .post('/api/v1/books')
          .set(authHeader)
          .send({ isbn: '978-99', title: 'Buku', author_id: 1 }),
      ]);

      expect(rUsers.status).toBe(403);
      expect(rAuthor.status).toBe(403);
      expect(rCategory.status).toBe(403);
      expect(rBook.status).toBe(403);
    });

    test('Pustakawan boleh membuat anggota, namun ditolak (403) membuat/mengubah admin & menghapus user', async () => {
      const libHeader = { Authorization: `Bearer ${seeded.tokens.pustakawan}` };

      const createMember = await request(gateway)
        .post('/api/v1/users')
        .set(libHeader)
        .send({
          name: 'Anggota Dari Pustakawan',
          email: 'anggota.baru@edulib.ac.id',
          password: 'Password123!',
          role: 'anggota',
        });
      expect(createMember.status).toBe(201);

      const createAdmin = await request(gateway)
        .post('/api/v1/users')
        .set(libHeader)
        .send({
          name: 'Admin Ilegal',
          email: 'admin.ilegal@edulib.ac.id',
          password: 'Password123!',
          role: 'admin',
        });
      expect(createAdmin.status).toBe(403);

      const editAdmin = await request(gateway)
        .put(`/api/v1/users/${seeded.users.admin.id}`)
        .set(libHeader)
        .send({ name: 'Ubah Admin' });
      expect(editAdmin.status).toBe(403);

      const deleteUser = await request(gateway)
        .delete(`/api/v1/users/${createMember.body.data.id}`)
        .set(libHeader);
      expect(deleteUser.status).toBe(403);
    });

    test('Admin tidak boleh menghapus atau menonaktifkan dirinya sendiri (400)', async () => {
      const admHeader = { Authorization: `Bearer ${seeded.tokens.admin}` };

      const selfDeactivate = await request(gateway)
        .put(`/api/v1/users/${seeded.users.admin.id}`)
        .set(admHeader)
        .send({ is_active: false });
      expect(selfDeactivate.status).toBe(400);

      const selfDelete = await request(gateway)
        .delete(`/api/v1/users/${seeded.users.admin.id}`)
        .set(admHeader);
      expect(selfDelete.status).toBe(400);
    });
  });

  describe('4. Rate Limiting (429) & API Gateway Proxy', () => {
    test('Endpoint /auth/login membalas 429 Too Many Requests saat melebihi batas authLimiter', async () => {
      const limitedApp = createApp({
        authRateLimit: { windowMs: 60000, max: 2 },
      });

      const r1 = await request(limitedApp)
        .post('/api/v1/auth/login')
        .send({ email: 'admin@edulib.ac.id', password: 'wrong' });
      const r2 = await request(limitedApp)
        .post('/api/v1/auth/login')
        .send({ email: 'admin@edulib.ac.id', password: 'wrong' });
      const r3 = await request(limitedApp)
        .post('/api/v1/auth/login')
        .send({ email: 'admin@edulib.ac.id', password: 'wrong' });

      expect(r1.status).toBe(401);
      expect(r2.status).toBe(401);
      expect(r3.status).toBe(429);
      expect(r3.body.success).toBe(false);
    });

    test('API Gateway menolak format Authorization tidak valid (401), path traversal (400), dan rate limit (429)', async () => {
      const statusRes = await request(gateway).get('/api/gateway/status');
      expect(statusRes.status).toBe(200);
      expect(statusRes.headers['x-gateway']).toBe('EduLib-API-Gateway');
      expect(statusRes.headers['x-request-id']).toBeDefined();

      const badHeader = await request(gateway)
        .get('/api/v1/books')
        .set('Authorization', 'Basic abc123');
      expect(badHeader.status).toBe(401);
      expect(badHeader.headers['x-gateway']).toBe('EduLib-API-Gateway');

      const missingOnProtected = await request(gateway).get('/api/v1/users');
      expect(missingOnProtected.status).toBe(401);

      const traversal = await request(gateway).get('/api/v1/books/..%2Fsecret');
      expect(traversal.status).toBe(400);

      const limitedGw = createGatewayApp({
        backendApp: app,
        gatewayRateLimit: { windowMs: 60000, max: 2 },
      });
      await request(limitedGw).get('/api/gateway/status');
      await request(limitedGw).get('/api/gateway/status');
      const blocked = await request(limitedGw).get('/api/gateway/status');
      expect(blocked.status).toBe(429);
    });

    test('API Gateway mode proxy meneruskan request ke upstream backend HTTP secara konsisten', async () => {
      const upstreamServer = app.listen(0, '127.0.0.1');
      await new Promise((resolve) => upstreamServer.once('listening', resolve));
      const port = upstreamServer.address().port;

      try {
        const proxyGw = createGatewayApp({ upstreamUrl: `http://127.0.0.1:${port}` });
        const res = await request(proxyGw).get('/api/v1/health');
        expect(res.status).toBe(200);
        expect(res.headers['x-gateway-mode']).toBe('proxy');
        expect(res.body.data.status).toBe('ok');
      } finally {
        await new Promise((resolve) => upstreamServer.close(resolve));
      }
    });
  });
});

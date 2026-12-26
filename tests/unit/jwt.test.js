'use strict';

const jwt = require('jsonwebtoken');
const env = require('../../src/config/env');
const {
  hashToken,
  generateAccessToken,
  generateRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
  getRefreshExpiryDate,
} = require('../../src/utils/jwt');
const { hashPassword, verifyPassword } = require('../../src/utils/password');
const { slugify } = require('../../src/utils/slugify');
const { parsePagination } = require('../../src/utils/pagination');
const { buildSuccess, buildError, paginationMeta } = require('../../src/utils/response');
const { normalizeError } = require('../../src/middlewares/errorHandler');
const { NotFoundError } = require('../../src/utils/AppError');

describe('Unit: JWT, Password, & Utility Helpers', () => {
  const sampleUser = { id: 42, email: 'alya@edulib.ac.id', role: 'anggota' };

  test('generateAccessToken & verifyAccessToken menghasilkan klaim yang sesuai', () => {
    const token = generateAccessToken(sampleUser);
    const decoded = verifyAccessToken(token);

    expect(decoded.sub).toBe(42);
    expect(decoded.email).toBe('alya@edulib.ac.id');
    expect(decoded.role).toBe('anggota');
    expect(decoded.type).toBe('access');
    expect(decoded.jti).toBeDefined();
  });

  test('generateRefreshToken & verifyRefreshToken menghasilkan jti unik per pemanggilan', () => {
    const t1 = generateRefreshToken(sampleUser);
    const t2 = generateRefreshToken(sampleUser);

    expect(t1).not.toBe(t2);
    const decoded = verifyRefreshToken(t1);
    expect(decoded.sub).toBe(42);
    expect(decoded.type).toBe('refresh');
  });

  test('verifyAccessToken menolak refresh token dan token dengan tanda tangan rusak', () => {
    const refresh = generateRefreshToken(sampleUser);
    expect(() => verifyAccessToken(refresh)).toThrow();

    const access = generateAccessToken(sampleUser);
    const tampered = `${access.slice(0, -4)}AAAA`;
    expect(() => verifyAccessToken(tampered)).toThrow();
  });

  test('verifyAccessToken menolak token dengan klaim type salah atau sudah expired', () => {
    const wrongType = jwt.sign(
      { sub: 1, type: 'refresh' },
      env.jwt.accessSecret,
      { expiresIn: '5m', issuer: env.jwt.issuer, audience: env.jwt.audience }
    );
    expect(() => verifyAccessToken(wrongType)).toThrow('Jenis token tidak sesuai');

    const expired = jwt.sign(
      { sub: 1, type: 'access' },
      env.jwt.accessSecret,
      { expiresIn: -10, issuer: env.jwt.issuer, audience: env.jwt.audience }
    );
    expect(() => verifyAccessToken(expired)).toThrow();
  });

  test('verifyRefreshToken menolak token bertipe access', () => {
    const wrongType = jwt.sign(
      { sub: 1, type: 'access' },
      env.jwt.refreshSecret,
      { expiresIn: '1d', issuer: env.jwt.issuer, audience: env.jwt.audience }
    );
    expect(() => verifyRefreshToken(wrongType)).toThrow('Jenis token tidak sesuai');
  });

  test('hashToken bersifat deterministik dan menghasilkan 64 karakter hex SHA-256', () => {
    const h1 = hashToken('sample-token-value');
    const h2 = hashToken('sample-token-value');
    const h3 = hashToken('different-token');

    expect(h1).toHaveLength(64);
    expect(h1).toBe(h2);
    expect(h1).not.toBe(h3);
  });

  test('getRefreshExpiryDate menambahkan jumlah hari dari konfigurasi', () => {
    const base = new Date('2026-12-01T00:00:00.000Z');
    const expiry = getRefreshExpiryDate(base);
    const diffDays = Math.round((expiry.getTime() - base.getTime()) / (24 * 60 * 60 * 1000));
    expect(diffDays).toBe(env.jwt.refreshExpiresDays);
  });

  test('hashPassword & verifyPassword memverifikasi password dengan bcrypt', async () => {
    const hashed = await hashPassword('Rahasia123!');
    expect(hashed).not.toBe('Rahasia123!');
    expect(await verifyPassword('Rahasia123!', hashed)).toBe(true);
    expect(await verifyPassword('Salah123!', hashed)).toBe(false);
    expect(await verifyPassword('', hashed)).toBe(false);
  });

  test('slugify & parsePagination & response helpers bekerja konsisten', () => {
    expect(slugify('Rekayasa Perangkat Lunak & DevOps!')).toBe('rekayasa-perangkat-lunak-devops');
    expect(parsePagination({ page: '-5', limit: '500' })).toEqual({
      page: 1,
      limit: 100,
      offset: 0,
    });
    expect(parsePagination({ page: '3', limit: '15' })).toEqual({
      page: 3,
      limit: 15,
      offset: 30,
    });

    const meta = paginationMeta({ page: 2, limit: 10, total: 25 });
    expect(meta).toEqual({
      page: 2,
      limit: 10,
      total: 25,
      totalPages: 3,
      hasNextPage: true,
      hasPrevPage: true,
    });

    expect(buildSuccess({ message: 'OK', data: { id: 1 } })).toEqual({
      success: true,
      message: 'OK',
      data: { id: 1 },
    });
    expect(buildError({ message: 'Gagal', errors: ['x'] })).toEqual({
      success: false,
      message: 'Gagal',
      errors: ['x'],
    });
  });

  test('normalizeError memetakan berbagai jenis error ke status HTTP tepat', () => {
    expect(normalizeError(new NotFoundError('Tidak ada')).statusCode).toBe(404);
    expect(normalizeError({ type: 'entity.parse.failed' }).statusCode).toBe(400);
    expect(normalizeError({ name: 'MulterError', code: 'LIMIT_FILE_SIZE' }).statusCode).toBe(400);
    expect(normalizeError({ name: 'TokenExpiredError' }).statusCode).toBe(401);
    expect(normalizeError({ name: 'SequelizeUniqueConstraintError', errors: [] }).statusCode).toBe(409);
    expect(normalizeError({ name: 'SequelizeForeignKeyConstraintError' }).statusCode).toBe(409);
    expect(normalizeError({ name: 'SequelizeConnectionRefusedError' }).statusCode).toBe(503);
    expect(normalizeError(new Error('unexpected')).statusCode).toBe(500);
  });
});

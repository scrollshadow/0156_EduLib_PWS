'use strict';

/**
 * Konfigurasi Sequelize untuk aplikasi DAN sequelize-cli (lihat .sequelizerc).
 *
 * - development : DATABASE_URL / POSTGRES_URL bila ada, jika tidak memakai DB_* (postgres lokal / sqlite demo)
 * - test        : SQLite in-memory (cepat, terisolasi, tanpa server database)
 * - production  : DATABASE_URL / POSTGRES_URL (Supabase) dengan SSL
 */
require('dotenv').config({ quiet: true });

/**
 * Supabase memberi connection string berakhiran `?sslmode=require`. Pada pg v8 terbaru
 * parameter itu memaksa verifikasi sertifikat penuh dan memicu error
 * "self-signed certificate in certificate chain". Seperti repo referensi, parameter
 * sslmode dihapus lalu SSL diatur lewat dialectOptions.
 */
function sanitizeUrl(rawUrl) {
  if (!rawUrl) return '';
  const cleaned = String(rawUrl).trim().replace(/^["']|["']$/g, '');
  try {
    const url = new URL(cleaned);
    url.searchParams.delete('sslmode');
    url.searchParams.delete('pgbouncer');
    return url.toString();
  } catch {
    return cleaned;
  }
}

const rawUrl =
  process.env.DATABASE_URL ||
  process.env.POSTGRES_URL ||
  process.env.POSTGRES_PRISMA_URL ||
  process.env.POSTGRES_URL_NON_POOLING ||
  '';
if (rawUrl) {
  // sequelize-cli hanya menerima NAMA variabel env (use_env_variable), jadi URL yang sudah
  // dibersihkan disimpan ke variabel internal.
  process.env.EDULIB_DATABASE_URL = sanitizeUrl(rawUrl);
}

const useSsl = String(process.env.DB_SSL || 'true').toLowerCase() !== 'false';
const sslOptions = useSsl ? { ssl: { require: true, rejectUnauthorized: false } } : {};

const define = {
  underscored: true,
  timestamps: true,
};

const pool = { max: 5, min: 0, idle: 10000, acquire: 30000 };

function urlConfig() {
  return {
    use_env_variable: 'EDULIB_DATABASE_URL',
    dialect: 'postgres',
    dialectOptions: sslOptions,
    define,
    pool,
    logging: false,
  };
}

const development = rawUrl
  ? urlConfig()
  : {
      username: process.env.DB_USER || 'postgres',
      password: process.env.DB_PASS || null,
      database: process.env.DB_DATABASE || 'edulib',
      host: process.env.DB_HOST || '127.0.0.1',
      port: Number(process.env.DB_PORT) || 5432,
      dialect: process.env.DB_DIALECT || 'postgres',
      storage: process.env.DB_STORAGE || undefined,
      define,
      logging: false,
    };

const test = {
  dialect: 'sqlite',
  storage: process.env.DB_TEST_STORAGE || ':memory:',
  define,
  logging: false,
};

const production = {
  ...urlConfig(),
  pool: { max: 3, min: 0, idle: 10000, acquire: 30000 },
};

module.exports = { development, test, production, sanitizeUrl };

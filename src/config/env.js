'use strict';

/**
 * Konfigurasi environment terpusat.
 * Semua modul membaca konfigurasi dari sini, bukan langsung dari process.env,
 * agar nilai default & validasi konsisten di seluruh lapisan.
 */
require('dotenv').config({ quiet: true });

const toInt = (value, fallback) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isNaN(parsed) ? fallback : parsed;
};

const toBool = (value, fallback = false) => {
  if (value === undefined || value === null || value === '') return fallback;
  return ['1', 'true', 'yes', 'on'].includes(String(value).toLowerCase());
};

const toList = (value) =>
  String(value || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

const nodeEnv = process.env.NODE_ENV || 'development';
const isProduction = nodeEnv === 'production';
const isTest = nodeEnv === 'test';

const DEV_ACCESS_SECRET = 'edulib-dev-access-secret-change-me';
const DEV_REFRESH_SECRET = 'edulib-dev-refresh-secret-change-me';

const accessSecret = process.env.JWT_ACCESS_SECRET || process.env.JWT_SECRET;
const refreshSecret = process.env.JWT_REFRESH_SECRET;

if (isProduction && (!accessSecret || !refreshSecret)) {
  // Di produksi secret wajib diset melalui environment (Vercel / PM2), tidak boleh default.
  console.error('[env] JWT_ACCESS_SECRET dan JWT_REFRESH_SECRET wajib diset pada environment produksi.');
}

const env = {
  nodeEnv,
  isProduction,
  isTest,
  isVercel: Boolean(process.env.VERCEL),
  port: toInt(process.env.PORT, 3000),
  serverMode: process.env.SERVER_MODE || 'gateway',
  appName: 'EduLib API',
  apiPrefix: '/api/v1',

  db: {
    sync: toBool(process.env.DB_SYNC, false),
  },

  jwt: {
    accessSecret: accessSecret || DEV_ACCESS_SECRET,
    refreshSecret: refreshSecret || DEV_REFRESH_SECRET,
    accessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
    refreshExpiresDays: toInt(process.env.JWT_REFRESH_EXPIRES_DAYS, 7),
    issuer: 'edulib-api',
    audience: 'edulib-client',
  },

  bcryptRounds: toInt(process.env.BCRYPT_SALT_ROUNDS, isTest ? 4 : 10),

  cors: {
    origins: toList(process.env.CORS_ORIGINS),
  },

  rateLimit: {
    windowMs: toInt(process.env.RATE_LIMIT_WINDOW_MS, 15 * 60 * 1000),
    max: toInt(process.env.RATE_LIMIT_MAX, 300),
    authWindowMs: toInt(process.env.AUTH_RATE_LIMIT_WINDOW_MS, 15 * 60 * 1000),
    authMax: toInt(process.env.AUTH_RATE_LIMIT_MAX, 10),
    chatWindowMs: toInt(process.env.CHAT_RATE_LIMIT_WINDOW_MS, 15 * 60 * 1000),
    chatMax: toInt(process.env.CHAT_RATE_LIMIT_MAX, 30),
  },

  gateway: {
    upstreamUrl: process.env.GATEWAY_UPSTREAM_URL || '',
    windowMs: toInt(process.env.GATEWAY_RATE_LIMIT_WINDOW_MS, 60 * 1000),
    max: toInt(process.env.GATEWAY_RATE_LIMIT_MAX, 120),
  },

  supabase: {
    url: process.env.SUPABASE_URL || '',
    serviceKey: process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_KEY || '',
    bucket: process.env.SUPABASE_BUCKET || 'book-covers',
  },

  upload: {
    maxFileSizeMb: toInt(process.env.UPLOAD_MAX_FILE_SIZE_MB, 2),
  },

  loan: {
    durationDays: toInt(process.env.LOAN_DURATION_DAYS, 7),
    finePerDay: toInt(process.env.LOAN_FINE_PER_DAY, 1000),
    maxActive: toInt(process.env.LOAN_MAX_ACTIVE, 3),
  },

  ai: {
    geminiApiKey: (process.env.GEMINI_API_KEY || '').trim(),
    geminiModel: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
    openaiApiKey: (process.env.OPENAI_API_KEY || '').trim(),
    openaiModel: process.env.OPENAI_MODEL || 'gpt-4o-mini',
    openaiBaseUrl: (process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, ''),
    timeoutMs: toInt(process.env.AI_TIMEOUT_MS, 15000),
  },
};

module.exports = env;

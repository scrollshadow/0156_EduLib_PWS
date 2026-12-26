'use strict';

const { connectDatabase } = require('../config/db');
const { ServiceUnavailableError } = require('../utils/AppError');

/**
 * Mengklasifikasikan penyebab gagal koneksi DB secara aman (tanpa membocorkan
 * kredensial/URL) agar mudah didiagnosis saat deployment Vercel maupun VPS.
 */
function classifyDbError(err) {
  const raw = `${err?.message || ''} ${err?.original?.message || ''} ${err?.parent?.message || ''}`;
  const code = err?.original?.code || err?.parent?.code || err?.code || '';

  if (/belum diset|DATABASE_URL/i.test(raw)) {
    return {
      code: 'MISSING_DATABASE_URL',
      hint: 'Variabel DATABASE_URL belum diset di Environment Variables (atau lupa Redeploy).',
    };
  }
  if (code === 'MODULE_NOT_FOUND' || /Cannot find module/i.test(raw)) {
    return {
      code: 'MISSING_DB_DRIVER',
      hint: 'Driver database tidak ter-bundle di environment serverless.',
    };
  }
  if (code === '28P01' || /password authentication failed|tenant.*not found|EINVALIDUSERINFO/i.test(raw)) {
    return {
      code: 'DB_AUTH_FAILED',
      hint: 'Username atau password pada DATABASE_URL salah (cek format postgres.<project-ref> dan password terbaru).',
    };
  }
  if (['ENOTFOUND', 'ENETUNREACH', 'ECONNREFUSED', 'ETIMEDOUT'].includes(code) || /ENOTFOUND|ENETUNREACH|ECONNREFUSED/i.test(raw)) {
    return {
      code: 'DB_HOST_UNREACHABLE',
      hint: 'Host database tidak terjangkau (di Vercel gunakan Supabase Pooler *.pooler.supabase.com, bukan direct db.*.supabase.co).',
    };
  }
  if (/MaxClientsInSessionMode|too many clients/i.test(raw)) {
    return {
      code: 'DB_POOL_LIMIT',
      hint: 'Batas koneksi Session Pooler penuh — ganti port DATABASE_URL dari 5432 ke Transaction Pooler 6543.',
    };
  }
  if (/self-signed|certificate|SSL/i.test(raw)) {
    return {
      code: 'DB_SSL_ERROR',
      hint: 'Gagal negosiasi SSL — pastikan DB_SSL=true.',
    };
  }

  return {
    code: code || err?.name || 'DB_CONNECTION_ERROR',
    hint: 'Periksa Runtime Logs Vercel untuk detail error koneksi database.',
  };
}

/**
 * Memastikan database siap sebelum request diteruskan ke route yang butuh DB.
 * Gagal konek -> 503 dengan envelope standar (bukan crash).
 */
async function dbReady(req, res, next) {
  try {
    await connectDatabase();
    next();
  } catch (err) {
    const info = classifyDbError(err);
    console.error('[DB] Inisialisasi database gagal:', {
      code: info.code,
      name: err?.name,
      message: err?.message,
      pgCode: err?.original?.code || err?.parent?.code,
    });
    next(new ServiceUnavailableError('Database tidak dapat dihubungi', [info]));
  }
}

module.exports = dbReady;
module.exports.classifyDbError = classifyDbError;

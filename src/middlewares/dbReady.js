'use strict';

const { connectDatabase } = require('../config/db');
const { ServiceUnavailableError } = require('../utils/AppError');

/**
 * Memastikan database siap sebelum request diteruskan ke route yang butuh DB.
 * Gagal konek -> 503 dengan envelope standar (bukan crash).
 */
async function dbReady(req, res, next) {
  try {
    await connectDatabase();
    next();
  } catch (err) {
    console.error('[DB] Inisialisasi database gagal:', err.message);
    next(new ServiceUnavailableError('Database tidak dapat dihubungi'));
  }
}

module.exports = dbReady;

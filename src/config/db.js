'use strict';

const env = require('./env');

let readyPromise = null;

/**
 * Membuka koneksi database satu kali (lazy) lalu di-cache.
 * Pola ini mengikuti repo referensi: cocok untuk serverless (Vercel) karena koneksi
 * hanya dibuat saat ada request yang benar-benar membutuhkan database.
 */
function connectDatabase() {
  if (!readyPromise) {
    // require di dalam fungsi agar dokumentasi/health tidak memaksa koneksi DB.
    const db = require('../models');
    readyPromise = (async () => {
      await db.sequelize.authenticate();
      if (env.db.sync) {
        await db.sequelize.sync();
      }
      if (!env.isTest) console.log('[DB] Koneksi database berhasil');
      return db;
    })().catch((err) => {
      readyPromise = null; // izinkan percobaan ulang pada request berikutnya
      throw err;
    });
  }
  return readyPromise;
}

module.exports = { connectDatabase };

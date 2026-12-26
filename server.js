'use strict';

/**
 * Entry point lokal / VPS (PM2).
 * Vercel TIDAK memakai file ini — Vercel memakai api/gateway.js.
 */
const env = require('./src/config/env');
const app = require('./src/app');

if (require.main === module && !env.isVercel) {
  app.listen(env.port, () => {
    console.log(`[EduLib] ${env.appName} berjalan di http://localhost:${env.port}`);
    console.log(`[EduLib] Health check : http://localhost:${env.port}${env.apiPrefix}/health`);
  });
}

module.exports = app;

'use strict';

/**
 * Entry point lokal / VPS (PM2).
 * Vercel TIDAK memakai file ini — Vercel mengeksekusi api/gateway.js via vercel.json.
 *
 * SERVER_MODE=gateway (default) -> menjalankan Gateway + Backend in-process (atau proxy)
 * SERVER_MODE=backend           -> menjalankan Backend murni (mis. VPS privat di belakang gateway)
 */
const env = require('./src/config/env');
const app =
  env.serverMode === 'backend' ? require('./src/app') : require('./api/gateway');

if (require.main === module && !env.isVercel) {
  app.listen(env.port, () => {
    console.log(`[EduLib] ${env.appName} (mode: ${env.serverMode}) di http://localhost:${env.port}`);
    console.log(`[EduLib] Health check : http://localhost:${env.port}${env.apiPrefix}/health`);
    console.log(`[EduLib] Swagger UI   : http://localhost:${env.port}/api-docs`);
  });
}

module.exports = app;

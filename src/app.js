'use strict';

const express = require('express');
const env = require('./config/env');
const routes = require('./routes');

/**
 * Membuat instance Express untuk backend EduLib.
 * App diekspor (bukan langsung listen) agar dapat dipakai oleh:
 * - server.js (lokal / VPS dengan PM2),
 * - api/gateway.js (serverless Vercel),
 * - Supertest (pengujian integrasi).
 */
function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true }));

  app.get('/', (req, res) => {
    res.status(200).json({
      success: true,
      message: `${env.appName} berjalan`,
      data: { docs: '/api-docs', health: `${env.apiPrefix}/health` },
    });
  });

  app.use(env.apiPrefix, routes);

  return app;
}

module.exports = createApp();
module.exports.createApp = createApp;

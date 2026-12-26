'use strict';

const path = require('path');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');
const env = require('./config/env');
const { createApiRouter } = require('./routes');
const { createSwaggerRouter } = require('./config/swagger');
const { createGeneralLimiter, generalLimiter } = require('./middlewares/rateLimiter');
const notFound = require('./middlewares/notFound');
const errorHandler = require('./middlewares/errorHandler');

function buildCorsOptions() {
  const origins = env.cors.origins;
  if (!origins.length || origins.includes('*')) {
    return {
      origin: true,
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id'],
    };
  }

  return {
    origin(origin, callback) {
      // Request tanpa origin (curl, Postman, server-to-server) tetap diizinkan.
      if (!origin || origins.includes(origin)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id'],
  };
}

/**
 * Membuat instance Express untuk backend EduLib.
 * App diekspor (bukan langsung listen) agar dapat dipakai oleh:
 * - server.js (lokal / VPS dengan PM2),
 * - api/gateway.js (serverless Vercel),
 * - Supertest (pengujian integrasi).
 */
function createApp(options = {}) {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Header keamanan HTTP (CSP dinonaktifkan agar Swagger UI CDN berjalan mulus).
  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );
  app.use(cors(buildCorsOptions()));

  if (!env.isTest) {
    app.use(morgan(env.isProduction ? 'combined' : 'dev'));
  }

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true }));

  // Web client ringan di folder public/ untuk demo end-to-end (login, katalog, pinjam, ulasan).
  app.use(express.static(path.resolve(__dirname, '../public')));

  app.get('/api', (req, res) => {
    res.status(200).json({
      success: true,
      message: `${env.appName} berjalan`,
      data: { docs: '/api-docs', health: `${env.apiPrefix}/health`, webClient: '/' },
    });
  });

  // Dokumentasi Swagger / OpenAPI dipasang sebelum API & DB middleware agar selalu dapat diakses.
  app.use(createSwaggerRouter());

  const apiLimiter = options.generalRateLimit
    ? createGeneralLimiter(options.generalRateLimit)
    : generalLimiter;

  app.use(env.apiPrefix, apiLimiter, createApiRouter(options));

  // Harus dipasang paling akhir: 404 untuk route tak dikenal, lalu global error handler.
  app.use(notFound);
  app.use(errorHandler);

  return app;
}

module.exports = createApp();
module.exports.createApp = createApp;

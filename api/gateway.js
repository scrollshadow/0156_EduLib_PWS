'use strict';

const express = require('express');
const { createProxyMiddleware } = require('http-proxy-middleware');
const env = require('../src/config/env');
const backendApp = require('../src/app');
const { createApp } = require('../src/app');
const { createGatewayGuard } = require('../src/middlewares/gatewayGuard');
const { createRateLimiter } = require('../src/middlewares/rateLimiter');
const { buildSuccess, buildError } = require('../src/utils/response');

/**
 * EduLib API Gateway & Entry Point Serverless Vercel.
 *
 * - Jika `GATEWAY_UPSTREAM_URL` diisi (mis. backend VPS melalui Tailscale
 *   `http://100.x.y.z:4000`), gateway bertindak sebagai reverse proxy menggunakan
 *   `http-proxy-middleware`.
 * - Jika `GATEWAY_UPSTREAM_URL` kosong (default Vercel / lokal), gateway
 *   meneruskan request secara in-process ke Express backend (`src/app.js`).
 */
function createGatewayApp(options = {}) {
  const gateway = express();
  const upstreamUrl = options.upstreamUrl ?? env.gateway.upstreamUrl;
  const mode = upstreamUrl ? 'proxy' : 'in-process';

  gateway.disable('x-powered-by');
  gateway.set('trust proxy', 1);

  const gatewayLimiter = createRateLimiter({
    windowMs: options.gatewayRateLimit?.windowMs ?? env.gateway.windowMs,
    max: options.gatewayRateLimit?.max ?? env.gateway.max,
    message: 'Gateway rate limit tercapai. Kurangi frekuensi permintaan Anda',
  });

  gateway.use(gatewayLimiter);
  gateway.use(createGatewayGuard({ mode }));

  // Endpoint inspeksi status gateway (berguna untuk verifikasi CPMK 4 & demo)
  gateway.get('/api/gateway/status', (req, res) => {
    res.status(200).json(
      buildSuccess({
        message: 'EduLib API Gateway aktif',
        data: {
          gateway: 'EduLib-API-Gateway',
          mode,
          upstreamConfigured: Boolean(upstreamUrl),
          requestId: req.headers['x-request-id'],
          timestamp: new Date().toISOString(),
        },
      })
    );
  });

  if (upstreamUrl) {
    const proxy = createProxyMiddleware({
      target: upstreamUrl,
      changeOrigin: true,
      xfwd: true,
      on: {
        proxyReq(proxyReq, req) {
          if (req.headers['x-request-id']) {
            proxyReq.setHeader('X-Request-Id', req.headers['x-request-id']);
          }
          proxyReq.setHeader('X-Forwarded-By', 'EduLib-API-Gateway');
        },
        error(err, req, res) {
          if (!res.headersSent) {
            res.status(502).json(
              buildError({
                message: 'Gateway tidak dapat menghubungi layanan backend upstream',
              })
            );
          }
        },
      },
    });

    gateway.use(proxy);
  } else {
    const targetApp = options.backendApp || (options.backendOptions ? createApp(options.backendOptions) : backendApp);
    gateway.use(targetApp);
  }

  return gateway;
}

const gatewayApp = createGatewayApp();

module.exports = gatewayApp;
module.exports.createGatewayApp = createGatewayApp;

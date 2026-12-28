'use strict';

const rateLimit = require('express-rate-limit');
const env = require('../config/env');
const { buildError } = require('../utils/response');

function createRateLimiter({ windowMs, max, message }) {
  return rateLimit({
    windowMs,
    limit: max,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: (req, res) => {
      res.status(429).json(
        buildError({
          message: message || 'Terlalu banyak permintaan, silakan coba lagi beberapa saat lagi',
        })
      );
    },
  });
}

function createGeneralLimiter(overrides = {}) {
  return createRateLimiter({
    windowMs: overrides.windowMs ?? env.rateLimit.windowMs,
    max: overrides.max ?? env.rateLimit.max,
    message: 'Batas permintaan API tercapai. Silakan coba lagi nanti',
  });
}

function createAuthLimiter(overrides = {}) {
  return createRateLimiter({
    windowMs: overrides.windowMs ?? env.rateLimit.authWindowMs,
    max: overrides.max ?? env.rateLimit.authMax,
    message: 'Terlalu banyak percobaan autentikasi. Tunggu beberapa menit sebelum mencoba lagi',
  });
}

function createChatLimiter(overrides = {}) {
  return createRateLimiter({
    windowMs: overrides.windowMs ?? env.rateLimit.chatWindowMs,
    max: overrides.max ?? env.rateLimit.chatMax,
    message: 'Batas permintaan chatbot AI tercapai. Silakan coba lagi beberapa saat lagi',
  });
}

const generalLimiter = createGeneralLimiter();
const authLimiter = createAuthLimiter();
const chatLimiter = createChatLimiter();

module.exports = {
  createRateLimiter,
  createGeneralLimiter,
  createAuthLimiter,
  createChatLimiter,
  generalLimiter,
  authLimiter,
  chatLimiter,
};

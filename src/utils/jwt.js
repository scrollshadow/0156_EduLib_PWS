'use strict';

const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const env = require('../config/env');

/**
 * Menghasilkan hash SHA-256 (64 hex chars) dari token untuk disimpan di DB,
 * sehingga jika isi tabel refresh_tokens bocor, token mentah tidak bisa langsung dipakai.
 */
function hashToken(rawToken) {
  return crypto.createHash('sha256').update(String(rawToken)).digest('hex');
}

function generateAccessToken(user) {
  const payload = {
    sub: user.id,
    email: user.email,
    role: user.role,
    type: 'access',
  };

  return jwt.sign(payload, env.jwt.accessSecret, {
    expiresIn: env.jwt.accessExpiresIn,
    issuer: env.jwt.issuer,
    audience: env.jwt.audience,
    jwtid: crypto.randomUUID(),
  });
}

function generateRefreshToken(user) {
  const payload = {
    sub: user.id,
    role: user.role,
    type: 'refresh',
  };

  return jwt.sign(payload, env.jwt.refreshSecret, {
    expiresIn: `${env.jwt.refreshExpiresDays}d`,
    issuer: env.jwt.issuer,
    audience: env.jwt.audience,
    jwtid: crypto.randomUUID(),
  });
}

function verifyAccessToken(token) {
  const decoded = jwt.verify(token, env.jwt.accessSecret, {
    issuer: env.jwt.issuer,
    audience: env.jwt.audience,
  });
  if (decoded.type !== 'access') {
    const err = new Error('Jenis token tidak sesuai');
    err.name = 'JsonWebTokenError';
    throw err;
  }
  return decoded;
}

function verifyRefreshToken(token) {
  const decoded = jwt.verify(token, env.jwt.refreshSecret, {
    issuer: env.jwt.issuer,
    audience: env.jwt.audience,
  });
  if (decoded.type !== 'refresh') {
    const err = new Error('Jenis token tidak sesuai');
    err.name = 'JsonWebTokenError';
    throw err;
  }
  return decoded;
}

function getRefreshExpiryDate(fromDate = new Date()) {
  const expiresAt = new Date(fromDate.getTime());
  expiresAt.setDate(expiresAt.getDate() + env.jwt.refreshExpiresDays);
  return expiresAt;
}

module.exports = {
  hashToken,
  generateAccessToken,
  generateRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
  getRefreshExpiryDate,
};

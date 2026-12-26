'use strict';

const { verifyAccessToken } = require('../utils/jwt');
const userRepository = require('../repositories/userRepository');
const { ForbiddenError, UnauthorizedError } = require('../utils/AppError');

function extractBearerToken(req) {
  const header = req.headers.authorization;
  if (!header) {
    throw new UnauthorizedError('Header Authorization tidak ditemukan');
  }

  const parts = String(header).trim().split(/\s+/);
  if (parts.length !== 2 || parts[0].toLowerCase() !== 'bearer' || !parts[1]) {
    throw new UnauthorizedError('Format header Authorization harus "Bearer <token>"');
  }

  return parts[1];
}

/**
 * Memverifikasi JWT Access Token dan memastikan akun masih aktif di database.
 */
async function authenticate(req, res, next) {
  const token = extractBearerToken(req);

  let payload;
  try {
    payload = verifyAccessToken(token);
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      throw new UnauthorizedError('Access token sudah kedaluwarsa');
    }
    throw new UnauthorizedError('Access token tidak valid');
  }

  const user = await userRepository.findById(payload.sub);
  if (!user) {
    throw new UnauthorizedError('Pengguna dari token ini tidak ditemukan');
  }
  if (!user.is_active) {
    throw new ForbiddenError('Akun Anda dinonaktifkan');
  }

  req.user = user.toSafeObject();
  return next();
}

module.exports = authenticate;
module.exports.extractBearerToken = extractBearerToken;

'use strict';

const crypto = require('crypto');
const { buildError } = require('../utils/response');

const PUBLIC_AUTH_PATHS = new Set([
  '/api/v1/auth/register',
  '/api/v1/auth/login',
  '/api/v1/auth/refresh',
  '/api/v1/auth/logout',
  '/api/v1/chat',
]);

const PROTECTED_GET_PREFIXES = ['/api/v1/auth/me', '/api/v1/loans', '/api/v1/users'];

// Pola JWT dasar: 3 segmen base64url dipisahkan titik (header.payload.signature).
const BEARER_JWT_REGEX = /^Bearer\s+[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;

function normalizePath(req) {
  return (req.path || req.originalUrl || '').split('?')[0].replace(/\/+$/, '') || '/';
}

function isProtectedApiPath(method, path) {
  if (!path.startsWith('/api/v1/')) return false;
  if (path === '/api/v1/health') return false;
  if (PUBLIC_AUTH_PATHS.has(path)) return false;

  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
    return true;
  }

  if (method === 'GET') {
    return PROTECTED_GET_PREFIXES.some(
      (prefix) => path === prefix || path.startsWith(`${prefix}/`)
    );
  }

  return false;
}

/**
 * Layer guard di API Gateway:
 * 1. Memberi X-Request-Id & header identitas gateway pada setiap request/response.
 * 2. Menolak path traversal mencurigakan (400).
 * 3. Memvalidasi format header `Authorization: Bearer <JWT>` pada request yang
 *    membawanya, serta mewajibkannya di endpoint terproteksi sebelum diteruskan ke backend.
 */
function createGatewayGuard({ mode = 'in-process' } = {}) {
  return function gatewayGuard(req, res, next) {
    const requestId = req.headers['x-request-id'] || crypto.randomUUID();
    req.headers['x-request-id'] = requestId;
    res.setHeader('X-Request-Id', requestId);
    res.setHeader('X-Gateway', 'EduLib-API-Gateway');
    res.setHeader('X-Gateway-Mode', mode);

    const rawUrl = req.originalUrl || req.url || '';
    if (rawUrl.includes('..') || rawUrl.includes('\0')) {
      return res.status(400).json(
        buildError({
          message: 'Gateway menolak request: path tidak valid',
        })
      );
    }

    const path = normalizePath(req);
    const method = req.method.toUpperCase();
    const authHeader = req.headers.authorization;

    if (authHeader !== undefined) {
      if (!BEARER_JWT_REGEX.test(String(authHeader).trim())) {
        return res.status(401).json(
          buildError({
            message:
              'Gateway menolak request: format header Authorization harus "Bearer <JWT>" yang valid',
          })
        );
      }
    } else if (isProtectedApiPath(method, path)) {
      return res.status(401).json(
        buildError({
          message:
            'Gateway menolak request: header "Authorization: Bearer <token>" wajib disertakan',
        })
      );
    }

    return next();
  };
}

module.exports = {
  createGatewayGuard,
  isProtectedApiPath,
  BEARER_JWT_REGEX,
};

'use strict';

const { ForbiddenError, UnauthorizedError } = require('../utils/AppError');

const ROLES = Object.freeze({
  ADMIN: 'admin',
  PUSTAKAWAN: 'pustakawan',
  ANGGOTA: 'anggota',
});

/**
 * Middleware RBAC: hanya mengizinkan peran yang tercantum pada `allowedRoles`.
 */
function authorize(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return next(new UnauthorizedError('Autentikasi diperlukan'));
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new ForbiddenError(
          `Akses ditolak: peran '${req.user.role}' tidak memiliki izin untuk aksi ini`
        )
      );
    }

    return next();
  };
}

module.exports = authorize;
module.exports.ROLES = ROLES;

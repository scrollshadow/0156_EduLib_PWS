'use strict';

const { NotFoundError } = require('../utils/AppError');

/**
 * Handler untuk route yang tidak terdaftar -> 404 dengan envelope standar.
 */
function notFound(req, res, next) {
  next(new NotFoundError(`Endpoint ${req.method} ${req.originalUrl} tidak ditemukan`));
}

module.exports = notFound;

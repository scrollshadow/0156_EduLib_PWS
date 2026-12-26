'use strict';

/**
 * Response envelope standar EduLib.
 *
 * Sukses : { success: true,  message, data, meta? }
 * Gagal  : { success: false, message, errors? }
 */

function buildSuccess({ message = 'Berhasil', data = null, meta } = {}) {
  const body = { success: true, message, data };
  if (meta !== undefined && meta !== null) body.meta = meta;
  return body;
}

function buildError({ message = 'Terjadi kesalahan', errors } = {}) {
  const body = { success: false, message };
  if (errors !== undefined && errors !== null) body.errors = errors;
  return body;
}

function success(res, { statusCode = 200, message, data, meta } = {}) {
  return res.status(statusCode).json(buildSuccess({ message, data, meta }));
}

function created(res, { message = 'Data berhasil dibuat', data, meta } = {}) {
  return success(res, { statusCode: 201, message, data, meta });
}

function error(res, { statusCode = 500, message, errors } = {}) {
  return res.status(statusCode).json(buildError({ message, errors }));
}

/**
 * Metadata pagination standar.
 */
function paginationMeta({ page, limit, total }) {
  const totalPages = limit > 0 ? Math.ceil(total / limit) : 0;
  return {
    page,
    limit,
    total,
    totalPages,
    hasNextPage: page < totalPages,
    hasPrevPage: page > 1,
  };
}

module.exports = {
  buildSuccess,
  buildError,
  success,
  created,
  error,
  paginationMeta,
};

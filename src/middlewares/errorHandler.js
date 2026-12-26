'use strict';

const env = require('../config/env');
const { AppError } = require('../utils/AppError');
const { buildError } = require('../utils/response');

/**
 * Menerjemahkan berbagai jenis error (AppError, Sequelize, Joi, Multer, JSON parser, JWT)
 * menjadi { statusCode, message, errors } yang konsisten.
 */
function normalizeError(err) {
  if (err instanceof AppError) {
    return { statusCode: err.statusCode, message: err.message, errors: err.errors };
  }

  // Body JSON rusak (express.json)
  if (err.type === 'entity.parse.failed') {
    return { statusCode: 400, message: 'Format JSON pada body tidak valid' };
  }
  if (err.type === 'entity.too.large') {
    return { statusCode: 413, message: 'Ukuran body request terlalu besar' };
  }

  // Joi (jika lolos tanpa melalui middleware validate)
  if (err.isJoi) {
    return {
      statusCode: 400,
      message: 'Validasi input gagal',
      errors: err.details?.map((d) => ({ field: d.path.join('.'), message: d.message })),
    };
  }

  // Multer (upload file)
  if (err.name === 'MulterError') {
    const messages = {
      LIMIT_FILE_SIZE: `Ukuran file melebihi batas ${env.upload.maxFileSizeMb} MB`,
      LIMIT_UNEXPECTED_FILE: 'Field file tidak dikenali, gunakan field "cover"',
    };
    return { statusCode: 400, message: messages[err.code] || err.message };
  }

  // JWT
  if (err.name === 'TokenExpiredError') {
    return { statusCode: 401, message: 'Token sudah kedaluwarsa' };
  }
  if (err.name === 'JsonWebTokenError' || err.name === 'NotBeforeError') {
    return { statusCode: 401, message: 'Token tidak valid' };
  }

  // Sequelize
  switch (err.name) {
    case 'SequelizeUniqueConstraintError':
      return {
        statusCode: 409,
        message: 'Data sudah terdaftar (melanggar constraint unik)',
        errors: err.errors?.map((e) => ({ field: e.path, message: e.message })),
      };
    case 'SequelizeValidationError':
      return {
        statusCode: 400,
        message: 'Validasi data gagal',
        errors: err.errors?.map((e) => ({ field: e.path, message: e.message })),
      };
    case 'SequelizeForeignKeyConstraintError':
      return {
        statusCode: 409,
        message: 'Operasi melanggar relasi data (foreign key)',
      };
    case 'SequelizeConnectionError':
    case 'SequelizeConnectionRefusedError':
    case 'SequelizeHostNotFoundError':
    case 'SequelizeConnectionTimedOutError':
      return { statusCode: 503, message: 'Database tidak dapat dihubungi' };
    default:
      break;
  }

  return {
    statusCode: err.statusCode || err.status || 500,
    message: err.expose ? err.message : 'Terjadi kesalahan pada server',
  };
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  const { statusCode, message, errors } = normalizeError(err);

  if (statusCode >= 500 && !env.isTest) {
    console.error(`[ERROR] ${req.method} ${req.originalUrl}:`, err);
  }

  const body = buildError({ message, errors });

  // Detail teknis hanya ditampilkan di development untuk mempermudah debugging.
  if (statusCode >= 500 && env.nodeEnv === 'development') {
    body.debug = { name: err.name, detail: err.message };
  }

  res.status(statusCode).json(body);
}

module.exports = errorHandler;
module.exports.normalizeError = normalizeError;

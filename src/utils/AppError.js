'use strict';

/**
 * Custom error classes.
 * Service/middleware cukup `throw new NotFoundError('...')` dan global error handler
 * akan mengubahnya menjadi response envelope dengan status code yang tepat.
 */
class AppError extends Error {
  constructor(message, statusCode = 500, errors = null) {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.errors = errors;
    this.isOperational = true;
    Error.captureStackTrace?.(this, this.constructor);
  }
}

class BadRequestError extends AppError {
  constructor(message = 'Permintaan tidak valid', errors = null) {
    super(message, 400, errors);
  }
}

class ValidationError extends AppError {
  constructor(errors = [], message = 'Validasi input gagal') {
    super(message, 400, errors);
  }
}

class UnauthorizedError extends AppError {
  constructor(message = 'Autentikasi diperlukan') {
    super(message, 401);
  }
}

class ForbiddenError extends AppError {
  constructor(message = 'Anda tidak memiliki akses ke resource ini') {
    super(message, 403);
  }
}

class NotFoundError extends AppError {
  constructor(message = 'Resource tidak ditemukan') {
    super(message, 404);
  }
}

class ConflictError extends AppError {
  constructor(message = 'Data bentrok dengan data yang sudah ada', errors = null) {
    super(message, 409, errors);
  }
}

class TooManyRequestsError extends AppError {
  constructor(message = 'Terlalu banyak permintaan, coba lagi nanti') {
    super(message, 429);
  }
}

class ServiceUnavailableError extends AppError {
  constructor(message = 'Layanan sedang tidak tersedia', errors = null) {
    super(message, 503, errors);
  }
}

module.exports = {
  AppError,
  BadRequestError,
  ValidationError,
  UnauthorizedError,
  ForbiddenError,
  NotFoundError,
  ConflictError,
  TooManyRequestsError,
  ServiceUnavailableError,
};

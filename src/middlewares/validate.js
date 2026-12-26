'use strict';

const { ValidationError } = require('../utils/AppError');

/**
 * Middleware validasi input berbasis Joi untuk body, params, dan query.
 * Kompatibel dengan Express 5 (menggunakan Object.defineProperty untuk req.query).
 */
function validate(schemas = {}) {
  return (req, res, next) => {
    const errors = [];

    for (const target of ['params', 'query', 'body']) {
      const schema = schemas[target];
      if (!schema) continue;

      const { error, value } = schema.validate(req[target], {
        abortEarly: false,
        stripUnknown: true,
        convert: true,
      });

      if (error) {
        for (const detail of error.details) {
          errors.push({
            location: target,
            field: detail.path.join('.') || target,
            message: detail.message.replace(/"/g, ''),
          });
        }
      } else if (target === 'query') {
        Object.defineProperty(req, 'query', {
          value,
          configurable: true,
          writable: true,
          enumerable: true,
        });
      } else {
        req[target] = value;
      }
    }

    if (errors.length > 0) {
      return next(new ValidationError(errors, 'Validasi input gagal'));
    }

    return next();
  };
}

module.exports = validate;

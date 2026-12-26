'use strict';

const multer = require('multer');
const env = require('../config/env');
const { EXTENSION_BY_MIME } = require('../config/storage');
const { BadRequestError } = require('../utils/AppError');

const ALLOWED_MIMES = Object.keys(EXTENSION_BY_MIME);

/**
 * Menggunakan memoryStorage agar kompatibel dengan environment serverless (Vercel)
 * yang tidak menyediakan filesystem tulis permanen.
 */
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: env.upload.maxFileSizeMb * 1024 * 1024,
    files: 1,
  },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED_MIMES.includes(file.mimetype)) {
      return cb(
        new BadRequestError('Format file tidak didukung. Gunakan gambar JPG, PNG, atau WEBP')
      );
    }
    return cb(null, true);
  },
});

const uploadCoverMiddleware = upload.single('cover');

module.exports = uploadCoverMiddleware;
module.exports.ALLOWED_MIMES = ALLOWED_MIMES;

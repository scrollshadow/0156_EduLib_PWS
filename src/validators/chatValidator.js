'use strict';

const Joi = require('joi');

const chatHistoryItemSchema = Joi.object({
  role: Joi.string().valid('user', 'assistant').required(),
  content: Joi.string().trim().min(1).max(1000).required(),
});

const chatRequestSchema = Joi.object({
  message: Joi.string().trim().min(2).max(600).required().messages({
    'string.empty': 'Pesan tidak boleh kosong',
    'string.min': 'Pesan minimal 2 karakter',
    'string.max': 'Pesan maksimal 600 karakter',
    'any.required': 'Pesan wajib diisi',
  }),
  history: Joi.array().items(chatHistoryItemSchema).max(8).default([]),
  available_only: Joi.boolean().default(false),
  limit: Joi.number().integer().min(1).max(5).default(3),
});

module.exports = {
  chatRequestSchema,
};

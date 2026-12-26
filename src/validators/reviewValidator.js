'use strict';

const Joi = require('joi');
const { paginationFields } = require('./commonValidator');

const bookIdParamSchema = Joi.object({
  bookId: Joi.number().integer().positive().required().messages({
    'number.base': 'Parameter bookId harus berupa angka',
  }),
});

const listReviewsQuerySchema = Joi.object({
  ...paginationFields,
  book_id: Joi.number().integer().positive().optional(),
  user_id: Joi.number().integer().positive().optional(),
  min_rating: Joi.number().integer().min(1).max(5).optional(),
  max_rating: Joi.number().integer().min(1).max(5).optional(),
});

const createReviewSchema = Joi.object({
  book_id: Joi.number().integer().positive().required(),
  rating: Joi.number().integer().min(1).max(5).required().messages({
    'number.min': 'Rating minimal 1',
    'number.max': 'Rating maksimal 5',
  }),
  comment: Joi.string().trim().max(1000).allow('', null).optional(),
});

const updateReviewSchema = Joi.object({
  rating: Joi.number().integer().min(1).max(5).optional(),
  comment: Joi.string().trim().max(1000).allow('', null).optional(),
}).min(1);

module.exports = {
  bookIdParamSchema,
  listReviewsQuerySchema,
  createReviewSchema,
  updateReviewSchema,
};

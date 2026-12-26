'use strict';

const Joi = require('joi');
const { paginationFields } = require('./commonValidator');

const listCategoriesQuerySchema = Joi.object({
  ...paginationFields,
});

const createCategorySchema = Joi.object({
  name: Joi.string().trim().min(2).max(100).required(),
  slug: Joi.string()
    .trim()
    .lowercase()
    .pattern(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    .max(120)
    .optional(),
  description: Joi.string().trim().max(1000).allow('', null).optional(),
});

const updateCategorySchema = Joi.object({
  name: Joi.string().trim().min(2).max(100).optional(),
  slug: Joi.string()
    .trim()
    .lowercase()
    .pattern(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    .max(120)
    .optional(),
  description: Joi.string().trim().max(1000).allow('', null).optional(),
}).min(1);

module.exports = {
  listCategoriesQuerySchema,
  createCategorySchema,
  updateCategorySchema,
};

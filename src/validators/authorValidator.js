'use strict';

const Joi = require('joi');
const { paginationFields } = require('./commonValidator');

const listAuthorsQuerySchema = Joi.object({
  ...paginationFields,
  nationality: Joi.string().trim().max(80).allow('').optional(),
});

const createAuthorSchema = Joi.object({
  name: Joi.string().trim().min(2).max(150).required(),
  biography: Joi.string().trim().max(2000).allow('', null).optional(),
  nationality: Joi.string().trim().max(80).allow('', null).optional(),
});

const updateAuthorSchema = Joi.object({
  name: Joi.string().trim().min(2).max(150).optional(),
  biography: Joi.string().trim().max(2000).allow('', null).optional(),
  nationality: Joi.string().trim().max(80).allow('', null).optional(),
}).min(1);

module.exports = {
  listAuthorsQuerySchema,
  createAuthorSchema,
  updateAuthorSchema,
};

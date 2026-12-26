'use strict';

const Joi = require('joi');
const { paginationFields } = require('./commonValidator');

const currentYear = new Date().getFullYear();

const listBooksQuerySchema = Joi.object({
  ...paginationFields,
  author_id: Joi.number().integer().positive().optional(),
  author: Joi.string().trim().max(150).allow('').optional(),
  category_id: Joi.number().integer().positive().optional(),
  category: Joi.string().trim().max(120).allow('').optional(),
  year: Joi.number().integer().min(1000).max(currentYear).optional(),
  available: Joi.boolean().optional(),
});

const createBookSchema = Joi.object({
  isbn: Joi.string().trim().min(5).max(20).required(),
  title: Joi.string().trim().min(1).max(255).required(),
  author_id: Joi.number().integer().positive().required(),
  publisher: Joi.string().trim().max(150).allow('', null).optional(),
  published_year: Joi.number().integer().min(1000).max(currentYear).allow(null).optional(),
  total_copies: Joi.number().integer().min(0).default(1),
  available_copies: Joi.number().integer().min(0).optional(),
  shelf_location: Joi.string().trim().max(50).allow('', null).optional(),
  cover_url: Joi.string().trim().uri().max(500).allow('', null).optional(),
  category_ids: Joi.array().items(Joi.number().integer().positive()).unique().default([]),
});

const updateBookSchema = Joi.object({
  isbn: Joi.string().trim().min(5).max(20).optional(),
  title: Joi.string().trim().min(1).max(255).optional(),
  author_id: Joi.number().integer().positive().optional(),
  publisher: Joi.string().trim().max(150).allow('', null).optional(),
  published_year: Joi.number().integer().min(1000).max(currentYear).allow(null).optional(),
  total_copies: Joi.number().integer().min(0).optional(),
  available_copies: Joi.number().integer().min(0).optional(),
  shelf_location: Joi.string().trim().max(50).allow('', null).optional(),
  cover_url: Joi.string().trim().uri().max(500).allow('', null).optional(),
  category_ids: Joi.array().items(Joi.number().integer().positive()).unique().optional(),
}).min(1);

module.exports = {
  listBooksQuerySchema,
  createBookSchema,
  updateBookSchema,
};

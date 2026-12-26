'use strict';

const Joi = require('joi');
const { paginationFields } = require('./commonValidator');

const listUsersQuerySchema = Joi.object({
  ...paginationFields,
  role: Joi.string().valid('admin', 'pustakawan', 'anggota').optional(),
  is_active: Joi.boolean().optional(),
});

const createUserSchema = Joi.object({
  name: Joi.string().trim().min(2).max(100).required(),
  email: Joi.string().trim().lowercase().email().max(150).required(),
  password: Joi.string().min(8).max(72).required(),
  role: Joi.string().valid('admin', 'pustakawan', 'anggota').default('anggota'),
  member_code: Joi.string().trim().max(30).optional(),
  is_active: Joi.boolean().default(true),
});

const updateUserSchema = Joi.object({
  name: Joi.string().trim().min(2).max(100).optional(),
  email: Joi.string().trim().lowercase().email().max(150).optional(),
  password: Joi.string().min(8).max(72).optional(),
  role: Joi.string().valid('admin', 'pustakawan', 'anggota').optional(),
  member_code: Joi.string().trim().max(30).optional(),
  is_active: Joi.boolean().optional(),
}).min(1);

module.exports = {
  listUsersQuerySchema,
  createUserSchema,
  updateUserSchema,
};

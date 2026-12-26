'use strict';

const Joi = require('joi');
const { paginationFields } = require('./commonValidator');

const dateOnlyPattern = /^\d{4}-\d{2}-\d{2}$/;

const listLoansQuerySchema = Joi.object({
  ...paginationFields,
  status: Joi.string().valid('dipinjam', 'dikembalikan', 'terlambat').optional(),
  user_id: Joi.number().integer().positive().optional(),
  book_id: Joi.number().integer().positive().optional(),
});

const createLoanSchema = Joi.object({
  book_id: Joi.number().integer().positive().required(),
  user_id: Joi.number().integer().positive().optional(),
  loan_date: Joi.string().pattern(dateOnlyPattern).optional().messages({
    'string.pattern.base': 'loan_date harus berformat YYYY-MM-DD',
  }),
  due_date: Joi.string().pattern(dateOnlyPattern).optional().messages({
    'string.pattern.base': 'due_date harus berformat YYYY-MM-DD',
  }),
  notes: Joi.string().trim().max(500).allow('', null).optional(),
});

const updateLoanSchema = Joi.object({
  due_date: Joi.string().pattern(dateOnlyPattern).optional().messages({
    'string.pattern.base': 'due_date harus berformat YYYY-MM-DD',
  }),
  notes: Joi.string().trim().max(500).allow('', null).optional(),
}).min(1);

const returnLoanSchema = Joi.object({
  return_date: Joi.string().pattern(dateOnlyPattern).optional().messages({
    'string.pattern.base': 'return_date harus berformat YYYY-MM-DD',
  }),
  notes: Joi.string().trim().max(500).allow('', null).optional(),
});

module.exports = {
  listLoansQuerySchema,
  createLoanSchema,
  updateLoanSchema,
  returnLoanSchema,
};

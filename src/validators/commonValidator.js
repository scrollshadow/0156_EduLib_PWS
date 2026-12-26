'use strict';

const Joi = require('joi');

const idParamSchema = Joi.object({
  id: Joi.number().integer().positive().required().messages({
    'number.base': 'Parameter id harus berupa angka',
    'number.integer': 'Parameter id harus berupa bilangan bulat',
    'number.positive': 'Parameter id harus bernilai positif',
  }),
});

const paginationFields = {
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(10),
  q: Joi.string().trim().max(150).allow('').optional(),
  sort: Joi.string().trim().max(50).optional(),
  order: Joi.string().valid('asc', 'desc', 'ASC', 'DESC').default('DESC'),
};

const paginationQuerySchema = Joi.object(paginationFields);

module.exports = {
  idParamSchema,
  paginationFields,
  paginationQuerySchema,
};

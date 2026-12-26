'use strict';

const { Op } = require('sequelize');
const db = require('../models');

/**
 * Operator pencarian case-insensitive lintas dialek:
 * PostgreSQL menggunakan Op.iLike, SQLite menggunakan Op.like (case-insensitive untuk ASCII).
 */
function getLikeOp() {
  return db.isPostgres ? Op.iLike : Op.like;
}

function parseSort(sort, order, allowedFields, defaultField = 'created_at', defaultOrder = 'DESC') {
  const field = allowedFields.includes(sort) ? sort : defaultField;
  const dir = String(order || defaultOrder).toUpperCase() === 'ASC' ? 'ASC' : 'DESC';
  return [[field, dir]];
}

module.exports = { getLikeOp, parseSort };

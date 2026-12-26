'use strict';

const { Op } = require('sequelize');
const db = require('../models');
const { getLikeOp, parseSort } = require('../utils/queryHelper');

const { User, Loan } = db;
const ALLOWED_SORT = ['id', 'name', 'email', 'role', 'member_code', 'is_active', 'created_at'];

async function findById(id, options = {}) {
  return User.findByPk(id, options);
}

async function findByEmail(email) {
  return User.findOne({ where: { email: String(email).trim().toLowerCase() } });
}

async function findByEmailWithPassword(email) {
  return User.scope('withPassword').findOne({
    where: { email: String(email).trim().toLowerCase() },
  });
}

async function findByMemberCode(memberCode) {
  return User.findOne({ where: { member_code: memberCode } });
}

async function create(data, options = {}) {
  return User.create(data, options);
}

async function updateById(id, data, options = {}) {
  const user = await User.findByPk(id, options);
  if (!user) return null;
  await user.update(data, options);
  return user;
}

async function deleteById(id, options = {}) {
  const user = await User.findByPk(id, options);
  if (!user) return null;
  await user.destroy(options);
  return user;
}

async function countActiveLoans(userId) {
  return Loan.count({
    where: {
      user_id: userId,
      status: { [Op.in]: ['dipinjam', 'terlambat'] },
    },
  });
}

async function countAllLoans(userId) {
  return Loan.count({ where: { user_id: userId } });
}

async function findAllPaginated({ q, role, is_active, page, limit, offset, sort, order }) {
  const where = {};
  const like = getLikeOp();

  if (q) {
    const term = `%${q.trim()}%`;
    where[Op.or] = [
      { name: { [like]: term } },
      { email: { [like]: term } },
      { member_code: { [like]: term } },
    ];
  }

  if (role) where.role = role;
  if (typeof is_active === 'boolean') where.is_active = is_active;

  const { rows, count } = await User.findAndCountAll({
    where,
    limit,
    offset,
    order: parseSort(sort, order, ALLOWED_SORT),
  });

  return { rows, total: count, page, limit };
}

module.exports = {
  findById,
  findByEmail,
  findByEmailWithPassword,
  findByMemberCode,
  create,
  updateById,
  deleteById,
  countActiveLoans,
  countAllLoans,
  findAllPaginated,
};

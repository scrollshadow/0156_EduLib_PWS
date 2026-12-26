'use strict';

const { Op } = require('sequelize');
const db = require('../models');

const { RefreshToken } = db;

async function create({ user_id, token, expires_at }, options = {}) {
  return RefreshToken.create({ user_id, token, expires_at, is_revoked: false }, options);
}

async function findByTokenHash(tokenHash, options = {}) {
  return RefreshToken.findOne({ where: { token: tokenHash }, ...options });
}

async function revokeById(id, options = {}) {
  return RefreshToken.update({ is_revoked: true }, { where: { id }, ...options });
}

async function revokeByTokenHash(tokenHash, options = {}) {
  const [affected] = await RefreshToken.update(
    { is_revoked: true },
    { where: { token: tokenHash, is_revoked: false }, ...options }
  );
  return affected;
}

async function revokeAllForUser(userId, options = {}) {
  const [affected] = await RefreshToken.update(
    { is_revoked: true },
    { where: { user_id: userId, is_revoked: false }, ...options }
  );
  return affected;
}

async function deleteExpired(beforeDate = new Date()) {
  return RefreshToken.destroy({
    where: {
      expires_at: { [Op.lt]: beforeDate },
    },
  });
}

module.exports = {
  create,
  findByTokenHash,
  revokeById,
  revokeByTokenHash,
  revokeAllForUser,
  deleteExpired,
};

'use strict';

const userService = require('../services/userService');
const { success, created } = require('../utils/response');

async function list(req, res) {
  const { items, meta } = await userService.listUsers(req.query);
  return success(res, {
    message: 'Daftar pengguna berhasil diambil',
    data: items,
    meta,
  });
}

async function detail(req, res) {
  const user = await userService.getUserById(req.params.id);
  return success(res, {
    message: 'Detail pengguna berhasil diambil',
    data: user,
  });
}

async function create(req, res) {
  const user = await userService.createUser(req.body, req.user);
  return created(res, {
    message: 'Pengguna berhasil ditambahkan',
    data: user,
  });
}

async function update(req, res) {
  const user = await userService.updateUser(req.params.id, req.body, req.user);
  return success(res, {
    message: 'Data pengguna berhasil diperbarui',
    data: user,
  });
}

async function remove(req, res) {
  const result = await userService.deleteUser(req.params.id, req.user);
  return success(res, {
    message: 'Pengguna berhasil dihapus',
    data: result,
  });
}

module.exports = { list, detail, create, update, remove };

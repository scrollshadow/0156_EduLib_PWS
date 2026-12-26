'use strict';

const authService = require('../services/authService');
const { success, created } = require('../utils/response');

async function register(req, res) {
  const result = await authService.register(req.body);
  return created(res, {
    message: 'Registrasi berhasil',
    data: result,
  });
}

async function login(req, res) {
  const result = await authService.login(req.body);
  return success(res, {
    message: 'Login berhasil',
    data: result,
  });
}

async function refresh(req, res) {
  const result = await authService.refresh(req.body);
  return success(res, {
    message: 'Token berhasil diperbarui',
    data: result,
  });
}

async function logout(req, res) {
  const result = await authService.logout(req.body);
  return success(res, {
    message: 'Logout berhasil, refresh token telah dicabut',
    data: result,
  });
}

async function me(req, res) {
  const profile = await authService.getProfile(req.user.id);
  return success(res, {
    message: 'Profil pengguna berhasil diambil',
    data: profile,
  });
}

module.exports = {
  register,
  login,
  refresh,
  logout,
  me,
};

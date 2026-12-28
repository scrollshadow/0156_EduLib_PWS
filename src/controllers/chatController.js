'use strict';

const chatService = require('../services/chatService');
const { success } = require('../utils/response');

async function status(req, res) {
  const data = await chatService.getChatStatus();
  return success(res, {
    message: 'Status Asisten AI EduBot berhasil diambil',
    data,
  });
}

async function recommend(req, res) {
  const data = await chatService.recommendBooks(req.body);
  return success(res, {
    message: 'Rekomendasi buku berhasil dibuat',
    data,
  });
}

module.exports = {
  status,
  recommend,
};

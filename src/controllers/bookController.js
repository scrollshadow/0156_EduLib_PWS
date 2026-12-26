'use strict';

const bookService = require('../services/bookService');
const { success, created } = require('../utils/response');

async function list(req, res) {
  const { items, meta } = await bookService.listBooks(req.query);
  return success(res, {
    message: 'Daftar buku berhasil diambil',
    data: items,
    meta,
  });
}

async function detail(req, res) {
  const book = await bookService.getBookById(req.params.id);
  return success(res, {
    message: 'Detail buku berhasil diambil',
    data: book,
  });
}

async function create(req, res) {
  const book = await bookService.createBook(req.body);
  return created(res, {
    message: 'Buku berhasil ditambahkan',
    data: book,
  });
}

async function update(req, res) {
  const book = await bookService.updateBook(req.params.id, req.body);
  return success(res, {
    message: 'Data buku berhasil diperbarui',
    data: book,
  });
}

async function remove(req, res) {
  const result = await bookService.deleteBook(req.params.id);
  return success(res, {
    message: 'Buku berhasil dihapus',
    data: result,
  });
}

async function uploadCover(req, res) {
  const result = await bookService.uploadBookCover(req.params.id, req.file);
  return success(res, {
    message: 'Cover buku berhasil diunggah',
    data: result,
  });
}

module.exports = { list, detail, create, update, remove, uploadCover };

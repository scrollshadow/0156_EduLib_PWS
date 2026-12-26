'use strict';

const authorService = require('../services/authorService');
const { success, created } = require('../utils/response');

async function list(req, res) {
  const { items, meta } = await authorService.listAuthors(req.query);
  return success(res, {
    message: 'Daftar penulis berhasil diambil',
    data: items,
    meta,
  });
}

async function detail(req, res) {
  const author = await authorService.getAuthorById(req.params.id);
  return success(res, {
    message: 'Detail penulis berhasil diambil',
    data: author,
  });
}

async function books(req, res) {
  const { author, books: bookList, meta } = await authorService.getAuthorBooks(
    req.params.id,
    req.query
  );
  return success(res, {
    message: `Daftar buku karya ${author.name} berhasil diambil`,
    data: { author, books: bookList },
    meta,
  });
}

async function create(req, res) {
  const author = await authorService.createAuthor(req.body);
  return created(res, {
    message: 'Penulis berhasil ditambahkan',
    data: author,
  });
}

async function update(req, res) {
  const author = await authorService.updateAuthor(req.params.id, req.body);
  return success(res, {
    message: 'Data penulis berhasil diperbarui',
    data: author,
  });
}

async function remove(req, res) {
  const result = await authorService.deleteAuthor(req.params.id);
  return success(res, {
    message: 'Penulis berhasil dihapus',
    data: result,
  });
}

module.exports = { list, detail, books, create, update, remove };

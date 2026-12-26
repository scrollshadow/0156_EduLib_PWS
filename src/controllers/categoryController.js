'use strict';

const categoryService = require('../services/categoryService');
const { success, created } = require('../utils/response');

async function list(req, res) {
  const { items, meta } = await categoryService.listCategories(req.query);
  return success(res, {
    message: 'Daftar kategori berhasil diambil',
    data: items,
    meta,
  });
}

async function detail(req, res) {
  const category = await categoryService.getCategoryById(req.params.id);
  return success(res, {
    message: 'Detail kategori berhasil diambil',
    data: category,
  });
}

async function books(req, res) {
  const { category, books: bookList, meta } = await categoryService.getCategoryBooks(
    req.params.id,
    req.query
  );
  return success(res, {
    message: `Daftar buku pada kategori ${category.name} berhasil diambil`,
    data: { category, books: bookList },
    meta,
  });
}

async function create(req, res) {
  const category = await categoryService.createCategory(req.body);
  return created(res, {
    message: 'Kategori berhasil ditambahkan',
    data: category,
  });
}

async function update(req, res) {
  const category = await categoryService.updateCategory(req.params.id, req.body);
  return success(res, {
    message: 'Kategori berhasil diperbarui',
    data: category,
  });
}

async function remove(req, res) {
  const result = await categoryService.deleteCategory(req.params.id);
  return success(res, {
    message: 'Kategori berhasil dihapus',
    data: result,
  });
}

module.exports = { list, detail, books, create, update, remove };

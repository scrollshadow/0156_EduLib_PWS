'use strict';

const categoryRepository = require('../repositories/categoryRepository');
const { slugify } = require('../utils/slugify');
const { parsePagination } = require('../utils/pagination');
const { paginationMeta } = require('../utils/response');
const { BadRequestError, ConflictError, NotFoundError } = require('../utils/AppError');

async function listCategories(query = {}) {
  const { page, limit, offset } = parsePagination(query);
  const result = await categoryRepository.findAllPaginated({
    q: query.q,
    page,
    limit,
    offset,
    sort: query.sort,
    order: query.order,
  });

  return {
    items: result.rows,
    meta: paginationMeta({ page, limit, total: result.total }),
  };
}

async function getCategoryById(id) {
  const category = await categoryRepository.findById(id);
  if (!category) {
    throw new NotFoundError(`Kategori dengan ID ${id} tidak ditemukan`);
  }

  const booksCount = await categoryRepository.countBooks(category.id);
  return { ...category.get({ plain: true }), books_count: booksCount };
}

async function getCategoryBooks(id, query = {}) {
  const category = await categoryRepository.findById(id);
  if (!category) {
    throw new NotFoundError(`Kategori dengan ID ${id} tidak ditemukan`);
  }

  const { page, limit, offset } = parsePagination(query);
  const result = await categoryRepository.findBooksByCategoryId(category.id, {
    page,
    limit,
    offset,
  });

  return {
    category: category.get({ plain: true }),
    books: result.rows,
    meta: paginationMeta({ page, limit, total: result.total }),
  };
}

async function createCategory(payload) {
  const slug = payload.slug || slugify(payload.name);
  if (!slug) {
    throw new BadRequestError('Nama kategori harus mengandung huruf atau angka');
  }

  const conflict = await categoryRepository.findByNameOrSlug({ name: payload.name, slug });
  if (conflict) {
    throw new ConflictError('Nama atau slug kategori sudah digunakan');
  }

  return categoryRepository.create({
    name: payload.name,
    slug,
    description: payload.description ?? null,
  });
}

async function updateCategory(id, payload) {
  const existing = await categoryRepository.findById(id);
  if (!existing) {
    throw new NotFoundError(`Kategori dengan ID ${id} tidak ditemukan`);
  }

  const nextName = payload.name ?? existing.name;
  const nextSlug = payload.slug ?? (payload.name ? slugify(payload.name) : existing.slug);

  const conflict = await categoryRepository.findByNameOrSlug({
    name: nextName,
    slug: nextSlug,
    excludeId: existing.id,
  });
  if (conflict) {
    throw new ConflictError('Nama atau slug kategori sudah digunakan');
  }

  return categoryRepository.updateById(id, {
    ...payload,
    slug: nextSlug,
  });
}

async function deleteCategory(id) {
  const existing = await categoryRepository.findById(id);
  if (!existing) {
    throw new NotFoundError(`Kategori dengan ID ${id} tidak ditemukan`);
  }

  const booksCount = await categoryRepository.countBooks(id);
  if (booksCount > 0) {
    throw new ConflictError(
      `Kategori tidak dapat dihapus karena masih digunakan oleh ${booksCount} buku`
    );
  }

  await categoryRepository.deleteById(id);
  return { deleted_id: Number(id) };
}

module.exports = {
  listCategories,
  getCategoryById,
  getCategoryBooks,
  createCategory,
  updateCategory,
  deleteCategory,
};

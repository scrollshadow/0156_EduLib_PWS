'use strict';

const authorRepository = require('../repositories/authorRepository');
const { parsePagination } = require('../utils/pagination');
const { paginationMeta } = require('../utils/response');
const { ConflictError, NotFoundError } = require('../utils/AppError');

async function listAuthors(query = {}) {
  const { page, limit, offset } = parsePagination(query);
  const result = await authorRepository.findAllPaginated({
    q: query.q,
    nationality: query.nationality,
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

async function getAuthorById(id) {
  const author = await authorRepository.findById(id);
  if (!author) {
    throw new NotFoundError(`Penulis dengan ID ${id} tidak ditemukan`);
  }

  const booksCount = await authorRepository.countBooks(author.id);
  return { ...author.get({ plain: true }), books_count: booksCount };
}

async function getAuthorBooks(id, query = {}) {
  const author = await authorRepository.findById(id);
  if (!author) {
    throw new NotFoundError(`Penulis dengan ID ${id} tidak ditemukan`);
  }

  const { page, limit, offset } = parsePagination(query);
  const result = await authorRepository.findBooksByAuthorId(author.id, { page, limit, offset });

  return {
    author: author.get({ plain: true }),
    books: result.rows,
    meta: paginationMeta({ page, limit, total: result.total }),
  };
}

async function createAuthor(payload) {
  return authorRepository.create(payload);
}

async function updateAuthor(id, payload) {
  const updated = await authorRepository.updateById(id, payload);
  if (!updated) {
    throw new NotFoundError(`Penulis dengan ID ${id} tidak ditemukan`);
  }
  return updated;
}

async function deleteAuthor(id) {
  const author = await authorRepository.findById(id);
  if (!author) {
    throw new NotFoundError(`Penulis dengan ID ${id} tidak ditemukan`);
  }

  const booksCount = await authorRepository.countBooks(id);
  if (booksCount > 0) {
    throw new ConflictError(
      `Penulis tidak dapat dihapus karena masih memiliki ${booksCount} buku terdaftar`
    );
  }

  await authorRepository.deleteById(id);
  return { deleted_id: Number(id) };
}

module.exports = {
  listAuthors,
  getAuthorById,
  getAuthorBooks,
  createAuthor,
  updateAuthor,
  deleteAuthor,
};

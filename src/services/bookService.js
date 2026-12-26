'use strict';

const db = require('../models');
const bookRepository = require('../repositories/bookRepository');
const authorRepository = require('../repositories/authorRepository');
const categoryRepository = require('../repositories/categoryRepository');
const storage = require('../config/storage');
const { parsePagination } = require('../utils/pagination');
const { paginationMeta } = require('../utils/response');
const { BadRequestError, ConflictError, NotFoundError } = require('../utils/AppError');

async function validateCategories(categoryIds, options = {}) {
  if (!Array.isArray(categoryIds) || categoryIds.length === 0) return;
  const found = await categoryRepository.findByIds(categoryIds, options);
  if (found.length !== categoryIds.length) {
    const foundIds = new Set(found.map((c) => c.id));
    const missing = categoryIds.filter((cid) => !foundIds.has(cid));
    throw new NotFoundError(`Kategori dengan ID [${missing.join(', ')}] tidak ditemukan`);
  }
}

async function listBooks(query = {}) {
  const { page, limit, offset } = parsePagination(query);
  const result = await bookRepository.findAllPaginated({
    q: query.q,
    author_id: query.author_id,
    author: query.author,
    category_id: query.category_id,
    category: query.category,
    year: query.year,
    available: query.available,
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

async function getBookById(id) {
  const book = await bookRepository.findById(id);
  if (!book) {
    throw new NotFoundError(`Buku dengan ID ${id} tidak ditemukan`);
  }

  const ratingStats = await bookRepository.getRatingStats(book.id);
  return {
    ...book.get({ plain: true }),
    ...ratingStats,
  };
}

async function createBook(payload) {
  const isbnConflict = await bookRepository.findByIsbn(payload.isbn);
  if (isbnConflict) {
    throw new ConflictError(`ISBN '${payload.isbn}' sudah terdaftar`);
  }

  const author = await authorRepository.findById(payload.author_id);
  if (!author) {
    throw new NotFoundError(`Penulis dengan ID ${payload.author_id} tidak ditemukan`);
  }

  const totalCopies = payload.total_copies ?? 1;
  const availableCopies = payload.available_copies ?? totalCopies;
  if (availableCopies > totalCopies) {
    throw new BadRequestError('available_copies tidak boleh melebihi total_copies');
  }

  const categoryIds = payload.category_ids || [];

  return db.sequelize.transaction(async (transaction) => {
    await validateCategories(categoryIds, { transaction });

    const { category_ids: _ignored, ...bookFields } = payload;
    return bookRepository.create(
      {
        ...bookFields,
        total_copies: totalCopies,
        available_copies: availableCopies,
      },
      categoryIds,
      { transaction }
    );
  });
}

async function updateBook(id, payload) {
  const existing = await bookRepository.findByIdRaw(id);
  if (!existing) {
    throw new NotFoundError(`Buku dengan ID ${id} tidak ditemukan`);
  }

  if (payload.isbn && payload.isbn !== existing.isbn) {
    const conflict = await bookRepository.findByIsbn(payload.isbn, existing.id);
    if (conflict) {
      throw new ConflictError(`ISBN '${payload.isbn}' sudah terdaftar pada buku lain`);
    }
  }

  if (payload.author_id && payload.author_id !== existing.author_id) {
    const author = await authorRepository.findById(payload.author_id);
    if (!author) {
      throw new NotFoundError(`Penulis dengan ID ${payload.author_id} tidak ditemukan`);
    }
  }

  const nextTotal = payload.total_copies ?? existing.total_copies;
  const nextAvailable = payload.available_copies ?? existing.available_copies;
  if (nextAvailable > nextTotal) {
    throw new BadRequestError('available_copies tidak boleh melebihi total_copies');
  }

  return db.sequelize.transaction(async (transaction) => {
    if (Array.isArray(payload.category_ids)) {
      await validateCategories(payload.category_ids, { transaction });
    }

    const { category_ids: categoryIds, ...bookFields } = payload;
    return bookRepository.updateById(id, bookFields, categoryIds, { transaction });
  });
}

async function deleteBook(id) {
  const existing = await bookRepository.findByIdRaw(id);
  if (!existing) {
    throw new NotFoundError(`Buku dengan ID ${id} tidak ditemukan`);
  }

  const loansCount = await bookRepository.countLoans(id);
  if (loansCount > 0) {
    throw new ConflictError(
      `Buku tidak dapat dihapus karena memiliki ${loansCount} riwayat peminjaman`
    );
  }

  await bookRepository.deleteById(id);
  return { deleted_id: Number(id) };
}

async function uploadBookCover(id, file) {
  const existing = await bookRepository.findByIdRaw(id);
  if (!existing) {
    throw new NotFoundError(`Buku dengan ID ${id} tidak ditemukan`);
  }

  if (!file || !file.buffer) {
    throw new BadRequestError('File cover wajib diunggah pada field "cover"');
  }

  const uploaded = await storage.uploadBookCover({
    bookId: existing.id,
    buffer: file.buffer,
    mimetype: file.mimetype,
  });

  const updated = await bookRepository.updateById(existing.id, {
    cover_url: uploaded.publicUrl,
  });

  return {
    book: updated,
    upload: uploaded,
  };
}

module.exports = {
  listBooks,
  getBookById,
  createBook,
  updateBook,
  deleteBook,
  uploadBookCover,
};

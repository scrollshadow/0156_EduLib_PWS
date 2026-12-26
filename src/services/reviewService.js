'use strict';

const reviewRepository = require('../repositories/reviewRepository');
const bookRepository = require('../repositories/bookRepository');
const loanRepository = require('../repositories/loanRepository');
const { ROLES } = require('../middlewares/authorize');
const { parsePagination } = require('../utils/pagination');
const { paginationMeta } = require('../utils/response');
const { ConflictError, ForbiddenError, NotFoundError } = require('../utils/AppError');

async function listReviews(query = {}) {
  const { page, limit, offset } = parsePagination(query);
  const result = await reviewRepository.findAllPaginated({
    q: query.q,
    book_id: query.book_id,
    user_id: query.user_id,
    min_rating: query.min_rating,
    max_rating: query.max_rating,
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

async function getReviewById(id) {
  const review = await reviewRepository.findById(id);
  if (!review) {
    throw new NotFoundError(`Ulasan dengan ID ${id} tidak ditemukan`);
  }
  return review;
}

async function getBookRatingSummary(bookId) {
  const book = await bookRepository.findByIdRaw(bookId);
  if (!book) {
    throw new NotFoundError(`Buku dengan ID ${bookId} tidak ditemukan`);
  }

  const summary = await reviewRepository.getBookRatingSummary(book.id);
  return {
    book: { id: book.id, isbn: book.isbn, title: book.title },
    ...summary,
  };
}

async function createReview(payload, currentUser) {
  const book = await bookRepository.findByIdRaw(payload.book_id);
  if (!book) {
    throw new NotFoundError(`Buku dengan ID ${payload.book_id} tidak ditemukan`);
  }

  if (currentUser.role === ROLES.ANGGOTA) {
    const hasBorrowed = await loanRepository.hasUserBorrowedBook(currentUser.id, book.id);
    if (!hasBorrowed) {
      throw new ForbiddenError('Anda hanya dapat mengulas buku yang pernah Anda pinjam');
    }
  }

  const existing = await reviewRepository.findByUserAndBook(currentUser.id, book.id);
  if (existing) {
    throw new ConflictError('Anda sudah memberikan ulasan untuk buku ini');
  }

  const review = await reviewRepository.create({
    user_id: currentUser.id,
    book_id: book.id,
    rating: payload.rating,
    comment: payload.comment ?? null,
  });

  const ratingSummary = await reviewRepository.getBookRatingSummary(book.id);
  return { review, rating_summary: ratingSummary };
}

async function updateReview(id, payload, currentUser) {
  const existing = await reviewRepository.findById(id);
  if (!existing) {
    throw new NotFoundError(`Ulasan dengan ID ${id} tidak ditemukan`);
  }

  if (existing.user_id !== currentUser.id && currentUser.role !== ROLES.ADMIN) {
    throw new ForbiddenError('Anda hanya dapat mengubah ulasan milik Anda sendiri');
  }

  const review = await reviewRepository.updateById(id, payload);
  const ratingSummary = await reviewRepository.getBookRatingSummary(existing.book_id);
  return { review, rating_summary: ratingSummary };
}

async function deleteReview(id, currentUser) {
  const existing = await reviewRepository.findById(id);
  if (!existing) {
    throw new NotFoundError(`Ulasan dengan ID ${id} tidak ditemukan`);
  }

  const isStaff = [ROLES.ADMIN, ROLES.PUSTAKAWAN].includes(currentUser.role);
  if (existing.user_id !== currentUser.id && !isStaff) {
    throw new ForbiddenError('Anda hanya dapat menghapus ulasan milik Anda sendiri');
  }

  await reviewRepository.deleteById(id);
  const ratingSummary = await reviewRepository.getBookRatingSummary(existing.book_id);
  return { deleted_id: Number(id), rating_summary: ratingSummary };
}

module.exports = {
  listReviews,
  getReviewById,
  getBookRatingSummary,
  createReview,
  updateReview,
  deleteReview,
};

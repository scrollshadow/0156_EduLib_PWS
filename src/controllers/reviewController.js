'use strict';

const reviewService = require('../services/reviewService');
const { success, created } = require('../utils/response');

async function list(req, res) {
  const { items, meta } = await reviewService.listReviews(req.query);
  return success(res, {
    message: 'Daftar ulasan berhasil diambil',
    data: items,
    meta,
  });
}

async function detail(req, res) {
  const review = await reviewService.getReviewById(req.params.id);
  return success(res, {
    message: 'Detail ulasan berhasil diambil',
    data: review,
  });
}

async function bookSummary(req, res) {
  const summary = await reviewService.getBookRatingSummary(req.params.bookId);
  return success(res, {
    message: 'Ringkasan rating buku berhasil diambil',
    data: summary,
  });
}

async function create(req, res) {
  const result = await reviewService.createReview(req.body, req.user);
  return created(res, {
    message: 'Ulasan berhasil ditambahkan',
    data: result,
  });
}

async function update(req, res) {
  const result = await reviewService.updateReview(req.params.id, req.body, req.user);
  return success(res, {
    message: 'Ulasan berhasil diperbarui',
    data: result,
  });
}

async function remove(req, res) {
  const result = await reviewService.deleteReview(req.params.id, req.user);
  return success(res, {
    message: 'Ulasan berhasil dihapus',
    data: result,
  });
}

module.exports = { list, detail, bookSummary, create, update, remove };

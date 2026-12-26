'use strict';

const { Op, fn, col } = require('sequelize');
const db = require('../models');
const { getLikeOp, parseSort } = require('../utils/queryHelper');

const { Review, User, Book } = db;
const ALLOWED_SORT = ['id', 'rating', 'created_at', 'updated_at'];

const DEFAULT_INCLUDES = [
  {
    model: User,
    as: 'user',
    attributes: ['id', 'name', 'member_code', 'role'],
  },
  {
    model: Book,
    as: 'book',
    attributes: ['id', 'isbn', 'title'],
  },
];

async function findAllPaginated({
  q,
  book_id,
  user_id,
  min_rating,
  max_rating,
  page,
  limit,
  offset,
  sort,
  order,
}) {
  const like = getLikeOp();
  const andConditions = [];

  if (book_id) andConditions.push({ book_id: Number(book_id) });
  if (user_id) andConditions.push({ user_id: Number(user_id) });

  if (min_rating !== undefined || max_rating !== undefined) {
    const ratingFilter = {};
    if (min_rating !== undefined) ratingFilter[Op.gte] = Number(min_rating);
    if (max_rating !== undefined) ratingFilter[Op.lte] = Number(max_rating);
    andConditions.push({ rating: ratingFilter });
  }

  if (q && q.trim()) {
    const term = `%${q.trim()}%`;
    const [books, users] = await Promise.all([
      Book.findAll({ where: { title: { [like]: term } }, attributes: ['id'] }),
      User.findAll({ where: { name: { [like]: term } }, attributes: ['id'] }),
    ]);

    const orConditions = [{ comment: { [like]: term } }];
    if (books.length > 0) orConditions.push({ book_id: { [Op.in]: books.map((b) => b.id) } });
    if (users.length > 0) orConditions.push({ user_id: { [Op.in]: users.map((u) => u.id) } });
    andConditions.push({ [Op.or]: orConditions });
  }

  const where = andConditions.length > 0 ? { [Op.and]: andConditions } : {};

  const { rows, count } = await Review.findAndCountAll({
    where,
    include: DEFAULT_INCLUDES,
    distinct: true,
    limit,
    offset,
    order: parseSort(sort, order, ALLOWED_SORT),
  });

  return { rows, total: count, page, limit };
}

async function findById(id) {
  return Review.findByPk(id, { include: DEFAULT_INCLUDES });
}

async function findByUserAndBook(userId, bookId) {
  return Review.findOne({ where: { user_id: userId, book_id: bookId } });
}

async function getBookRatingSummary(bookId) {
  const grouped = await Review.findAll({
    where: { book_id: bookId },
    attributes: ['rating', [fn('COUNT', col('id')), 'count']],
    group: ['rating'],
    raw: true,
  });

  const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  let totalReviews = 0;
  let weightedSum = 0;

  for (const row of grouped) {
    const star = Number(row.rating);
    const cnt = Number(row.count);
    if (star >= 1 && star <= 5) {
      distribution[star] = cnt;
      totalReviews += cnt;
      weightedSum += star * cnt;
    }
  }

  const averageRating =
    totalReviews > 0 ? Math.round((weightedSum / totalReviews) * 100) / 100 : null;

  return {
    book_id: Number(bookId),
    total_reviews: totalReviews,
    average_rating: averageRating,
    distribution,
  };
}

async function create(data) {
  const review = await Review.create(data);
  return findById(review.id);
}

async function updateById(id, data) {
  const review = await Review.findByPk(id);
  if (!review) return null;
  await review.update(data);
  return findById(review.id);
}

async function deleteById(id) {
  const review = await Review.findByPk(id);
  if (!review) return null;
  await review.destroy();
  return review;
}

module.exports = {
  findAllPaginated,
  findById,
  findByUserAndBook,
  getBookRatingSummary,
  create,
  updateById,
  deleteById,
};

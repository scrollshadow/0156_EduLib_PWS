'use strict';

const { Op, fn, col } = require('sequelize');
const db = require('../models');
const { getLikeOp, parseSort } = require('../utils/queryHelper');

const { Book, Author, Category, BookCategory, Loan, Review } = db;
const ALLOWED_SORT = [
  'id',
  'title',
  'isbn',
  'published_year',
  'available_copies',
  'total_copies',
  'created_at',
];

const DEFAULT_INCLUDES = [
  {
    model: Author,
    as: 'author',
    attributes: ['id', 'name', 'nationality'],
  },
  {
    model: Category,
    as: 'categories',
    attributes: ['id', 'name', 'slug'],
    through: { attributes: [] },
  },
];

async function findBookIdsByCategoryFilter({ category_id, category }) {
  const like = getLikeOp();
  let categoryIds = [];

  if (category_id) {
    categoryIds = [Number(category_id)];
  } else if (category) {
    const trimmed = String(category).trim();
    const isNumeric = /^\d+$/.test(trimmed);
    const where = isNumeric
      ? { id: Number(trimmed) }
      : {
          [Op.or]: [{ slug: { [like]: trimmed } }, { name: { [like]: `%${trimmed}%` } }],
        };
    const cats = await Category.findAll({ where, attributes: ['id'] });
    categoryIds = cats.map((c) => c.id);
  }

  if (categoryIds.length === 0) return [];

  const pivots = await BookCategory.findAll({
    where: { category_id: { [Op.in]: categoryIds } },
    attributes: ['book_id'],
  });
  return [...new Set(pivots.map((p) => p.book_id))];
}

async function findAllPaginated({
  q,
  author_id,
  author,
  category_id,
  category,
  year,
  available,
  page,
  limit,
  offset,
  sort,
  order,
}) {
  const like = getLikeOp();
  const andConditions = [];

  // Pencarian multi-field: judul, ISBN, penerbit, nama penulis, atau nama/slug kategori
  if (q && q.trim()) {
    const term = `%${q.trim()}%`;

    const [matchingAuthors, matchingCategories] = await Promise.all([
      Author.findAll({ where: { name: { [like]: term } }, attributes: ['id'] }),
      Category.findAll({
        where: { [Op.or]: [{ name: { [like]: term } }, { slug: { [like]: term } }] },
        attributes: ['id'],
      }),
    ]);

    const authorIds = matchingAuthors.map((a) => a.id);
    let categoryBookIds = [];
    if (matchingCategories.length > 0) {
      const pivots = await BookCategory.findAll({
        where: { category_id: { [Op.in]: matchingCategories.map((c) => c.id) } },
        attributes: ['book_id'],
      });
      categoryBookIds = [...new Set(pivots.map((p) => p.book_id))];
    }

    const orConditions = [
      { title: { [like]: term } },
      { isbn: { [like]: term } },
      { publisher: { [like]: term } },
    ];
    if (authorIds.length > 0) {
      orConditions.push({ author_id: { [Op.in]: authorIds } });
    }
    if (categoryBookIds.length > 0) {
      orConditions.push({ id: { [Op.in]: categoryBookIds } });
    }

    andConditions.push({ [Op.or]: orConditions });
  }

  if (author_id) {
    andConditions.push({ author_id: Number(author_id) });
  } else if (author && author.trim()) {
    const trimmed = author.trim();
    if (/^\d+$/.test(trimmed)) {
      andConditions.push({ author_id: Number(trimmed) });
    } else {
      const authors = await Author.findAll({
        where: { name: { [like]: `%${trimmed}%` } },
        attributes: ['id'],
      });
      andConditions.push({ author_id: { [Op.in]: authors.map((a) => a.id) } });
    }
  }

  if (category_id || (category && category.trim())) {
    const bookIds = await findBookIdsByCategoryFilter({ category_id, category });
    andConditions.push({ id: { [Op.in]: bookIds } });
  }

  if (year) {
    andConditions.push({ published_year: Number(year) });
  }

  if (available === true) {
    andConditions.push({ available_copies: { [Op.gt]: 0 } });
  } else if (available === false) {
    andConditions.push({ available_copies: 0 });
  }

  const where = andConditions.length > 0 ? { [Op.and]: andConditions } : {};

  const { rows, count } = await Book.findAndCountAll({
    where,
    include: DEFAULT_INCLUDES,
    distinct: true,
    limit,
    offset,
    order: parseSort(sort, order, ALLOWED_SORT),
  });

  return { rows, total: count, page, limit };
}

async function findById(id, options = {}) {
  return Book.findByPk(id, {
    include: DEFAULT_INCLUDES,
    ...options,
  });
}

async function findByIdRaw(id, options = {}) {
  return Book.findByPk(id, options);
}

async function findByIsbn(isbn, excludeId = null) {
  const where = { isbn };
  if (excludeId) where.id = { [Op.ne]: excludeId };
  return Book.findOne({ where });
}

async function getRatingStats(bookId) {
  const row = await Review.findOne({
    where: { book_id: bookId },
    attributes: [
      [fn('COUNT', col('id')), 'reviews_count'],
      [fn('AVG', col('rating')), 'average_rating'],
    ],
    raw: true,
  });

  const reviewsCount = Number(row?.reviews_count || 0);
  const averageRating =
    reviewsCount > 0 ? Math.round(Number(row.average_rating) * 100) / 100 : null;

  return { reviews_count: reviewsCount, average_rating: averageRating };
}

async function countLoans(bookId) {
  return Loan.count({ where: { book_id: bookId } });
}

async function create(data, categoryIds = [], options = {}) {
  const book = await Book.create(data, options);
  if (categoryIds.length > 0) {
    await book.setCategories(categoryIds, options);
  }
  return findById(book.id, options);
}

async function updateById(id, data, categoryIds, options = {}) {
  const book = await Book.findByPk(id, options);
  if (!book) return null;
  await book.update(data, options);
  if (Array.isArray(categoryIds)) {
    await book.setCategories(categoryIds, options);
  }
  return findById(book.id, options);
}

async function deleteById(id, options = {}) {
  const book = await Book.findByPk(id, options);
  if (!book) return null;
  await book.destroy(options);
  return book;
}

module.exports = {
  findAllPaginated,
  findById,
  findByIdRaw,
  findByIsbn,
  getRatingStats,
  countLoans,
  create,
  updateById,
  deleteById,
};

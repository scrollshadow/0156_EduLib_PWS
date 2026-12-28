'use strict';

const { Op, fn, col } = require('sequelize');
const db = require('../models');

const { Book, Author, Category, Review } = db;

/**
 * Mengambil seluruh katalog buku langsung dari database beserta relasi
 * penulis, kategori, dan agregasi rating ulasan untuk konteks Chatbot AI (RAG).
 */
async function getCatalogForAI({ availableOnly = false, maxBooks = 50 } = {}) {
  const where = availableOnly ? { available_copies: { [Op.gt]: 0 } } : {};

  const [books, ratingRows, categories] = await Promise.all([
    Book.findAll({
      where,
      include: [
        {
          model: Author,
          as: 'author',
          attributes: ['id', 'name', 'nationality', 'biography'],
        },
        {
          model: Category,
          as: 'categories',
          attributes: ['id', 'name', 'slug', 'description'],
          through: { attributes: [] },
        },
      ],
      limit: maxBooks,
      order: [
        ['available_copies', 'DESC'],
        ['created_at', 'DESC'],
      ],
    }),
    Review.findAll({
      attributes: [
        'book_id',
        [fn('COUNT', col('id')), 'reviews_count'],
        [fn('AVG', col('rating')), 'average_rating'],
      ],
      group: ['book_id'],
      raw: true,
    }),
    Category.findAll({
      attributes: ['id', 'name', 'slug'],
      order: [['name', 'ASC']],
      raw: true,
    }),
  ]);

  const ratingByBookId = new Map();
  for (const row of ratingRows) {
    const count = Number(row.reviews_count || 0);
    const avg = count > 0 ? Math.round(Number(row.average_rating) * 100) / 100 : null;
    ratingByBookId.set(Number(row.book_id), {
      reviews_count: count,
      average_rating: avg,
    });
  }

  const enrichedBooks = books.map((book) => {
    const plain = book.get({ plain: true });
    const stats = ratingByBookId.get(plain.id) || { reviews_count: 0, average_rating: null };
    return {
      ...plain,
      reviews_count: stats.reviews_count,
      average_rating: stats.average_rating,
    };
  });

  return {
    books: enrichedBooks,
    categories,
  };
}

module.exports = {
  getCatalogForAI,
};

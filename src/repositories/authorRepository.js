'use strict';

const { Op } = require('sequelize');
const db = require('../models');
const { getLikeOp, parseSort } = require('../utils/queryHelper');

const { Author, Book, Category } = db;
const ALLOWED_SORT = ['id', 'name', 'nationality', 'created_at'];

async function findAllPaginated({ q, nationality, page, limit, offset, sort, order }) {
  const where = {};
  const like = getLikeOp();

  if (q) {
    const term = `%${q.trim()}%`;
    where[Op.or] = [
      { name: { [like]: term } },
      { biography: { [like]: term } },
      { nationality: { [like]: term } },
    ];
  }

  if (nationality) {
    where.nationality = { [like]: `%${nationality.trim()}%` };
  }

  const { rows, count } = await Author.findAndCountAll({
    where,
    limit,
    offset,
    order: parseSort(sort, order, ALLOWED_SORT, 'name', 'ASC'),
  });

  return { rows, total: count, page, limit };
}

async function findById(id) {
  return Author.findByPk(id);
}

async function countBooks(authorId) {
  return Book.count({ where: { author_id: authorId } });
}

async function findBooksByAuthorId(authorId, { page, limit, offset }) {
  const { rows, count } = await Book.findAndCountAll({
    where: { author_id: authorId },
    include: [
      {
        model: Category,
        as: 'categories',
        attributes: ['id', 'name', 'slug'],
        through: { attributes: [] },
      },
    ],
    distinct: true,
    limit,
    offset,
    order: [['title', 'ASC']],
  });

  return { rows, total: count, page, limit };
}

async function create(data) {
  return Author.create(data);
}

async function updateById(id, data) {
  const author = await Author.findByPk(id);
  if (!author) return null;
  await author.update(data);
  return author;
}

async function deleteById(id) {
  const author = await Author.findByPk(id);
  if (!author) return null;
  await author.destroy();
  return author;
}

module.exports = {
  findAllPaginated,
  findById,
  countBooks,
  findBooksByAuthorId,
  create,
  updateById,
  deleteById,
};

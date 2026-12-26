'use strict';

const { Op } = require('sequelize');
const db = require('../models');
const { getLikeOp, parseSort } = require('../utils/queryHelper');

const { Category, Book, Author, BookCategory } = db;
const ALLOWED_SORT = ['id', 'name', 'slug', 'created_at'];

async function findAllPaginated({ q, page, limit, offset, sort, order }) {
  const where = {};
  const like = getLikeOp();

  if (q) {
    const term = `%${q.trim()}%`;
    where[Op.or] = [
      { name: { [like]: term } },
      { slug: { [like]: term } },
      { description: { [like]: term } },
    ];
  }

  const { rows, count } = await Category.findAndCountAll({
    where,
    limit,
    offset,
    order: parseSort(sort, order, ALLOWED_SORT, 'name', 'ASC'),
  });

  return { rows, total: count, page, limit };
}

async function findById(id) {
  return Category.findByPk(id);
}

async function findByNameOrSlug({ name, slug, excludeId = null }) {
  const orConditions = [];
  if (name) orConditions.push({ name });
  if (slug) orConditions.push({ slug });
  if (orConditions.length === 0) return null;

  const where = { [Op.or]: orConditions };
  if (excludeId) where.id = { [Op.ne]: excludeId };

  return Category.findOne({ where });
}

async function findByIds(ids, options = {}) {
  return Category.findAll({
    where: { id: { [Op.in]: ids } },
    ...options,
  });
}

async function countBooks(categoryId) {
  return BookCategory.count({ where: { category_id: categoryId } });
}

async function findBooksByCategoryId(categoryId, { page, limit, offset }) {
  const { rows, count } = await Book.findAndCountAll({
    include: [
      {
        model: Category,
        as: 'categories',
        where: { id: categoryId },
        attributes: ['id', 'name', 'slug'],
        through: { attributes: [] },
      },
      {
        model: Author,
        as: 'author',
        attributes: ['id', 'name', 'nationality'],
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
  return Category.create(data);
}

async function updateById(id, data) {
  const category = await Category.findByPk(id);
  if (!category) return null;
  await category.update(data);
  return category;
}

async function deleteById(id) {
  const category = await Category.findByPk(id);
  if (!category) return null;
  await category.destroy();
  return category;
}

module.exports = {
  findAllPaginated,
  findById,
  findByNameOrSlug,
  findByIds,
  countBooks,
  findBooksByCategoryId,
  create,
  updateById,
  deleteById,
};

'use strict';

const { Op } = require('sequelize');
const db = require('../models');
const { getLikeOp, parseSort } = require('../utils/queryHelper');

const { Loan, Book, User, Author } = db;
const ALLOWED_SORT = ['id', 'loan_date', 'due_date', 'return_date', 'status', 'fine_amount', 'created_at'];

const DEFAULT_INCLUDES = [
  {
    model: User,
    as: 'user',
    attributes: ['id', 'name', 'email', 'member_code', 'role'],
  },
  {
    model: Book,
    as: 'book',
    attributes: ['id', 'isbn', 'title', 'shelf_location', 'available_copies', 'total_copies'],
    include: [
      {
        model: Author,
        as: 'author',
        attributes: ['id', 'name'],
      },
    ],
  },
];

async function syncOverdueStatuses(todayStr) {
  await Loan.update(
    { status: 'terlambat' },
    {
      where: {
        status: 'dipinjam',
        due_date: { [Op.lt]: todayStr },
      },
    }
  );
}

async function findAllPaginated({ q, status, user_id, book_id, page, limit, offset, sort, order }) {
  const like = getLikeOp();
  const andConditions = [];

  if (status) andConditions.push({ status });
  if (user_id) andConditions.push({ user_id: Number(user_id) });
  if (book_id) andConditions.push({ book_id: Number(book_id) });

  if (q && q.trim()) {
    const term = `%${q.trim()}%`;
    const [books, users] = await Promise.all([
      Book.findAll({
        where: { [Op.or]: [{ title: { [like]: term } }, { isbn: { [like]: term } }] },
        attributes: ['id'],
      }),
      User.findAll({
        where: {
          [Op.or]: [
            { name: { [like]: term } },
            { email: { [like]: term } },
            { member_code: { [like]: term } },
          ],
        },
        attributes: ['id'],
      }),
    ]);

    const orConditions = [{ notes: { [like]: term } }];
    if (books.length > 0) orConditions.push({ book_id: { [Op.in]: books.map((b) => b.id) } });
    if (users.length > 0) orConditions.push({ user_id: { [Op.in]: users.map((u) => u.id) } });
    andConditions.push({ [Op.or]: orConditions });
  }

  const where = andConditions.length > 0 ? { [Op.and]: andConditions } : {};

  const { rows, count } = await Loan.findAndCountAll({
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
  return Loan.findByPk(id, {
    include: DEFAULT_INCLUDES,
    ...options,
  });
}

async function findByIdRaw(id, options = {}) {
  return Loan.findByPk(id, options);
}

async function countActiveByUser(userId, options = {}) {
  return Loan.count({
    where: {
      user_id: userId,
      status: { [Op.in]: ['dipinjam', 'terlambat'] },
    },
    ...options,
  });
}

async function findActiveLoanForBook(userId, bookId, options = {}) {
  return Loan.findOne({
    where: {
      user_id: userId,
      book_id: bookId,
      status: { [Op.in]: ['dipinjam', 'terlambat'] },
    },
    ...options,
  });
}

async function hasUserBorrowedBook(userId, bookId) {
  const count = await Loan.count({
    where: { user_id: userId, book_id: bookId },
  });
  return count > 0;
}

async function create(data, options = {}) {
  const loan = await Loan.create(data, options);
  return findById(loan.id, options);
}

async function updateById(id, data, options = {}) {
  const loan = await Loan.findByPk(id, options);
  if (!loan) return null;
  await loan.update(data, options);
  return findById(loan.id, options);
}

async function deleteById(id, options = {}) {
  const loan = await Loan.findByPk(id, options);
  if (!loan) return null;
  await loan.destroy(options);
  return loan;
}

module.exports = {
  syncOverdueStatuses,
  findAllPaginated,
  findById,
  findByIdRaw,
  countActiveByUser,
  findActiveLoanForBook,
  hasUserBorrowedBook,
  create,
  updateById,
  deleteById,
};

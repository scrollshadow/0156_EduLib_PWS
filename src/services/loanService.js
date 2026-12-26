'use strict';

const db = require('../models');
const env = require('../config/env');
const loanRepository = require('../repositories/loanRepository');
const userRepository = require('../repositories/userRepository');
const { ROLES } = require('../middlewares/authorize');
const { parsePagination } = require('../utils/pagination');
const { paginationMeta } = require('../utils/response');
const { toDateOnly, addDays, calculateFine } = require('../utils/fineCalculator');
const {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} = require('../utils/AppError');

const { Book } = db;

function attachEstimatedFine(loanInstance) {
  const plain = loanInstance.get ? loanInstance.get({ plain: true }) : { ...loanInstance };
  if (plain.status === 'terlambat' && !plain.return_date) {
    const { overdueDays, fineAmount } = calculateFine(plain.due_date);
    plain.overdue_days = overdueDays;
    plain.estimated_fine = fineAmount;
  } else {
    plain.overdue_days = 0;
    plain.estimated_fine = plain.fine_amount || 0;
  }
  return plain;
}

async function listLoans(query = {}, currentUser) {
  await loanRepository.syncOverdueStatuses(toDateOnly());

  const { page, limit, offset } = parsePagination(query);
  const effectiveUserId =
    currentUser.role === ROLES.ANGGOTA ? currentUser.id : query.user_id;

  const result = await loanRepository.findAllPaginated({
    q: query.q,
    status: query.status,
    user_id: effectiveUserId,
    book_id: query.book_id,
    page,
    limit,
    offset,
    sort: query.sort,
    order: query.order,
  });

  return {
    items: result.rows.map(attachEstimatedFine),
    meta: paginationMeta({ page, limit, total: result.total }),
  };
}

async function getLoanById(id, currentUser) {
  await loanRepository.syncOverdueStatuses(toDateOnly());

  const loan = await loanRepository.findById(id);
  if (!loan) {
    throw new NotFoundError(`Transaksi peminjaman dengan ID ${id} tidak ditemukan`);
  }

  if (currentUser.role === ROLES.ANGGOTA && loan.user_id !== currentUser.id) {
    throw new ForbiddenError('Anda hanya dapat melihat riwayat peminjaman milik Anda sendiri');
  }

  return attachEstimatedFine(loan);
}

async function createLoan(payload, currentUser) {
  let targetUserId = currentUser.id;
  if (payload.user_id !== undefined) {
    if (currentUser.role === ROLES.ANGGOTA && Number(payload.user_id) !== currentUser.id) {
      throw new ForbiddenError('Anggota hanya dapat mengajukan peminjaman untuk diri sendiri');
    }
    targetUserId = Number(payload.user_id);
  }

  const today = toDateOnly();
  const loanDate = payload.loan_date ? toDateOnly(payload.loan_date) : today;
  const dueDate = payload.due_date
    ? toDateOnly(payload.due_date)
    : addDays(loanDate, env.loan.durationDays);

  if (dueDate < loanDate) {
    throw new BadRequestError('due_date tidak boleh lebih awal dari loan_date');
  }

  const createdLoan = await db.sequelize.transaction(async (transaction) => {
    const targetUser = await userRepository.findById(targetUserId, { transaction });
    if (!targetUser) {
      throw new NotFoundError(`Pengguna dengan ID ${targetUserId} tidak ditemukan`);
    }
    if (!targetUser.is_active) {
      throw new ForbiddenError('Pengguna dalam status nonaktif dan tidak dapat meminjam buku');
    }

    const lockOption = db.isPostgres ? { lock: transaction.LOCK.UPDATE } : {};
    const book = await Book.findByPk(payload.book_id, { transaction, ...lockOption });
    if (!book) {
      throw new NotFoundError(`Buku dengan ID ${payload.book_id} tidak ditemukan`);
    }

    if (book.available_copies <= 0) {
      throw new ConflictError(`Stok buku '${book.title}' sedang habis (available_copies = 0)`);
    }

    const duplicate = await loanRepository.findActiveLoanForBook(targetUserId, book.id, {
      transaction,
    });
    if (duplicate) {
      throw new ConflictError('Pengguna sedang meminjam buku yang sama dan belum mengembalikannya');
    }

    const activeCount = await loanRepository.countActiveByUser(targetUserId, { transaction });
    if (activeCount >= env.loan.maxActive) {
      throw new ConflictError(
        `Batas maksimal peminjaman aktif (${env.loan.maxActive} buku) telah tercapai`
      );
    }

    await book.update({ available_copies: book.available_copies - 1 }, { transaction });

    const initialStatus = dueDate < today ? 'terlambat' : 'dipinjam';

    return loanRepository.create(
      {
        user_id: targetUserId,
        book_id: book.id,
        loan_date: loanDate,
        due_date: dueDate,
        return_date: null,
        status: initialStatus,
        fine_amount: 0,
        notes: payload.notes ?? null,
      },
      { transaction }
    );
  });

  return attachEstimatedFine(createdLoan);
}

async function updateLoan(id, payload) {
  const existing = await loanRepository.findByIdRaw(id);
  if (!existing) {
    throw new NotFoundError(`Transaksi peminjaman dengan ID ${id} tidak ditemukan`);
  }

  const updateFields = {};
  if (payload.notes !== undefined) updateFields.notes = payload.notes;

  if (payload.due_date !== undefined) {
    if (existing.status === 'dikembalikan') {
      throw new ConflictError('Jatuh tempo pinjaman yang sudah dikembalikan tidak dapat diubah');
    }
    const nextDue = toDateOnly(payload.due_date);
    if (nextDue < existing.loan_date) {
      throw new BadRequestError('due_date tidak boleh lebih awal dari loan_date');
    }
    updateFields.due_date = nextDue;
    updateFields.status = nextDue < toDateOnly() ? 'terlambat' : 'dipinjam';
  }

  const updated = await loanRepository.updateById(id, updateFields);
  return attachEstimatedFine(updated);
}

async function returnLoan(id, payload = {}) {
  const result = await db.sequelize.transaction(async (transaction) => {
    const lockOption = db.isPostgres ? { lock: transaction.LOCK.UPDATE } : {};
    const loan = await loanRepository.findByIdRaw(id, { transaction, ...lockOption });
    if (!loan) {
      throw new NotFoundError(`Transaksi peminjaman dengan ID ${id} tidak ditemukan`);
    }

    if (loan.status === 'dikembalikan') {
      throw new ConflictError('Buku pada transaksi ini sudah dikembalikan sebelumnya');
    }

    const returnDate = payload.return_date ? toDateOnly(payload.return_date) : toDateOnly();
    if (returnDate < loan.loan_date) {
      throw new BadRequestError('return_date tidak boleh lebih awal dari loan_date');
    }

    const fine = calculateFine(loan.due_date, returnDate);

    const book = await Book.findByPk(loan.book_id, { transaction, ...lockOption });
    if (book) {
      const nextAvailable = Math.min(book.total_copies, book.available_copies + 1);
      await book.update({ available_copies: nextAvailable }, { transaction });
    }

    const updatedLoan = await loanRepository.updateById(
      loan.id,
      {
        return_date: returnDate,
        status: 'dikembalikan',
        fine_amount: fine.fineAmount,
        notes: payload.notes !== undefined ? payload.notes : loan.notes,
      },
      { transaction }
    );

    return {
      loan: attachEstimatedFine(updatedLoan),
      fine: {
        overdue_days: fine.overdueDays,
        fine_per_day: fine.finePerDay,
        fine_amount: fine.fineAmount,
      },
    };
  });

  return result;
}

async function deleteLoan(id) {
  return db.sequelize.transaction(async (transaction) => {
    const lockOption = db.isPostgres ? { lock: transaction.LOCK.UPDATE } : {};
    const loan = await loanRepository.findByIdRaw(id, { transaction, ...lockOption });
    if (!loan) {
      throw new NotFoundError(`Transaksi peminjaman dengan ID ${id} tidak ditemukan`);
    }

    // Jika pinjaman belum dikembalikan, kembalikan stok buku agar tidak hilang.
    if (loan.status !== 'dikembalikan') {
      const book = await Book.findByPk(loan.book_id, { transaction, ...lockOption });
      if (book) {
        const nextAvailable = Math.min(book.total_copies, book.available_copies + 1);
        await book.update({ available_copies: nextAvailable }, { transaction });
      }
    }

    await loanRepository.deleteById(id, { transaction });
    return { deleted_id: Number(id) };
  });
}

module.exports = {
  listLoans,
  getLoanById,
  createLoan,
  updateLoan,
  returnLoan,
  deleteLoan,
};

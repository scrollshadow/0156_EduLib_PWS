'use strict';

const userRepository = require('../repositories/userRepository');
const refreshTokenRepository = require('../repositories/refreshTokenRepository');
const { ROLES } = require('../middlewares/authorize');
const { hashPassword } = require('../utils/password');
const { generateMemberCode } = require('../utils/memberCode');
const { parsePagination } = require('../utils/pagination');
const { paginationMeta } = require('../utils/response');
const {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} = require('../utils/AppError');

async function listUsers(query = {}) {
  const { page, limit, offset } = parsePagination(query);
  const result = await userRepository.findAllPaginated({
    q: query.q,
    role: query.role,
    is_active: query.is_active,
    page,
    limit,
    offset,
    sort: query.sort,
    order: query.order,
  });

  return {
    items: result.rows.map((u) => u.toSafeObject()),
    meta: paginationMeta({ page, limit, total: result.total }),
  };
}

async function getUserById(id) {
  const user = await userRepository.findById(id);
  if (!user) {
    throw new NotFoundError(`Pengguna dengan ID ${id} tidak ditemukan`);
  }

  const [activeLoansCount, totalLoansCount] = await Promise.all([
    userRepository.countActiveLoans(user.id),
    userRepository.countAllLoans(user.id),
  ]);

  return {
    ...user.toSafeObject(),
    active_loans_count: activeLoansCount,
    total_loans_count: totalLoansCount,
  };
}

async function createUser(payload, currentUser) {
  const targetRole = payload.role || ROLES.ANGGOTA;

  if (currentUser.role === ROLES.PUSTAKAWAN && targetRole !== ROLES.ANGGOTA) {
    throw new ForbiddenError('Pustakawan hanya dapat membuat akun dengan peran "anggota"');
  }

  const emailConflict = await userRepository.findByEmail(payload.email);
  if (emailConflict) {
    throw new ConflictError('Email sudah terdaftar');
  }

  const memberCode = payload.member_code || generateMemberCode(targetRole);
  const codeConflict = await userRepository.findByMemberCode(memberCode);
  if (codeConflict) {
    throw new ConflictError(`member_code '${memberCode}' sudah digunakan`);
  }

  const passwordHash = await hashPassword(payload.password);

  const user = await userRepository.create({
    name: payload.name,
    email: payload.email,
    password_hash: passwordHash,
    role: targetRole,
    member_code: memberCode,
    is_active: payload.is_active ?? true,
  });

  return user.toSafeObject();
}

async function updateUser(id, payload, currentUser) {
  const target = await userRepository.findById(id);
  if (!target) {
    throw new NotFoundError(`Pengguna dengan ID ${id} tidak ditemukan`);
  }

  if (currentUser.role === ROLES.PUSTAKAWAN) {
    if (target.role !== ROLES.ANGGOTA) {
      throw new ForbiddenError('Pustakawan hanya dapat mengubah akun dengan peran "anggota"');
    }
    if (payload.role && payload.role !== ROLES.ANGGOTA) {
      throw new ForbiddenError('Pustakawan tidak dapat mengubah peran pengguna');
    }
  }

  if (Number(id) === currentUser.id && payload.is_active === false) {
    throw new BadRequestError('Anda tidak dapat menonaktifkan akun Anda sendiri');
  }

  if (payload.email && payload.email.toLowerCase() !== target.email) {
    const emailConflict = await userRepository.findByEmail(payload.email);
    if (emailConflict && emailConflict.id !== target.id) {
      throw new ConflictError('Email sudah terdaftar pada pengguna lain');
    }
  }

  if (payload.member_code && payload.member_code !== target.member_code) {
    const codeConflict = await userRepository.findByMemberCode(payload.member_code);
    if (codeConflict && codeConflict.id !== target.id) {
      throw new ConflictError(`member_code '${payload.member_code}' sudah digunakan`);
    }
  }

  const updateData = { ...payload };
  if (payload.password) {
    updateData.password_hash = await hashPassword(payload.password);
    delete updateData.password;
  }

  const updated = await userRepository.updateById(id, updateData);

  // Jika akun dinonaktifkan, cabut seluruh refresh token aktif pengguna tersebut.
  if (payload.is_active === false) {
    await refreshTokenRepository.revokeAllForUser(target.id);
  }

  return updated.toSafeObject();
}

async function deleteUser(id, currentUser) {
  if (Number(id) === currentUser.id) {
    throw new BadRequestError('Anda tidak dapat menghapus akun Anda sendiri');
  }

  const target = await userRepository.findById(id);
  if (!target) {
    throw new NotFoundError(`Pengguna dengan ID ${id} tidak ditemukan`);
  }

  const loansCount = await userRepository.countAllLoans(target.id);
  if (loansCount > 0) {
    throw new ConflictError(
      `Pengguna memiliki ${loansCount} riwayat peminjaman. Nonaktifkan akun (is_active: false) sebagai gantinya`
    );
  }

  await userRepository.deleteById(target.id);
  return { deleted_id: Number(id) };
}

module.exports = {
  listUsers,
  getUserById,
  createUser,
  updateUser,
  deleteUser,
};

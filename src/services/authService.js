'use strict';

const db = require('../models');
const env = require('../config/env');
const userRepository = require('../repositories/userRepository');
const refreshTokenRepository = require('../repositories/refreshTokenRepository');
const { hashPassword, verifyPassword } = require('../utils/password');
const {
  hashToken,
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
  getRefreshExpiryDate,
} = require('../utils/jwt');
const { generateMemberCode } = require('../utils/memberCode');
const {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
} = require('../utils/AppError');

async function issueTokenPair(user, options = {}) {
  const accessToken = generateAccessToken(user);
  const refreshToken = generateRefreshToken(user);
  const expiresAt = getRefreshExpiryDate();

  await refreshTokenRepository.create(
    {
      user_id: user.id,
      token: hashToken(refreshToken),
      expires_at: expiresAt,
    },
    options
  );

  return {
    accessToken,
    refreshToken,
    tokenType: 'Bearer',
    expiresIn: env.jwt.accessExpiresIn,
    refreshExpiresAt: expiresAt.toISOString(),
  };
}

async function register({ name, email, password }) {
  if (!name || !email || !password) {
    throw new BadRequestError('Nama, email, dan password wajib diisi');
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const existing = await userRepository.findByEmail(normalizedEmail);
  if (existing) {
    throw new ConflictError('Email sudah terdaftar');
  }

  const passwordHash = await hashPassword(password);

  const result = await db.sequelize.transaction(async (transaction) => {
    const user = await userRepository.create(
      {
        name: String(name).trim(),
        email: normalizedEmail,
        password_hash: passwordHash,
        role: 'anggota',
        member_code: generateMemberCode('anggota'),
        is_active: true,
      },
      { transaction }
    );

    const tokens = await issueTokenPair(user, { transaction });
    return { user: user.toSafeObject(), tokens };
  });

  return result;
}

async function login({ email, password }) {
  if (!email || !password) {
    throw new BadRequestError('Email dan password wajib diisi');
  }

  const user = await userRepository.findByEmailWithPassword(email);
  if (!user) {
    throw new UnauthorizedError('Email atau password salah');
  }

  const passwordValid = await verifyPassword(password, user.password_hash);
  if (!passwordValid) {
    throw new UnauthorizedError('Email atau password salah');
  }

  if (!user.is_active) {
    throw new ForbiddenError('Akun Anda dinonaktifkan. Hubungi administrator perpustakaan');
  }

  const tokens = await issueTokenPair(user);
  return { user: user.toSafeObject(), tokens };
}

async function refresh({ refreshToken }) {
  if (!refreshToken) {
    throw new BadRequestError('refreshToken wajib diisi');
  }

  let decoded;
  try {
    decoded = verifyRefreshToken(refreshToken);
  } catch {
    throw new UnauthorizedError('Refresh token tidak valid atau sudah kedaluwarsa');
  }

  const tokenHash = hashToken(refreshToken);
  const stored = await refreshTokenRepository.findByTokenHash(tokenHash);

  if (!stored) {
    throw new UnauthorizedError('Refresh token tidak terdaftar');
  }

  // Reuse detection: token yang sudah dicabut dipakai lagi -> cabut semua sesi user ini.
  if (stored.is_revoked) {
    await refreshTokenRepository.revokeAllForUser(stored.user_id);
    throw new UnauthorizedError(
      'Refresh token sudah dicabut. Seluruh sesi Anda direset demi keamanan'
    );
  }

  if (new Date(stored.expires_at) <= new Date()) {
    await refreshTokenRepository.revokeById(stored.id);
    throw new UnauthorizedError('Refresh token sudah kedaluwarsa');
  }

  const user = await userRepository.findById(decoded.sub);
  if (!user) {
    throw new UnauthorizedError('Pengguna tidak ditemukan');
  }
  if (!user.is_active) {
    await refreshTokenRepository.revokeAllForUser(user.id);
    throw new ForbiddenError('Akun Anda dinonaktifkan');
  }

  // Rotasi token secara atomik: cabut token lama dan terbitkan pasangan baru.
  const tokens = await db.sequelize.transaction(async (transaction) => {
    await refreshTokenRepository.revokeById(stored.id, { transaction });
    return issueTokenPair(user, { transaction });
  });

  return { user: user.toSafeObject(), tokens };
}

async function logout({ refreshToken }) {
  if (!refreshToken) {
    throw new BadRequestError('refreshToken wajib diisi');
  }

  const tokenHash = hashToken(refreshToken);
  const affected = await refreshTokenRepository.revokeByTokenHash(tokenHash);

  if (affected === 0) {
    throw new UnauthorizedError('Refresh token tidak ditemukan atau sudah dicabut');
  }

  return { revoked: true };
}

async function getProfile(userId) {
  const user = await userRepository.findById(userId);
  if (!user) {
    throw new NotFoundError('Pengguna tidak ditemukan');
  }

  const activeLoansCount = await userRepository.countActiveLoans(user.id);
  return {
    ...user.toSafeObject(),
    active_loans_count: activeLoansCount,
  };
}

module.exports = {
  register,
  login,
  refresh,
  logout,
  getProfile,
};

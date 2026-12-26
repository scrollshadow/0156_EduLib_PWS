'use strict';

const db = require('../../src/models');
const { hashPassword } = require('../../src/utils/password');
const { generateAccessToken } = require('../../src/utils/jwt');

async function resetAndSeedUsers() {
  await db.sequelize.sync({ force: true });

  const [adminPw, libPw, memPw] = await Promise.all([
    hashPassword('Admin123!'),
    hashPassword('Pustakawan123!'),
    hashPassword('Anggota123!'),
  ]);

  const admin = await db.User.create({
    name: 'Admin Test',
    email: 'admin@edulib.ac.id',
    password_hash: adminPw,
    role: 'admin',
    member_code: 'EDU-2026-ADM001',
    is_active: true,
  });

  const pustakawan = await db.User.create({
    name: 'Pustakawan Test',
    email: 'pustakawan@edulib.ac.id',
    password_hash: libPw,
    role: 'pustakawan',
    member_code: 'EDU-2026-PST001',
    is_active: true,
  });

  const anggota = await db.User.create({
    name: 'Alya Anggota',
    email: 'anggota@edulib.ac.id',
    password_hash: memPw,
    role: 'anggota',
    member_code: 'EDU-2026-AGT001',
    is_active: true,
  });

  const anggota2 = await db.User.create({
    name: 'Budi Anggota',
    email: 'budi@edulib.ac.id',
    password_hash: memPw,
    role: 'anggota',
    member_code: 'EDU-2026-AGT002',
    is_active: true,
  });

  const inactive = await db.User.create({
    name: 'Akun Nonaktif',
    email: 'nonaktif@edulib.ac.id',
    password_hash: memPw,
    role: 'anggota',
    member_code: 'EDU-2026-AGT003',
    is_active: false,
  });

  return {
    users: { admin, pustakawan, anggota, anggota2, inactive },
    tokens: {
      admin: generateAccessToken(admin),
      pustakawan: generateAccessToken(pustakawan),
      anggota: generateAccessToken(anggota),
      anggota2: generateAccessToken(anggota2),
      inactive: generateAccessToken(inactive),
    },
  };
}

module.exports = {
  db,
  resetAndSeedUsers,
};

'use strict';

const bcrypt = require('bcrypt');

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    const now = new Date();
    const rounds = process.env.NODE_ENV === 'test' ? 4 : 10;

    const users = [
      {
        name: 'Administrator EduLib',
        email: 'admin@edulib.ac.id',
        password_hash: await bcrypt.hash('Admin123!', rounds),
        role: 'admin',
        member_code: 'EDU-2026-ADM001',
        is_active: true,
        created_at: now,
        updated_at: now,
      },
      {
        name: 'Siti Rahmawati (Pustakawan)',
        email: 'pustakawan@edulib.ac.id',
        password_hash: await bcrypt.hash('Pustakawan123!', rounds),
        role: 'pustakawan',
        member_code: 'EDU-2026-PST001',
        is_active: true,
        created_at: now,
        updated_at: now,
      },
      {
        name: 'Alya Putri (Mahasiswa)',
        email: 'anggota@edulib.ac.id',
        password_hash: await bcrypt.hash('Anggota123!', rounds),
        role: 'anggota',
        member_code: 'EDU-2026-AGT001',
        is_active: true,
        created_at: now,
        updated_at: now,
      },
      {
        name: 'Budi Santoso (Mahasiswa)',
        email: 'budi@edulib.ac.id',
        password_hash: await bcrypt.hash('Anggota123!', rounds),
        role: 'anggota',
        member_code: 'EDU-2026-AGT002',
        is_active: true,
        created_at: now,
        updated_at: now,
      },
    ];

    await queryInterface.bulkInsert('users', users, {});
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete(
      'users',
      {
        email: [
          'admin@edulib.ac.id',
          'pustakawan@edulib.ac.id',
          'anggota@edulib.ac.id',
          'budi@edulib.ac.id',
        ],
      },
      {}
    );
  },
};

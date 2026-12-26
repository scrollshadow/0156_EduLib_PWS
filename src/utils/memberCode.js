'use strict';

const crypto = require('crypto');

const ROLE_PREFIX = {
  admin: 'ADM',
  pustakawan: 'PST',
  anggota: 'AGT',
};

/**
 * Membuat kode anggota unik, mis. EDU-2026-AGT4F9A2C.
 */
function generateMemberCode(role = 'anggota') {
  const year = new Date().getFullYear();
  const prefix = ROLE_PREFIX[role] || 'AGT';
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `EDU-${year}-${prefix}${rand}`;
}

module.exports = { generateMemberCode };

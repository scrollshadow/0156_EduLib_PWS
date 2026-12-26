'use strict';

const env = require('../config/env');

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Mengonversi Date atau string YYYY-MM-DD menjadi string tanggal ISO YYYY-MM-DD (UTC).
 */
function toDateOnly(input = new Date()) {
  if (typeof input === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input.trim())) {
    return input.trim();
  }
  const d = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(d.getTime())) {
    throw new Error('Format tanggal tidak valid');
  }
  return d.toISOString().slice(0, 10);
}

function parseUtcMidnight(dateInput) {
  const dateOnly = toDateOnly(dateInput);
  const [y, m, d] = dateOnly.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

function addDays(dateInput, days) {
  const ms = parseUtcMidnight(dateInput) + Number(days) * MS_PER_DAY;
  return new Date(ms).toISOString().slice(0, 10);
}

/**
 * Menghitung jumlah hari keterlambatan berdasarkan selisih hari kalender (UTC).
 * Mengembalikan 0 jika tepat waktu atau lebih awal dari jatuh tempo.
 */
function calculateOverdueDays(dueDate, referenceDate = new Date()) {
  const dueMs = parseUtcMidnight(dueDate);
  const refMs = parseUtcMidnight(referenceDate);
  const diffDays = Math.floor((refMs - dueMs) / MS_PER_DAY);
  return diffDays > 0 ? diffDays : 0;
}

/**
 * Menghitung denda keterlambatan = hari_terlambat * tarif_per_hari.
 */
function calculateFine(dueDate, referenceDate = new Date(), finePerDay = env.loan.finePerDay) {
  const rate = Number(finePerDay);
  if (!Number.isFinite(rate) || rate < 0) {
    throw new Error('Tarif denda per hari harus berupa angka non-negatif');
  }
  const overdueDays = calculateOverdueDays(dueDate, referenceDate);
  return {
    overdueDays,
    finePerDay: rate,
    fineAmount: overdueDays * rate,
  };
}

module.exports = {
  MS_PER_DAY,
  toDateOnly,
  addDays,
  calculateOverdueDays,
  calculateFine,
};

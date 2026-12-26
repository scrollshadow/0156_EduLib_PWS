'use strict';

const {
  toDateOnly,
  addDays,
  calculateOverdueDays,
  calculateFine,
} = require('../../src/utils/fineCalculator');

describe('Unit: Fine Calculator (Kalkulator Denda Keterlambatan)', () => {
  test('toDateOnly menormalisasi Date dan string YYYY-MM-DD dengan benar', () => {
    expect(toDateOnly('2026-12-26')).toBe('2026-12-26');
    expect(toDateOnly(new Date('2026-12-26T15:30:00.000Z'))).toBe('2026-12-26');
    expect(() => toDateOnly('not-a-date')).toThrow('Format tanggal tidak valid');
  });

  test('addDays menghitung tanggal jatuh tempo termasuk pergantian bulan/tahun', () => {
    expect(addDays('2026-12-28', 7)).toBe('2027-01-04');
    expect(addDays('2024-02-27', 3)).toBe('2024-03-01'); // tahun kabisat
  });

  test('calculateOverdueDays mengembalikan 0 bila dikembalikan lebih awal atau tepat waktu', () => {
    expect(calculateOverdueDays('2026-12-20', '2026-12-18')).toBe(0);
    expect(calculateOverdueDays('2026-12-20', '2026-12-20')).toBe(0);
  });

  test('calculateOverdueDays menghitung selisih hari keterlambatan dengan tepat', () => {
    expect(calculateOverdueDays('2026-12-20', '2026-12-21')).toBe(1);
    expect(calculateOverdueDays('2026-12-20', '2026-12-25')).toBe(5);
  });

  test('calculateFine menghitung denda dengan tarif default (Rp1.000/hari) dan tarif kustom', () => {
    expect(calculateFine('2026-12-10', '2026-12-10')).toEqual({
      overdueDays: 0,
      finePerDay: 1000,
      fineAmount: 0,
    });

    expect(calculateFine('2026-12-10', '2026-12-14')).toEqual({
      overdueDays: 4,
      finePerDay: 1000,
      fineAmount: 4000,
    });

    expect(calculateFine('2026-12-10', '2026-12-13', 2500)).toEqual({
      overdueDays: 3,
      finePerDay: 2500,
      fineAmount: 7500,
    });
  });

  test('calculateFine melempar error jika tarif negatif', () => {
    expect(() => calculateFine('2026-12-10', '2026-12-12', -500)).toThrow(
      'Tarif denda per hari harus berupa angka non-negatif'
    );
  });
});

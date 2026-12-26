'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    const now = new Date();
    const toDateOnly = (date) => date.toISOString().slice(0, 10);

    const today = new Date();
    const tenDaysAgo = new Date(today.getTime() - 10 * 86400000);
    const threeDaysAgo = new Date(today.getTime() - 3 * 86400000);
    const twoDaysAgo = new Date(today.getTime() - 2 * 86400000);
    const fiveDaysLater = new Date(today.getTime() + 5 * 86400000);

    const [users] = await queryInterface.sequelize.query('SELECT id, email FROM users');
    const [books] = await queryInterface.sequelize.query('SELECT id, isbn FROM books');

    const userId = (email) => users.find((u) => u.email === email).id;
    const bookId = (isbn) => books.find((b) => b.isbn === isbn).id;

    await queryInterface.bulkInsert('loans', [
      {
        user_id: userId('anggota@edulib.ac.id'),
        book_id: bookId('978-0-13-235088-4'),
        loan_date: toDateOnly(tenDaysAgo),
        due_date: toDateOnly(threeDaysAgo),
        return_date: toDateOnly(threeDaysAgo),
        status: 'dikembalikan',
        fine_amount: 0,
        notes: 'Dikembalikan tepat waktu dalam kondisi baik.',
        created_at: now,
        updated_at: now,
      },
      {
        user_id: userId('budi@edulib.ac.id'),
        book_id: bookId('978-602-1514-01-6'),
        loan_date: toDateOnly(twoDaysAgo),
        due_date: toDateOnly(fiveDaysLater),
        return_date: null,
        status: 'dipinjam',
        fine_amount: 0,
        notes: 'Peminjaman reguler mata kuliah Algoritma.',
        created_at: now,
        updated_at: now,
      },
    ]);

    await queryInterface.bulkInsert('reviews', [
      {
        user_id: userId('anggota@edulib.ac.id'),
        book_id: bookId('978-0-13-235088-4'),
        rating: 5,
        comment: 'Sangat membantu memahami praktik menulis kode yang rapi dan mudah dirawat.',
        created_at: now,
        updated_at: now,
      },
      {
        user_id: userId('budi@edulib.ac.id'),
        book_id: bookId('978-602-1514-01-6'),
        rating: 4,
        comment: 'Penjelasan algoritma dasar sangat runtut dengan banyak contoh latihan.',
        created_at: now,
        updated_at: now,
      },
    ]);
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete('reviews', null, {});
    await queryInterface.bulkDelete('loans', null, {});
  },
};

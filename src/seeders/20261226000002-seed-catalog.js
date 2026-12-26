'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    const now = new Date();

    await queryInterface.bulkInsert('authors', [
      {
        name: 'Rinaldi Munir',
        biography: 'Dosen dan penulis buku teks Algoritma, Pemrograman, serta Matematika Diskrit di ITB.',
        nationality: 'Indonesia',
        created_at: now,
        updated_at: now,
      },
      {
        name: 'Abdul Kadir',
        biography: 'Penulis buku pemrograman, basis data, dan teknologi informasi populer di Indonesia.',
        nationality: 'Indonesia',
        created_at: now,
        updated_at: now,
      },
      {
        name: 'Robert C. Martin',
        biography: 'Insinyur perangkat lunak dan penulis Clean Code serta prinsip SOLID.',
        nationality: 'Amerika Serikat',
        created_at: now,
        updated_at: now,
      },
      {
        name: 'Martin Kleppmann',
        biography: 'Peneliti sistem terdistribusi dan penulis Designing Data-Intensive Applications.',
        nationality: 'Inggris',
        created_at: now,
        updated_at: now,
      },
      {
        name: 'Andrea Hirata',
        biography: 'Novelis Indonesia penulis tetralogi Laskar Pelangi bertema pendidikan.',
        nationality: 'Indonesia',
        created_at: now,
        updated_at: now,
      },
    ]);

    await queryInterface.bulkInsert('categories', [
      {
        name: 'Ilmu Komputer',
        slug: 'ilmu-komputer',
        description: 'Algoritma, struktur data, sistem operasi, dan teori komputasi.',
        created_at: now,
        updated_at: now,
      },
      {
        name: 'Rekayasa Perangkat Lunak',
        slug: 'rekayasa-perangkat-lunak',
        description: 'Arsitektur aplikasi, clean code, pengujian, dan DevOps.',
        created_at: now,
        updated_at: now,
      },
      {
        name: 'Basis Data',
        slug: 'basis-data',
        description: 'Desain relasional, SQL, PostgreSQL, dan sistem terdistribusi.',
        created_at: now,
        updated_at: now,
      },
      {
        name: 'Matematika & Sains',
        slug: 'matematika-sains',
        description: 'Matematika diskrit, probabilitas, statistika, dan sains dasar.',
        created_at: now,
        updated_at: now,
      },
      {
        name: 'Sastra Pendidikan',
        slug: 'sastra-pendidikan',
        description: 'Novel dan esai inspiratif seputar dunia pendidikan.',
        created_at: now,
        updated_at: now,
      },
    ]);

    const [authors] = await queryInterface.sequelize.query('SELECT id, name FROM authors');
    const [categories] = await queryInterface.sequelize.query('SELECT id, slug FROM categories');

    const authorId = (name) => authors.find((a) => a.name === name).id;
    const catId = (slug) => categories.find((c) => c.slug === slug).id;

    await queryInterface.bulkInsert('books', [
      {
        isbn: '978-602-1514-01-6',
        title: 'Algoritma dan Pemrograman dalam Bahasa Pascal, C, dan C++',
        author_id: authorId('Rinaldi Munir'),
        publisher: 'Informatika Bandung',
        published_year: 2016,
        total_copies: 5,
        available_copies: 4, // 1 sedang dipinjam di seeder loans
        shelf_location: 'A-01-01',
        cover_url: null,
        created_at: now,
        updated_at: now,
      },
      {
        isbn: '978-602-1514-88-7',
        title: 'Matematika Diskrit (Revisi Ketujuh)',
        author_id: authorId('Rinaldi Munir'),
        publisher: 'Informatika Bandung',
        published_year: 2020,
        total_copies: 4,
        available_copies: 4,
        shelf_location: 'A-01-02',
        cover_url: null,
        created_at: now,
        updated_at: now,
      },
      {
        isbn: '978-979-29-5102-1',
        title: 'Tuntunan Praktis Belajar Database Menggunakan SQL',
        author_id: authorId('Abdul Kadir'),
        publisher: 'Andi Publisher',
        published_year: 2018,
        total_copies: 3,
        available_copies: 3,
        shelf_location: 'B-02-01',
        cover_url: null,
        created_at: now,
        updated_at: now,
      },
      {
        isbn: '978-0-13-235088-4',
        title: 'Clean Code: A Handbook of Agile Software Craftsmanship',
        author_id: authorId('Robert C. Martin'),
        publisher: 'Prentice Hall',
        published_year: 2008,
        total_copies: 3,
        available_copies: 3,
        shelf_location: 'B-01-04',
        cover_url: null,
        created_at: now,
        updated_at: now,
      },
      {
        isbn: '978-1-449-37332-0',
        title: 'Designing Data-Intensive Applications',
        author_id: authorId('Martin Kleppmann'),
        publisher: "O'Reilly Media",
        published_year: 2017,
        total_copies: 2,
        available_copies: 2,
        shelf_location: 'B-02-05',
        cover_url: null,
        created_at: now,
        updated_at: now,
      },
      {
        isbn: '978-979-3062-79-2',
        title: 'Laskar Pelangi',
        author_id: authorId('Andrea Hirata'),
        publisher: 'Bentang Pustaka',
        published_year: 2005,
        total_copies: 4,
        available_copies: 4,
        shelf_location: 'C-03-01',
        cover_url: null,
        created_at: now,
        updated_at: now,
      },
    ]);

    const [books] = await queryInterface.sequelize.query('SELECT id, isbn FROM books');
    const bookId = (isbn) => books.find((b) => b.isbn === isbn).id;

    await queryInterface.bulkInsert('book_categories', [
      { book_id: bookId('978-602-1514-01-6'), category_id: catId('ilmu-komputer') },
      { book_id: bookId('978-602-1514-88-7'), category_id: catId('matematika-sains') },
      { book_id: bookId('978-602-1514-88-7'), category_id: catId('ilmu-komputer') },
      { book_id: bookId('978-979-29-5102-1'), category_id: catId('basis-data') },
      { book_id: bookId('978-0-13-235088-4'), category_id: catId('rekayasa-perangkat-lunak') },
      { book_id: bookId('978-0-13-235088-4'), category_id: catId('ilmu-komputer') },
      { book_id: bookId('978-1-449-37332-0'), category_id: catId('basis-data') },
      { book_id: bookId('978-1-449-37332-0'), category_id: catId('rekayasa-perangkat-lunak') },
      { book_id: bookId('978-979-3062-79-2'), category_id: catId('sastra-pendidikan') },
    ]);
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete('book_categories', null, {});
    await queryInterface.bulkDelete('books', null, {});
    await queryInterface.bulkDelete('categories', null, {});
    await queryInterface.bulkDelete('authors', null, {});
  },
};

'use strict';

const request = require('supertest');
const { createApp } = require('../../src/app');
const { createGatewayApp } = require('../../api/gateway');
const storage = require('../../src/config/storage');
const { db, resetAndSeedUsers } = require('../helpers/testDb');

describe('Integration: 6 Modul CRUDS, Upload Cover, Transaksi Pinjaman, Ulasan, & OpenAPI', () => {
  let app;
  let gateway;
  let seeded;
  let authorId;
  let authorEmptyId;
  let category1Id;
  let category2Id;
  let categoryEmptyId;
  let book1Id;
  let book2Id;
  let loan1Id;
  let review1Id;

  const auth = (role) => ({ Authorization: `Bearer ${seeded.tokens[role]}` });

  beforeAll(async () => {
    app = createApp();
    gateway = createGatewayApp({ backendApp: app });
    seeded = await resetAndSeedUsers();
  });

  afterAll(async () => {
    await db.sequelize.close();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('1. Authors CRUDS (/api/v1/authors)', () => {
    test('Create, List/Search, Detail, Update, & Error 400/404', async () => {
      const c1 = await request(gateway)
        .post('/api/v1/authors')
        .set(auth('pustakawan'))
        .send({
          name: 'Rinaldi Munir',
          biography: 'Dosen dan penulis informatika ITB.',
          nationality: 'Indonesia',
        });
      expect(c1.status).toBe(201);
      authorId = c1.body.data.id;

      const c2 = await request(gateway)
        .post('/api/v1/authors')
        .set(auth('admin'))
        .send({ name: 'Penulis Sementara', nationality: 'Malaysia' });
      expect(c2.status).toBe(201);
      authorEmptyId = c2.body.data.id;

      const search = await request(gateway).get('/api/v1/authors?q=Rinaldi&nationality=Indonesia');
      expect(search.status).toBe(200);
      expect(search.body.data).toHaveLength(1);
      expect(search.body.meta.total).toBe(1);

      const detail = await request(gateway).get(`/api/v1/authors/${authorId}`);
      expect(detail.status).toBe(200);
      expect(detail.body.data.books_count).toBe(0);

      const upd = await request(gateway)
        .put(`/api/v1/authors/${authorId}`)
        .set(auth('pustakawan'))
        .send({ biography: 'Penulis buku teks Algoritma & Matematika Diskrit ITB.' });
      expect(upd.status).toBe(200);
      expect(upd.body.data.biography).toContain('Matematika Diskrit');

      const badId = await request(gateway).get('/api/v1/authors/abc');
      expect(badId.status).toBe(400);

      const notFound = await request(gateway).get('/api/v1/authors/99999');
      expect(notFound.status).toBe(404);
    });
  });

  describe('2. Categories CRUDS (/api/v1/categories)', () => {
    test('Create dengan slug otomatis, cegah duplikasi (409), search, detail, & update', async () => {
      const c1 = await request(gateway)
        .post('/api/v1/categories')
        .set(auth('pustakawan'))
        .send({ name: 'Ilmu Komputer', description: 'Algoritma dan pemrograman.' });
      expect(c1.status).toBe(201);
      expect(c1.body.data.slug).toBe('ilmu-komputer');
      category1Id = c1.body.data.id;

      const c2 = await request(gateway)
        .post('/api/v1/categories')
        .set(auth('pustakawan'))
        .send({ name: 'Basis Data', description: 'SQL dan PostgreSQL.' });
      expect(c2.status).toBe(201);
      category2Id = c2.body.data.id;

      const c3 = await request(gateway)
        .post('/api/v1/categories')
        .set(auth('admin'))
        .send({ name: 'Kategori Kosong' });
      categoryEmptyId = c3.body.data.id;

      const dup = await request(gateway)
        .post('/api/v1/categories')
        .set(auth('pustakawan'))
        .send({ name: 'Ilmu Komputer' });
      expect(dup.status).toBe(409);

      const search = await request(gateway).get('/api/v1/categories?q=basis');
      expect(search.status).toBe(200);
      expect(search.body.data).toHaveLength(1);

      const upd = await request(gateway)
        .put(`/api/v1/categories/${category2Id}`)
        .set(auth('pustakawan'))
        .send({ description: 'Relasional, SQL, dan Supabase PostgreSQL.' });
      expect(upd.status).toBe(200);
    });
  });

  describe('3. Books CRUDS, Multi-Field Search, & Cover Upload (/api/v1/books)', () => {
    test('Create dengan relasi Author + M:N Categories, cek 409 ISBN, & multi-field search', async () => {
      const b1 = await request(gateway)
        .post('/api/v1/books')
        .set(auth('pustakawan'))
        .send({
          isbn: '978-602-1514-01-6',
          title: 'Algoritma dan Pemrograman',
          author_id: authorId,
          publisher: 'Informatika Bandung',
          published_year: 2020,
          total_copies: 2,
          shelf_location: 'A-01-01',
          category_ids: [category1Id, category2Id],
        });
      expect(b1.status).toBe(201);
      expect(b1.body.data.available_copies).toBe(2);
      expect(b1.body.data.categories).toHaveLength(2);
      book1Id = b1.body.data.id;

      const b2 = await request(gateway)
        .post('/api/v1/books')
        .set(auth('pustakawan'))
        .send({
          isbn: '978-602-1514-02-3',
          title: 'Buku Stok Terbatas',
          author_id: authorId,
          published_year: 2024,
          total_copies: 1,
          available_copies: 1,
          category_ids: [category1Id],
        });
      expect(b2.status).toBe(201);
      book2Id = b2.body.data.id;

      // ISBN duplikat -> 409
      const dupIsbn = await request(gateway)
        .post('/api/v1/books')
        .set(auth('pustakawan'))
        .send({ isbn: '978-602-1514-01-6', title: 'Lain', author_id: authorId });
      expect(dupIsbn.status).toBe(409);

      // Penulis/kategori tidak ada -> 404
      const badAuthor = await request(gateway)
        .post('/api/v1/books')
        .set(auth('pustakawan'))
        .send({ isbn: '978-999-1', title: 'X', author_id: 99999 });
      expect(badAuthor.status).toBe(404);

      const badCat = await request(gateway)
        .post('/api/v1/books')
        .set(auth('pustakawan'))
        .send({ isbn: '978-999-2', title: 'X', author_id: authorId, category_ids: [99999] });
      expect(badCat.status).toBe(404);

      // Multi-field search: judul, ISBN, penulis, kategori, tahun, pagination
      const byTitle = await request(gateway).get('/api/v1/books?q=Algoritma');
      const byIsbn = await request(gateway).get('/api/v1/books?q=1514-01-6');
      const byAuthor = await request(gateway).get('/api/v1/books?q=Rinaldi');
      const byCategory = await request(gateway).get('/api/v1/books?category=basis-data');
      const byYear = await request(gateway).get('/api/v1/books?year=2024&available=true');

      expect(byTitle.body.data).toHaveLength(1);
      expect(byIsbn.body.data).toHaveLength(1);
      expect(byAuthor.body.data).toHaveLength(2);
      expect(byCategory.body.data).toHaveLength(1);
      expect(byYear.body.data).toHaveLength(1);

      // Relasi GET /authors/:id/books & GET /categories/:id/books
      const authorBooks = await request(gateway).get(`/api/v1/authors/${authorId}/books`);
      expect(authorBooks.status).toBe(200);
      expect(authorBooks.body.data.books).toHaveLength(2);

      const catBooks = await request(gateway).get(`/api/v1/categories/${category2Id}/books`);
      expect(catBooks.status).toBe(200);
      expect(catBooks.body.data.books).toHaveLength(1);

      // Hapus penulis & kategori yang masih terpakai buku -> 409; yang kosong -> 200
      const delUsedAuthor = await request(gateway)
        .delete(`/api/v1/authors/${authorId}`)
        .set(auth('admin'));
      expect(delUsedAuthor.status).toBe(409);

      const delUsedCat = await request(gateway)
        .delete(`/api/v1/categories/${category1Id}`)
        .set(auth('admin'));
      expect(delUsedCat.status).toBe(409);

      const delEmptyAuthor = await request(gateway)
        .delete(`/api/v1/authors/${authorEmptyId}`)
        .set(auth('admin'));
      expect(delEmptyAuthor.status).toBe(200);

      const delEmptyCat = await request(gateway)
        .delete(`/api/v1/categories/${categoryEmptyId}`)
        .set(auth('admin'));
      expect(delEmptyCat.status).toBe(200);
    });

    test('POST /books/:id/cover memvalidasi file (400), merespons 503 tanpa Supabase, dan 200 saat upload sukses', async () => {
      const noFile = await request(gateway)
        .post(`/api/v1/books/${book1Id}/cover`)
        .set(auth('pustakawan'));
      expect(noFile.status).toBe(400);

      const wrongMime = await request(gateway)
        .post(`/api/v1/books/${book1Id}/cover`)
        .set(auth('pustakawan'))
        .attach('cover', Buffer.from('not-an-image'), {
          filename: 'doc.txt',
          contentType: 'text/plain',
        });
      expect(wrongMime.status).toBe(400);

      const unconfigured = await request(gateway)
        .post(`/api/v1/books/${book1Id}/cover`)
        .set(auth('pustakawan'))
        .attach('cover', Buffer.from([137, 80, 78, 71, 13, 10]), {
          filename: 'cover.png',
          contentType: 'image/png',
        });
      expect(unconfigured.status).toBe(503);

      // Mock Supabase Storage berhasil mengunggah
      jest.spyOn(storage, 'uploadBookCover').mockResolvedValueOnce({
        path: `books/book-${book1Id}.png`,
        publicUrl: `https://example.supabase.co/storage/v1/object/public/book-covers/books/book-${book1Id}.png`,
      });

      const uploaded = await request(gateway)
        .post(`/api/v1/books/${book1Id}/cover`)
        .set(auth('pustakawan'))
        .attach('cover', Buffer.from([137, 80, 78, 71, 13, 10]), {
          filename: 'cover.png',
          contentType: 'image/png',
        });
      expect(uploaded.status).toBe(200);
      expect(uploaded.body.data.book.cover_url).toContain('book-covers');
    });
  });

  describe('4. Loans CRUDS, Transaksi Stok Atomik, & Denda Otomatis (/api/v1/loans)', () => {
    test('Pinjam mengurangi stok, cegah stok habis/duplikat (409), isolasi anggota (403), & kembali hitung denda', async () => {
      // Anggota 1 meminjam book1 (stok 2 -> 1)
      const borrow1 = await request(gateway)
        .post('/api/v1/loans')
        .set(auth('anggota'))
        .send({
          book_id: book1Id,
          loan_date: '2026-12-01',
          due_date: '2026-12-08',
          notes: 'Pinjam untuk praktikum',
        });
      expect(borrow1.status).toBe(201);
      loan1Id = borrow1.body.data.id;

      const bookCheck1 = await request(gateway).get(`/api/v1/books/${book1Id}`);
      expect(bookCheck1.body.data.available_copies).toBe(1);

      // Anggota tidak boleh pinjam atas nama user lain (403)
      const borrowForOther = await request(gateway)
        .post('/api/v1/loans')
        .set(auth('anggota'))
        .send({ book_id: book2Id, user_id: seeded.users.anggota2.id });
      expect(borrowForOther.status).toBe(403);

      // Anggota 1 pinjam buku yang sama lagi saat masih aktif -> 409
      const dupLoan = await request(gateway)
        .post('/api/v1/loans')
        .set(auth('anggota'))
        .send({ book_id: book1Id });
      expect(dupLoan.status).toBe(409);

      // Anggota 1 pinjam book2 (stok 1 -> 0), lalu Anggota 2 gagal karena stok habis (409)
      const borrow2 = await request(gateway)
        .post('/api/v1/loans')
        .set(auth('anggota'))
        .send({ book_id: book2Id });
      expect(borrow2.status).toBe(201);
      const loan2Id = borrow2.body.data.id;

      const outOfStock = await request(gateway)
        .post('/api/v1/loans')
        .set(auth('anggota2'))
        .send({ book_id: book2Id });
      expect(outOfStock.status).toBe(409);

      // Anggota 2 hanya melihat pinjaman sendiri (0) dan 403 saat mengakses detail pinjaman Anggota 1
      const listA2 = await request(gateway).get('/api/v1/loans').set(auth('anggota2'));
      expect(listA2.status).toBe(200);
      expect(listA2.body.data).toHaveLength(0);

      const detailForbidden = await request(gateway)
        .get(`/api/v1/loans/${loan1Id}`)
        .set(auth('anggota2'));
      expect(detailForbidden.status).toBe(403);

      // Pustakawan perpanjang catatan & kembalikan loan1 terlambat 4 hari (denda Rp4.000)
      const extend = await request(gateway)
        .put(`/api/v1/loans/${loan1Id}`)
        .set(auth('pustakawan'))
        .send({ notes: 'Catatan diperbarui pustakawan' });
      expect(extend.status).toBe(200);

      const returned = await request(gateway)
        .patch(`/api/v1/loans/${loan1Id}/return`)
        .set(auth('pustakawan'))
        .send({ return_date: '2026-12-12' });
      expect(returned.status).toBe(200);
      expect(returned.body.data.loan.status).toBe('dikembalikan');
      expect(returned.body.data.fine).toEqual({
        overdue_days: 4,
        fine_per_day: 1000,
        fine_amount: 4000,
      });

      // Stok book1 kembali 2
      const bookAfterRet = await request(gateway).get(`/api/v1/books/${book1Id}`);
      expect(bookAfterRet.body.data.available_copies).toBe(2);

      // Pengembalian ulang -> 409
      const doubleReturn = await request(gateway)
        .patch(`/api/v1/loans/${loan1Id}/return`)
        .set(auth('pustakawan'))
        .send({});
      expect(doubleReturn.status).toBe(409);

      // Buku dengan riwayat pinjaman tidak boleh dihapus (409)
      const delBookWithLoan = await request(gateway)
        .delete(`/api/v1/books/${book1Id}`)
        .set(auth('admin'));
      expect(delBookWithLoan.status).toBe(409);

      // Admin menghapus pinjaman aktif loan2 -> stok book2 otomatis kembali 1
      const delActiveLoan = await request(gateway)
        .delete(`/api/v1/loans/${loan2Id}`)
        .set(auth('admin'));
      expect(delActiveLoan.status).toBe(200);
      const book2AfterDel = await request(gateway).get(`/api/v1/books/${book2Id}`);
      expect(book2AfterDel.body.data.available_copies).toBe(1);
    });
  });

  describe('5. Reviews CRUDS & Average Rating (/api/v1/reviews)', () => {
    test('Hanya peminjam dapat mengulas, cegah duplikat (409), hitung rata-rata rating, & moderasi', async () => {
      // Anggota 2 belum pernah meminjam book1 -> 403
      const neverBorrowed = await request(gateway)
        .post('/api/v1/reviews')
        .set(auth('anggota2'))
        .send({ book_id: book1Id, rating: 5, comment: 'Belum baca' });
      expect(neverBorrowed.status).toBe(403);

      // Anggota 1 pernah meminjam book1 -> 201
      const r1 = await request(gateway)
        .post('/api/v1/reviews')
        .set(auth('anggota'))
        .send({ book_id: book1Id, rating: 5, comment: 'Materi algoritma sangat jelas!' });
      expect(r1.status).toBe(201);
      expect(r1.body.data.rating_summary.average_rating).toBe(5);
      review1Id = r1.body.data.review.id;

      // Duplikat ulasan -> 409
      const dupReview = await request(gateway)
        .post('/api/v1/reviews')
        .set(auth('anggota'))
        .send({ book_id: book1Id, rating: 4 });
      expect(dupReview.status).toBe(409);

      // Rating di luar 1-5 -> 400
      const badRating = await request(gateway)
        .post('/api/v1/reviews')
        .set(auth('admin'))
        .send({ book_id: book1Id, rating: 6 });
      expect(badRating.status).toBe(400);

      // Admin ikut memberi ulasan rating 3 -> rata-rata menjadi 4.0
      const r2 = await request(gateway)
        .post('/api/v1/reviews')
        .set(auth('admin'))
        .send({ book_id: book1Id, rating: 3, comment: 'Cukup baik' });
      expect(r2.status).toBe(201);
      expect(r2.body.data.rating_summary.average_rating).toBe(4);
      expect(r2.body.data.rating_summary.total_reviews).toBe(2);

      // Anggota 2 tidak boleh mengubah atau menghapus ulasan Anggota 1 (403)
      const editForbidden = await request(gateway)
        .put(`/api/v1/reviews/${review1Id}`)
        .set(auth('anggota2'))
        .send({ rating: 1 });
      expect(editForbidden.status).toBe(403);

      // Pemilik memperbarui ulasan -> 200
      const editOk = await request(gateway)
        .put(`/api/v1/reviews/${review1Id}`)
        .set(auth('anggota'))
        .send({ rating: 4, comment: 'Sangat baik untuk mahasiswa semester awal' });
      expect(editOk.status).toBe(200);
      expect(editOk.body.data.rating_summary.average_rating).toBe(3.5);

      // Ringkasan rating publik & detail buku konsisten
      const summary = await request(gateway).get(`/api/v1/reviews/books/${book1Id}/summary`);
      expect(summary.status).toBe(200);
      expect(summary.body.data.average_rating).toBe(3.5);
      expect(summary.body.data.distribution['4']).toBe(1);
      expect(summary.body.data.distribution['3']).toBe(1);

      const bookDetail = await request(gateway).get(`/api/v1/books/${book1Id}`);
      expect(bookDetail.body.data.average_rating).toBe(3.5);
      expect(bookDetail.body.data.reviews_count).toBe(2);

      // Moderasi: Pustakawan dapat menghapus ulasan
      const moderated = await request(gateway)
        .delete(`/api/v1/reviews/${review1Id}`)
        .set(auth('pustakawan'));
      expect(moderated.status).toBe(200);
      expect(moderated.body.data.rating_summary.total_reviews).toBe(1);
    });
  });

  describe('6. Users CRUDS (/api/v1/users)', () => {
    test('List/search, detail dengan statistik pinjaman, create, update, & proteksi hapus user berpinjaman', async () => {
      const list = await request(gateway).get('/api/v1/users?q=Alya&role=anggota').set(auth('admin'));
      expect(list.status).toBe(200);
      expect(list.body.data).toHaveLength(1);

      const detail = await request(gateway)
        .get(`/api/v1/users/${seeded.users.anggota.id}`)
        .set(auth('admin'));
      expect(detail.status).toBe(200);
      expect(detail.body.data.total_loans_count).toBeGreaterThanOrEqual(1);

      // User dengan riwayat pinjaman tidak boleh dihapus (409)
      const delWithLoan = await request(gateway)
        .delete(`/api/v1/users/${seeded.users.anggota.id}`)
        .set(auth('admin'));
      expect(delWithLoan.status).toBe(409);

      // Buat user baru lalu update dan hapus
      const created = await request(gateway)
        .post('/api/v1/users')
        .set(auth('admin'))
        .send({
          name: 'Dedi Pratama',
          email: 'dedi@edulib.ac.id',
          password: 'Password123!',
          role: 'pustakawan',
        });
      expect(created.status).toBe(201);

      const updated = await request(gateway)
        .put(`/api/v1/users/${created.body.data.id}`)
        .set(auth('admin'))
        .send({ name: 'Dedi Pratama S.IP', is_active: false });
      expect(updated.status).toBe(200);
      expect(updated.body.data.is_active).toBe(false);

      const deleted = await request(gateway)
        .delete(`/api/v1/users/${created.body.data.id}`)
        .set(auth('admin'));
      expect(deleted.status).toBe(200);
    });
  });

  describe('7. Swagger/OpenAPI Parity & Error Handling Global', () => {
    test('GET /api-docs dan /openapi.json valid serta semua $ref terdefinisi', async () => {
      const ui = await request(gateway).get('/api-docs');
      expect(ui.status).toBe(200);
      expect(ui.text).toContain('SwaggerUIBundle');

      const specRes = await request(gateway).get('/openapi.json');
      expect(specRes.status).toBe(200);
      const spec = specRes.body;
      expect(spec.openapi).toBe('3.0.3');
      expect(spec.servers[0].url).toBe('/api/v1');

      const opCount = Object.values(spec.paths).reduce(
        (sum, ops) => sum + Object.keys(ops).length,
        0
      );
      expect(opCount).toBe(43);

      const verifyRefs = (node) => {
        if (!node || typeof node !== 'object') return;
        if (node.$ref) {
          const [, , section, name] = node.$ref.split('/');
          expect(spec.components[section]?.[name]).toBeDefined();
        }
        Object.values(node).forEach(verifyRefs);
      };
      verifyRefs(spec);
    });

    test('Route tidak dikenal (404) dan JSON body rusak (400) memakai envelope standar', async () => {
      const nf = await request(gateway).get('/api/v1/tidak-ada');
      expect(nf.status).toBe(404);
      expect(nf.body.success).toBe(false);

      const badJson = await request(gateway)
        .post('/api/v1/auth/login')
        .set('Content-Type', 'application/json')
        .send('{invalid-json');
      expect(badJson.status).toBe(400);
      expect(badJson.body.success).toBe(false);
    });
  });
});

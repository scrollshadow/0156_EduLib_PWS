'use strict';

const request = require('supertest');
const { createApp } = require('../../src/app');
const { createGatewayApp } = require('../../api/gateway');
const aiClient = require('../../src/utils/aiClient');
const { rankCatalogBooks } = require('../../src/services/chatService');
const { db, resetAndSeedUsers } = require('../helpers/testDb');

describe('Integration & Unit: Chatbot AI EduBot (Terhubung ke Database Buku)', () => {
  let app;
  let gateway;
  let seeded;
  let sqlBook;
  let novelBook;
  let outOfStockBook;

  beforeAll(async () => {
    app = createApp();
    gateway = createGatewayApp({ backendApp: app });
    seeded = await resetAndSeedUsers();

    const a1 = await db.Author.create({ name: 'Abdul Kadir', nationality: 'Indonesia' });
    const a2 = await db.Author.create({ name: 'Andrea Hirata', nationality: 'Indonesia' });
    const a3 = await db.Author.create({ name: 'Robert C. Martin', nationality: 'Amerika Serikat' });

    const catDb = await db.Category.create({
      name: 'Basis Data',
      slug: 'basis-data',
      description: 'SQL, PostgreSQL, dan perancangan basis data.',
    });
    const catNovel = await db.Category.create({
      name: 'Sastra Pendidikan',
      slug: 'sastra-pendidikan',
      description: 'Novel inspiratif bertema pendidikan.',
    });
    const catRpl = await db.Category.create({
      name: 'Rekayasa Perangkat Lunak',
      slug: 'rekayasa-perangkat-lunak',
      description: 'Clean code dan arsitektur software.',
    });

    sqlBook = await db.Book.create({
      isbn: '978-979-29-5102-1',
      title: 'Tuntunan Praktis Belajar Database Menggunakan SQL',
      author_id: a1.id,
      publisher: 'Andi Publisher',
      published_year: 2018,
      total_copies: 3,
      available_copies: 3,
      shelf_location: 'B-02-01',
    });
    await sqlBook.setCategories([catDb]);

    novelBook = await db.Book.create({
      isbn: '978-979-3062-79-2',
      title: 'Laskar Pelangi',
      author_id: a2.id,
      publisher: 'Bentang Pustaka',
      published_year: 2005,
      total_copies: 4,
      available_copies: 4,
      shelf_location: 'C-03-01',
    });
    await novelBook.setCategories([catNovel]);

    outOfStockBook = await db.Book.create({
      isbn: '978-0-13-235088-4',
      title: 'Clean Code',
      author_id: a3.id,
      publisher: 'Prentice Hall',
      published_year: 2008,
      total_copies: 2,
      available_copies: 0,
      shelf_location: 'B-01-04',
    });
    await outOfStockBook.setCategories([catRpl]);

    await db.Review.create({
      user_id: seeded.users.anggota.id,
      book_id: novelBook.id,
      rating: 5,
      comment: 'Sangat menginspirasi!',
    });
  });

  afterAll(async () => {
    await db.sequelize.close();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('GET /api/v1/chat/status mengembalikan mode aktif dan statistik katalog live', async () => {
    const res = await request(gateway).get('/api/v1/chat/status');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.assistant).toBe('EduBot');
    expect(res.body.data.mode).toBe('smart-local');
    expect(res.body.data.catalog_stats.total_books).toBe(3);
    expect(res.body.data.catalog_stats.available_books).toBe(2);
    expect(res.body.data.suggestions.length).toBeGreaterThanOrEqual(3);
  });

  test('POST /api/v1/chat merekomendasikan buku database yang cocok dari DB live (tanpa login)', async () => {
    const res = await request(gateway).post('/api/v1/chat').send({
      message: 'Rekomendasikan buku belajar database dan SQL untuk pemula',
      limit: 2,
    });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.catalog_checked).toBe(3);
    expect(res.body.data.recommended_books[0].id).toBe(sqlBook.id);
    expect(res.body.data.reply).toContain('SQL');
  });

  test('POST /api/v1/chat memahami permintaan novel santai dan menyertakan rating dari DB', async () => {
    const res = await request(gateway).post('/api/v1/chat').send({
      message: 'Ada novel cerita santai yang inspiratif?',
      limit: 2,
    });

    expect(res.status).toBe(200);
    expect(res.body.data.recommended_books[0].id).toBe(novelBook.id);
    expect(res.body.data.recommended_books[0].average_rating).toBe(5);
  });

  test('POST /api/v1/chat dengan available_only=true menyaring buku yang stoknya habis', async () => {
    const res = await request(gateway).post('/api/v1/chat').send({
      message: 'Rekomendasi buku clean code yang tersedia',
      available_only: true,
      limit: 3,
    });

    expect(res.status).toBe(200);
    const ids = res.body.data.recommended_books.map((b) => b.id);
    expect(ids).not.toContain(outOfStockBook.id);
  });

  test('POST /api/v1/chat menggunakan Gemini LLM saat aktif dan memfilter ID halusinasi', async () => {
    jest.spyOn(aiClient, 'getActiveProvider').mockReturnValue({
      mode: 'gemini',
      model: 'gemini-2.5-flash',
      llmEnabled: true,
    });
    jest.spyOn(aiClient, 'generateBookAdvice').mockResolvedValueOnce({
      mode: 'gemini',
      model: 'gemini-2.5-flash',
      reply: 'Saya sarankan buku Belajar Database Menggunakan SQL untuk memahami dasar SQL.',
      bookIds: [sqlBook.id, 999999], // 999999 adalah ID halusinasi -> wajib disaring
    });

    const res = await request(gateway).post('/api/v1/chat').send({
      message: 'Saya mau belajar SQL',
    });

    expect(res.status).toBe(200);
    expect(res.body.data.mode).toBe('gemini');
    expect(res.body.data.fallback_used).toBe(false);
    expect(res.body.data.recommended_books).toHaveLength(1);
    expect(res.body.data.recommended_books[0].id).toBe(sqlBook.id);
  });

  test('POST /api/v1/chat otomatis fallback ke smart-local jika LLM eksternal error', async () => {
    jest.spyOn(aiClient, 'getActiveProvider').mockReturnValue({
      mode: 'gemini',
      model: 'gemini-2.5-flash',
      llmEnabled: true,
    });
    jest.spyOn(aiClient, 'generateBookAdvice').mockRejectedValueOnce(new Error('Quota exceeded'));

    const res = await request(gateway).post('/api/v1/chat').send({
      message: 'Saran buku SQL',
    });

    expect(res.status).toBe(200);
    expect(res.body.data.mode).toBe('smart-local');
    expect(res.body.data.fallback_used).toBe(true);
    expect(res.body.data.recommended_books[0].id).toBe(sqlBook.id);
  });

  test('POST /api/v1/chat menolak input tidak valid (400) dan mendukung rate limiting (429)', async () => {
    const empty = await request(gateway).post('/api/v1/chat').send({ message: '' });
    expect(empty.status).toBe(400);

    const badLimit = await request(gateway).post('/api/v1/chat').send({
      message: 'Cari buku bagus',
      limit: 50,
    });
    expect(badLimit.status).toBe(400);

    const limitedApp = createApp({ chatRateLimit: { windowMs: 60000, max: 2 } });
    const r1 = await request(limitedApp).post('/api/v1/chat').send({ message: 'Buku SQL' });
    const r2 = await request(limitedApp).post('/api/v1/chat').send({ message: 'Buku SQL' });
    const r3 = await request(limitedApp).post('/api/v1/chat').send({ message: 'Buku SQL' });

    expect(r1.status).toBe(200);
    expect(r2.status).toBe(200);
    expect(r3.status).toBe(429);
  });

  test('Unit: parseJsonReply & rankCatalogBooks bekerja konsisten', () => {
    expect(aiClient.parseJsonReply('```json\n{"reply":"Halo","book_ids":[1,2]}\n```')).toEqual({
      reply: 'Halo',
      bookIds: [1, 2],
    });
    expect(aiClient.parseJsonReply('Teks biasa tanpa json')).toEqual({
      reply: 'Teks biasa tanpa json',
      bookIds: [],
    });

    const ranked = rankCatalogBooks(
      [
        {
          id: 1,
          title: 'Matematika Diskrit',
          available_copies: 2,
          average_rating: 4.5,
          author: { name: 'Rinaldi' },
          categories: [{ name: 'Matematika & Sains', slug: 'matematika-sains' }],
        },
        {
          id: 2,
          title: 'Laskar Pelangi',
          available_copies: 3,
          average_rating: 4.8,
          author: { name: 'Andrea' },
          categories: [{ name: 'Sastra Pendidikan', slug: 'sastra-pendidikan' }],
        },
      ],
      'Saya butuh buku logika dan matematika diskrit'
    );
    expect(ranked.scored[0].book.id).toBe(1);
  });
});

'use strict';

const authorRepository = require('../../src/repositories/authorRepository');
const categoryRepository = require('../../src/repositories/categoryRepository');
const bookRepository = require('../../src/repositories/bookRepository');
const storage = require('../../src/config/storage');
const authorService = require('../../src/services/authorService');
const categoryService = require('../../src/services/categoryService');
const bookService = require('../../src/services/bookService');
const { isProtectedApiPath, BEARER_JWT_REGEX } = require('../../src/middlewares/gatewayGuard');

describe('Unit: Service Layer & Gateway Guard', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('authorService', () => {
    test('getAuthorById melempar NotFoundError jika penulis tidak ada', async () => {
      jest.spyOn(authorRepository, 'findById').mockResolvedValue(null);
      await expect(authorService.getAuthorById(999)).rejects.toMatchObject({ statusCode: 404 });
    });

    test('deleteAuthor menolak penghapusan (409) jika penulis masih memiliki buku', async () => {
      jest.spyOn(authorRepository, 'findById').mockResolvedValue({ id: 1, name: 'Rinaldi' });
      jest.spyOn(authorRepository, 'countBooks').mockResolvedValue(2);

      await expect(authorService.deleteAuthor(1)).rejects.toMatchObject({ statusCode: 409 });
    });

    test('deleteAuthor menghapus penulis jika tidak memiliki buku', async () => {
      jest.spyOn(authorRepository, 'findById').mockResolvedValue({ id: 5, name: 'Baru' });
      jest.spyOn(authorRepository, 'countBooks').mockResolvedValue(0);
      const delSpy = jest.spyOn(authorRepository, 'deleteById').mockResolvedValue({ id: 5 });

      const result = await authorService.deleteAuthor(5);
      expect(result).toEqual({ deleted_id: 5 });
      expect(delSpy).toHaveBeenCalledWith(5);
    });
  });

  describe('categoryService', () => {
    test('createCategory membuat slug otomatis dan menolak duplikasi (409)', async () => {
      jest.spyOn(categoryRepository, 'findByNameOrSlug').mockResolvedValueOnce(null);
      const createSpy = jest.spyOn(categoryRepository, 'create').mockResolvedValue({
        id: 1,
        name: 'Ilmu Data',
        slug: 'ilmu-data',
      });

      const created = await categoryService.createCategory({ name: 'Ilmu Data' });
      expect(created.slug).toBe('ilmu-data');
      expect(createSpy).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'Ilmu Data', slug: 'ilmu-data' })
      );

      jest.spyOn(categoryRepository, 'findByNameOrSlug').mockResolvedValueOnce({ id: 1 });
      await expect(categoryService.createCategory({ name: 'Ilmu Data' })).rejects.toMatchObject({
        statusCode: 409,
      });
    });

    test('deleteCategory menolak penghapusan (409) bila kategori masih dipakai buku', async () => {
      jest.spyOn(categoryRepository, 'findById').mockResolvedValue({ id: 2, name: 'Basis Data' });
      jest.spyOn(categoryRepository, 'countBooks').mockResolvedValue(3);

      await expect(categoryService.deleteCategory(2)).rejects.toMatchObject({ statusCode: 409 });
    });
  });

  describe('bookService', () => {
    test('createBook menolak ISBN duplikat (409) dan available_copies > total_copies (400)', async () => {
      jest.spyOn(bookRepository, 'findByIsbn').mockResolvedValueOnce({ id: 1, isbn: '978-1' });
      await expect(
        bookService.createBook({ isbn: '978-1', title: 'X', author_id: 1 })
      ).rejects.toMatchObject({ statusCode: 409 });

      jest.spyOn(bookRepository, 'findByIsbn').mockResolvedValueOnce(null);
      jest.spyOn(authorRepository, 'findById').mockResolvedValueOnce({ id: 1 });
      await expect(
        bookService.createBook({
          isbn: '978-2',
          title: 'Y',
          author_id: 1,
          total_copies: 2,
          available_copies: 5,
        })
      ).rejects.toMatchObject({ statusCode: 400 });
    });

    test('uploadBookCover memperbarui cover_url ketika upload ke storage sukses', async () => {
      jest.spyOn(bookRepository, 'findByIdRaw').mockResolvedValue({ id: 7, title: 'Clean Code' });
      jest.spyOn(storage, 'uploadBookCover').mockResolvedValue({
        path: 'books/book-7.png',
        publicUrl: 'https://demo.supabase.co/storage/v1/object/public/book-covers/books/book-7.png',
      });
      const updateSpy = jest.spyOn(bookRepository, 'updateById').mockResolvedValue({
        id: 7,
        cover_url: 'https://demo.supabase.co/storage/v1/object/public/book-covers/books/book-7.png',
      });

      const res = await bookService.uploadBookCover(7, {
        buffer: Buffer.from([137, 80, 78, 71]),
        mimetype: 'image/png',
      });

      expect(res.upload.publicUrl).toContain('book-covers/books/book-7.png');
      expect(updateSpy).toHaveBeenCalledWith(7, { cover_url: res.upload.publicUrl });
    });
  });

  describe('gatewayGuard helpers', () => {
    test('isProtectedApiPath membedakan endpoint publik dan terproteksi secara akurat', () => {
      expect(isProtectedApiPath('GET', '/api/v1/health')).toBe(false);
      expect(isProtectedApiPath('GET', '/api/v1/books')).toBe(false);
      expect(isProtectedApiPath('POST', '/api/v1/auth/login')).toBe(false);
      expect(isProtectedApiPath('POST', '/api/v1/auth/register')).toBe(false);
      expect(isProtectedApiPath('GET', '/api/v1/auth/me')).toBe(true);
      expect(isProtectedApiPath('GET', '/api/v1/loans')).toBe(true);
      expect(isProtectedApiPath('GET', '/api/v1/users')).toBe(true);
      expect(isProtectedApiPath('POST', '/api/v1/books')).toBe(true);
      expect(isProtectedApiPath('DELETE', '/api/v1/authors/1')).toBe(true);
    });

    test('BEARER_JWT_REGEX hanya meloloskan format Bearer header.payload.signature', () => {
      expect(BEARER_JWT_REGEX.test('Bearer aaa.bbb.ccc')).toBe(true);
      expect(BEARER_JWT_REGEX.test('Basic aaa.bbb.ccc')).toBe(false);
      expect(BEARER_JWT_REGEX.test('Bearer only-one-part')).toBe(false);
      expect(BEARER_JWT_REGEX.test('Bearer ')).toBe(false);
    });
  });
});

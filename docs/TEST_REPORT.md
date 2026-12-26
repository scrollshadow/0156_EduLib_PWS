# Laporan Pengujian Otomatis (Test & Coverage Report) — EduLib

Dokumen ini merupakan bukti pelaksanaan pengujian otomatis (**CPMK 5**) menggunakan **Jest** dan **Supertest** pada proyek `0156_EduLib_PWS`.

## 1. Ringkasan Eksekusi

Perintah yang dijalankan:
```bash
npm test -- --coverage
```

| Metrik | Hasil |
| --- | --- |
| Test Framework | Jest `29.7.0` + Supertest `7.3.2` |
| Database Pengujian | SQLite in-memory (`NODE_ENV=test`, terisolasi per suite) |
| Test Suites | **5 passed / 5 total (100%)** |
| Total Test Cases | **47 passed / 47 total (100%)** |
| Waktu Eksekusi | `~4.8 detik` |
| Statements Coverage | **84.73%** (`1332 / 1572`) |
| Lines Coverage | **86.65%** (`1312 / 1514`) |
| Functions Coverage | **88.63%** (`234 / 264`) |
| Branches Coverage | **61.16%** (`493 / 806`) |

## 2. Rincian Coverage per Lapisan Arsitektur

| Lapisan / Folder | % Stmts | % Branch | % Funcs | % Lines |
| --- | ---: | ---: | ---: | ---: |
| `api/` (`gateway.js`) | 93.75% | 78.94% | 75.00% | 93.75% |
| `src/validators/` (seluruh skema Joi) | 100.00% | 100.00% | 100.00% | 100.00% |
| `src/routes/` (seluruh 8 router) | 100.00% | 100.00% | 100.00% | 100.00% |
| `src/utils/` (`jwt`, `password`, `fineCalculator`, dll.) | 97.32% | 64.36% | 93.93% | 98.11% |
| `src/models/` (8 model & asosiasi) | 93.42% | 50.00% | 100.00% | 93.33% |
| `src/controllers/` (7 controller) | 90.09% | 100.00% | 90.00% | 90.09% |
| `src/middlewares/` (`authenticate`, `authorize`, `gatewayGuard`, `rateLimiter`, `validate`, `uploadCover`, `errorHandler`) | 89.37% | 78.26% | 86.95% | 89.10% |
| `src/services/` (business logic & transaksi) | 78.63% | 58.44% | 88.67% | 78.88% |
| `src/config/` (`env`, `database`, `db`, `storage`, `swagger`) | 74.74% | 66.66% | 87.50% | 77.08% |

## 3. Daftar Suite & Cakupan Skenario

### 3.1 Unit Tests (`tests/unit/`) — 25 Test Cases
1. **`tests/unit/jwt.test.js`** (10 tests)
   - Generasi & verifikasi JWT Access Token dan Refresh Token (klaim `sub`, `role`, `type`, `jti` unik).
   - Penolakan token lintas tipe (access ditolak sebagai refresh dan sebaliknya), token kedaluwarsa, dan signature rusak.
   - Determinisme `hashToken` (SHA-256 64 hex chars), `getRefreshExpiryDate`, `hashPassword`/`verifyPassword` (bcrypt).
   - Helper `slugify`, `parsePagination`, `response` envelope, dan pemetaan status error `normalizeError`.
2. **`tests/unit/fineCalculator.test.js`** (6 tests)
   - Normalisasi tanggal (`toDateOnly`), perhitungan jatuh tempo lintas bulan/tahun kabisat (`addDays`).
   - Keterlambatan 0 hari (lebih awal / tepat waktu) dan >0 hari (`calculateOverdueDays`).
   - Perhitungan denda tarif default Rp1.000/hari, tarif kustom, dan validasi tarif negatif.
3. **`tests/unit/services.test.js`** (9 tests)
   - `authorService`, `categoryService`, `bookService` (termasuk upload cover dengan mock Supabase Storage).
   - Helper `gatewayGuard` (`isProtectedApiPath`, `BEARER_JWT_REGEX`).

### 3.2 Integration Tests (`tests/integration/`) — 22 Test Cases
4. **`tests/integration/auth.test.js`** (13 tests)
   - Register (201, tanpa `password_hash`), email duplikat (409), validasi Joi (400).
   - Login sukses (200), password salah (401), akun nonaktif (403).
   - `GET /auth/me` (200 valid, 401 tanpa token / expired, 403 akun nonaktif).
   - **Refresh token rotation** (200), **reuse detection** token lama tercabut → 401 & seluruh sesi user direset, refresh token kedaluwarsa di DB (401).
   - **Logout revocation** (`is_revoked=true` di DB), refresh setelah logout → 401, logout ulang → 401.
   - **Matriks RBAC**: anggota ditolak (403) di endpoint staff; pustakawan boleh buat anggota namun ditolak (403) buat/ubah admin dan hapus user; admin ditolak (400) hapus/nonaktifkan diri sendiri.
   - **Rate Limiting (429)** pada `/auth/login` dan API Gateway.
   - **API Gateway**: `/api/gateway/status`, penolakan format `Authorization` tidak valid di edge (401 + header `X-Gateway`), path traversal (400), serta **reverse proxy mode** meneruskan request ke upstream backend HTTP secara nyata.
5. **`tests/integration/cruds.test.js`** (9 comprehensive end-to-end tests)
   - **Authors CRUDS**: create, multi-field search + filter nationality, detail + `books_count`, update, `GET /authors/:id/books`, 409 saat masih punya buku, delete 200, 400 & 404.
   - **Categories CRUDS**: auto-slug, duplikasi 409, search, update, `GET /categories/:id/books`, 409 saat masih dipakai buku, delete 200.
   - **Books CRUDS + Cover Upload**: create relasi 1:N & M:N, duplikasi ISBN 409, missing author/category 404, pencarian multi-field (judul, ISBN, penulis, kategori, tahun, available), upload cover (400 file kosong / MIME salah, 503 tanpa konfigurasi Supabase, 200 sukses dengan mock storage).
   - **Loans CRUDS + Stok & Denda**: pinjam mengurangi `available_copies`, larangan pinjam untuk orang lain (403), pinjam ganda (409), stok habis (409), isolasi riwayat anggota (403), pengembalian terlambat 4 hari → denda Rp4.000 & stok kembali, double-return (409), hapus pinjaman aktif mengembalikan stok.
   - **Reviews CRUDS + Rating**: wajib pernah pinjam (403), create + average rating terhitung, duplikat (409), rating > 5 (400), ownership (403), update, moderasi pustakawan, konsistensi `GET /reviews/books/:bookId/summary` & detail buku.
   - **Users CRUDS**: list/search/filter, statistik pinjaman, proteksi hapus user berpinjaman (409), create/update/deactivate/delete.
   - **Swagger/OpenAPI & Global Errors**: `/api-docs` (200), `/openapi.json` (41 operasi, seluruh `$ref` valid), route tidak dikenal (404), dan JSON body rusak (400).

## 4. Analisis Skenario Error yang Diuji

| Status HTTP | Skenario Error | Mekanisme Penanganan | Status Uji |
| :---: | --- | --- | :---: |
| `400` | Input Joi tidak valid, ID bukan angka, file upload non-gambar/kosong, JSON rusak, admin hapus diri sendiri, path traversal | `validate.js`, `uploadCover.js`, `gatewayGuard.js`, `errorHandler.js` | ✅ Lulus |
| `401` | Tanpa token, format bukan `Bearer <JWT>`, password salah, access/refresh token kedaluwarsa, token sudah dicabut/reuse | `gatewayGuard.js`, `authenticate.js`, `authService.js` | ✅ Lulus |
| `403` | Anggota akses resource staff, pustakawan ubah/buat admin, anggota pinjam/lihat pinjaman/edit ulasan milik orang lain, ulas buku yang belum pernah dipinjam, akun nonaktif | `authorize.js`, `loanService.js`, `reviewService.js`, `userService.js` | ✅ Lulus |
| `404` | ID penulis/kategori/buku/pinjaman/ulasan/user tidak ada, endpoint tidak terdaftar | `notFound.js`, semua service layer | ✅ Lulus |
| `409` | Email/ISBN/kategori/ulasan duplikat, stok buku habis, pinjam buku sama ganda, buku sudah dikembalikan, hapus entitas yang masih punya relasi | `ConflictError` + constraint DB | ✅ Lulus |
| `429` | Melebihi batas percobaan login (`authLimiter`) atau batas request API Gateway | `rateLimiter.js`, `api/gateway.js` | ✅ Lulus |
| `503` | Upload cover ketika kredensial Supabase Storage belum dikonfigurasi / koneksi DB gagal | `storage.js`, `dbReady.js` | ✅ Lulus |

## 5. Batas Pengujian

Pengujian otomatis menggunakan SQLite in-memory untuk menjaga kecepatan dan determinisme tanpa bergantung pada koneksi internet, serta mock pada fungsi unggah Supabase Storage untuk skenario sukses upload. Verifikasi koneksi PostgreSQL Supabase nyata, unggah file nyata ke bucket `book-covers`, deployment Vercel, dan tunnel jaringan privat Tailscale diverifikasi secara terpisah mengikuti langkah pada [`docs/DEPLOYMENT_AND_TAILSCALE.md`](DEPLOYMENT_AND_TAILSCALE.md).

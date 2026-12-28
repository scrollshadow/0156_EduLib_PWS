# EduLib — Sistem Informasi & REST API Perpustakaan Pendidikan

> **Final Project Pengembangan Web Service (PWS)**  
> **NIM (4 Digit Belakang)**: `0156` · **GitHub**: [`scrollshadow/0156_EduLib_PWS`](https://github.com/scrollshadow/0156_EduLib_PWS)

**EduLib** adalah layanan REST API manajemen data perpustakaan pendidikan (sekolah/kampus) yang dibangun dengan **Node.js, Express.js 5, Sequelize ORM, dan PostgreSQL (Supabase)** menggunakan **Layered Architecture** ketat, dilengkapi **JWT Access + Refresh Token Rotation/Revocation**, **RBAC 3 peran**, **API Gateway & Rate Limiting**, **Upload Cover ke Supabase Storage**, **Swagger UI (`/api-docs`)**, **Postman Collection**, **47 Automated Tests (Jest + Supertest)**, **Web Client ringan**, serta siap deployment **Vercel + Supabase** dan **VPS (PM2 + Nginx + Tailscale)**.

---

## 1. Pemetaan Kriteria Rubrik OBE

| Komponen Rubrik | Bobot | Implementasi di EduLib |
| --- | :---: | --- |
| **RESTful API & Arsitektur** | 40% | Layered Architecture (`config`, `models`, `migrations`, `seeders`, `repositories`, `services`, `controllers`, `routes`, `middlewares`, `validators`, `utils`), 8 tabel berelasi (1:N & M:N), 6 modul CRUDS lengkap + pagination + multi-field search, transaksi DB stok & denda, response envelope `{ success, message, data, meta }`, HTTP status code tepat (`200/201/400/401/403/404/409/429/500/503`). |
| **CPMK 4 — Keamanan & Gateway** | 30% | `bcrypt` password hashing, JWT Access + Refresh Token (hash SHA-256 di DB, rotasi, reuse detection, logout revocation), RBAC (`admin`, `pustakawan`, `anggota`), `helmet`, `cors`, validasi `Joi`, `express-rate-limit` terpisah (umum, auth, gateway), serta **API Gateway** (`api/gateway.js` + `src/middlewares/gatewayGuard.js` + `vercel.json`) dengan validasi ketat `Authorization: Bearer <JWT>` dan dukungan reverse proxy HTTP (`http-proxy-middleware`). |
| **CPMK 5 — Testing & Deployment** | 30% | Swagger / OpenAPI 3.0.3 (`/api-docs`, `/openapi.json`, 41 operasi), Postman Collection (`docs/postman_collection.json`, 48 request), 5 suite / 47 Jest + Supertest test lulus (**84.73% Statements, 86.65% Lines, 88.63% Functions**), `docs/TEST_REPORT.md`, `vercel.json`, `deploy/ecosystem.config.js` (PM2), `deploy/nginx.conf` (Nginx), dan web client demo (`public/`). |
| **Bukti UCP 2 & Dokumen** | Wajib | [`docs/SRS.md`](docs/SRS.md), [`docs/ERD.md`](docs/ERD.md) (+ PNG/SVG), [`docs/USE_CASE.md`](docs/USE_CASE.md) (+ PNG/SVG), [`docs/DEPLOYMENT_AND_TAILSCALE.md`](docs/DEPLOYMENT_AND_TAILSCALE.md), [`docs/TEST_REPORT.md`](docs/TEST_REPORT.md), dan commit bertahap ber-Conventional Commits. |

---

## 2. Arsitektur & Struktur Folder

```text
0156_EduLib_PWS/
├── api/
│   └── gateway.js             # API Gateway (rate limit, Bearer guard, proxy/in-process) & entry Vercel
├── src/
│   ├── app.js                 # Express app factory (helmet, cors, static client, Swagger, routes, error handler)
│   ├── config/                # env.js, database.js, db.js, storage.js (Supabase), swagger.js
│   ├── models/                # 8 model Sequelize + relasi 1:N & M:N
│   ├── migrations/            # 8 migration (users, refresh_tokens, authors, categories, books, book_categories, loans, reviews)
│   ├── seeders/               # 3 seeder (akun demo, katalog, pinjaman & ulasan)
│   ├── repositories/          # Akses ORM / query database murni
│   ├── services/              # Business logic, transaksi DB stok, kalkulasi denda, lifecycle token
│   ├── controllers/           # Handler HTTP req/res + response envelope
│   ├── routes/                # Definisi endpoint RESTful (/api/v1/*)
│   ├── middlewares/           # authenticate, authorize (RBAC), validate (Joi), rateLimiter, gatewayGuard, uploadCover, dbReady, notFound, errorHandler
│   ├── validators/            # Skema validasi Joi per modul
│   └── utils/                 # response, AppError, jwt, password, fineCalculator, pagination, slugify, memberCode, queryHelper
├── public/                    # Web client ringan (HTML/CSS/JS) untuk demo end-to-end
├── tests/
│   ├── unit/                  # Unit test JWT, fineCalculator, services, gatewayGuard
│   └── integration/           # Integration test Auth/RBAC/Revocation/RateLimit/Gateway & 6 modul CRUDS
├── docs/
│   ├── SRS.md                 # Software Requirements Specification (IEEE 830 / ISO 29148)
│   ├── ERD.md                 # ERD Mermaid + kamus data (+ docs/diagrams/erd.png & erd.svg)
│   ├── USE_CASE.md            # Use Case Mermaid + skenario 3 aktor (+ docs/diagrams/use_case.png & use_case.svg)
│   ├── openapi.json           # Spesifikasi OpenAPI 3.0.3 lengkap (41 operasi)
│   ├── postman_collection.json# Postman Collection v2.1 (48 request + test scripts)
│   ├── TEST_REPORT.md         # Hasil uji Jest/Supertest, coverage & analisis skenario error
│   └── DEPLOYMENT_AND_TAILSCALE.md # Panduan Supabase, Vercel, VPS (PM2+Nginx), Tailscale & Demo
├── deploy/
│   ├── ecosystem.config.js    # Konfigurasi PM2 cluster & backend privat
│   └── nginx.conf             # Reverse proxy Nginx + rate limit + security headers
├── server.js                  # Entry point lokal / VPS (SERVER_MODE=gateway|backend)
├── vercel.json                # Konfigurasi serverless Vercel + rewrites
├── jest.config.js             # Konfigurasi Jest & coverage
├── .sequelizerc               # Path konfigurasi sequelize-cli
└── .env.example               # Template environment tanpa kredensial
```

---

## 3. Ringkasan Endpoint API (`/api/v1`)

| Modul | Endpoint Utama | Hak Akses |
| --- | --- | --- |
| **Health & Gateway** | `GET /api/v1/health`, `GET /api/gateway/status` | Publik |
| **Dokumentasi** | `GET /api-docs`, `GET /openapi.json` | Publik (tanpa DB) |
| **Auth** | `POST /auth/register`, `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`, `GET /auth/me` | Publik / Login (`/me`) |
| **Authors** | `GET /authors`, `GET /authors/:id`, `GET /authors/:id/books`, `POST/PUT/DELETE /authors[/:id]` | GET Publik; CUD Admin/Pustakawan |
| **Categories** | `GET /categories`, `GET /categories/:id`, `GET /categories/:id/books`, `POST/PUT/DELETE /categories[/:id]` | GET Publik; CUD Admin/Pustakawan |
| **Books** | `GET /books` (multi-field search & pagination), `GET /books/:id`, `POST/PUT/DELETE /books[/:id]`, `POST /books/:id/cover` | GET Publik; CUD & Upload Admin/Pustakawan |
| **Loans** | `GET /loans`, `GET /loans/:id`, `POST /loans`, `PUT /loans/:id`, `PATCH /loans/:id/return`, `DELETE /loans/:id` | Login (isolasi Anggota); Return/Update Staff; Delete Admin |
| **Reviews** | `GET /reviews`, `GET /reviews/books/:bookId/summary`, `GET /reviews/:id`, `POST/PUT/DELETE /reviews[/:id]` | GET Publik; Create/Update Pemilik; Moderasi Staff |
| **Users** | `GET /users`, `GET /users/:id`, `POST/PUT /users[/:id]`, `DELETE /users/:id` | Admin (semua) & Pustakawan (khusus anggota); Delete Admin |
| **Chatbot AI (EduBot)** | `GET /chat/status`, `POST /chat` (rekomendasi buku berbasis database live + opsional Gemini/OpenAI) | Publik (dengan rate limit khusus) |

---

## 4. Menjalankan di Lokal

```bash
# 1. Instal dependensi
npm install

# 2. Salin template environment lalu isi kredensial PostgreSQL/Supabase & JWT sendiri
cp .env.example .env

# 3. Jalankan 8 migrasi tabel dan seeder data awal
npm run db:migrate
npm run db:seed

# 4. Jalankan server lokal (Gateway + Backend + Swagger + Web Client)
npm run dev
```

Setelah berjalan, buka:
- **Portal Web Demo**: <http://localhost:3000/>
- **Swagger UI**: <http://localhost:3000/api-docs>
- **OpenAPI JSON**: <http://localhost:3000/openapi.json>
- **Health Check**: <http://localhost:3000/api/v1/health>

### Akun Demo (hasil `npm run db:seed`)

| Peran | Email | Password |
| --- | --- | --- |
| **Admin** | `admin@edulib.ac.id` | `Admin123!` |
| **Pustakawan** | `pustakawan@edulib.ac.id` | `Pustakawan123!` |
| **Anggota 1** | `anggota@edulib.ac.id` | `Anggota123!` |
| **Anggota 2** | `budi@edulib.ac.id` | `Anggota123!` |

---

## 5. Pengujian melalui Swagger UI & Postman

1. Buka `/api-docs`, jalankan `POST /auth/login` dengan akun demo di atas, lalu salin nilai `data.tokens.accessToken`.
2. Klik **Authorize** di kanan atas, tempelkan nilai token **tanpa awalan `Bearer `**, klik **Authorize** → **Close**.
3. Uji seluruh endpoint CRUDS, upload cover (`POST /books/:id/cover`), peminjaman (`POST /loans`), pengembalian + denda (`PATCH /loans/:id/return`), dan ulasan (`POST /reviews`).
4. Untuk Postman: impor [`docs/postman_collection.json`](docs/postman_collection.json), sesuaikan variabel `base_url` (`http://localhost:3000/api/v1` atau URL Vercel Anda), lalu jalankan koleksi.

---

## 6. Menjalankan Pengujian Otomatis (Jest + Supertest)

```bash
npm test              # jalankan 5 suite (47 unit + integration tests)
npm run test:coverage # jalankan tes beserta laporan coverage lengkap
```

Ringkasan lengkap hasil tes & analisis skenario error tersedia di [`docs/TEST_REPORT.md`](docs/TEST_REPORT.md).

---

## 7. Deployment (Vercel + Supabase & VPS PM2 + Nginx + Tailscale)

Panduan lengkap langkah demi langkah, pengaturan environment variables, konfigurasi jaringan privat Tailscale, panduan demo presentasi 15–30 menit, serta tabel troubleshooting tersedia di [`docs/DEPLOYMENT_AND_TAILSCALE.md`](docs/DEPLOYMENT_AND_TAILSCALE.md).

---

## 8. Log Progress Mingguan

| Minggu | Target & Capaian | Status |
| --- | --- | :---: |
| **Minggu 1** | Setup proyek, desain database ([`docs/ERD.md`](docs/ERD.md), [`docs/USE_CASE.md`](docs/USE_CASE.md) + render PNG/SVG), Express skeleton, response envelope, global error handler, 8 migrasi, 8 model berelasi (1:N & M:N), dan seeder data awal *(Commit 1–12)* | ✅ Selesai |
| **Minggu 2** | Auth JWT (access + refresh rotation + logout revocation + reuse detection), RBAC 3 peran, keamanan (`helmet`, `cors`, `Joi`, `express-rate-limit`), dan 6 modul CRUDS (`authors`, `categories`, `books` + upload cover Supabase Storage, `loans` + transaksi stok & denda, `reviews` + rata-rata rating, `users`) *(Commit 13–23)* | ✅ Selesai |
| **Minggu 3** | API Gateway (`api/gateway.js`, `gatewayGuard.js`, proxy mode, `vercel.json`), Swagger/OpenAPI 3.0.3 (41 operasi di `/api-docs`), Postman Collection (48 request), serta 47 unit & integration tests Jest + Supertest *(Commit 24–30)* | ✅ Selesai |
| **Minggu 4** | Web client demo end-to-end (`public/`), konfigurasi VPS (`deploy/ecosystem.config.js` PM2, `deploy/nginx.conf` Nginx), panduan Tailscale & demo (`docs/DEPLOYMENT_AND_TAILSCALE.md`), laporan uji (`docs/TEST_REPORT.md`), dan finalisasi dokumentasi *(Commit 31–32)* | ✅ Selesai |

# Software Requirements Specification (SRS) — EduLib

> **Dokumen Spesifikasi Kebutuhan Perangkat Lunak (SKPL / SRS)**  
> **Standar Referensi**: IEEE Std 830 / ISO/IEC/IEEE 29148  
> **Nama Proyek**: EduLib — Sistem Informasi & REST API Perpustakaan Pendidikan  
> **Mata Kuliah**: Pengembangan Web Service (PWS) — Final Project  
> **Identitas**: NIM `0156` · GitHub [`scrollshadow/0156_EduLib_PWS`](https://github.com/scrollshadow/0156_EduLib_PWS)  
> **URL Produksi**: <https://0156-edu-lib-pws.vercel.app> · **Swagger UI**: <https://0156-edu-lib-pws.vercel.app/api-docs>  
> **Versi Dokumen**: `1.1` · **Tanggal**: 28 Desember 2026

---

## 1. Pendahuluan

### 1.1 Tujuan Dokumen
Dokumen *Software Requirements Specification (SRS)* ini mendefinisikan secara lengkap kebutuhan fungsional, kebutuhan non-fungsional, arsitektur antarmuka, rancangan data, aturan keamanan, serta kriteria verifikasi sistem **EduLib**. Dokumen ini menjadi acuan pengembangan, pengujian otomatis, deployment, dan evaluasi Rubrik OBE mata kuliah Pengembangan Web Service (RESTful API 40%, CPMK 4 Keamanan & Gateway 30%, CPMK 5 Testing & Deployment 30%, dan Bukti UCP 2).

### 1.2 Ruang Lingkup Sistem
**EduLib** adalah layanan *Web Service* (RESTful API) disertai *API Gateway* dan antarmuka web ringan (*Web Client*) untuk mengelola operasional perpustakaan sekolah/kampus secara terpusat:
1. Manajemen autentikasi pengguna dan siklus hidup token (*JWT Access Token* + *Refresh Token Rotation* & *Logout Revocation*).
2. Pengendalian hak akses berbasis peran (*Role-Based Access Control / RBAC*) untuk **Admin**, **Pustakawan**, dan **Anggota** (+ akses baca publik untuk **Pengunjung**).
3. Enam modul **CRUDS** (*Create, Read, Update, Delete, Search*) lengkap dengan *pagination* dan *filtering*: **Books**, **Authors**, **Categories**, **Loans**, **Reviews**, dan **Users**.
4. Unggah gambar cover buku ke **Supabase Storage** menggunakan `multer`.
5. Transaksi peminjaman dan pengembalian buku dengan pembaruan stok atomik (`available_copies`) dalam transaksi database serta perhitungan denda keterlambatan otomatis.
6. **Asisten Pustakawan AI ("EduBot")** yang terhubung langsung ke database buku (*Retrieval-Augmented Generation / RAG* dengan **Gemini API / OpenAI** serta *Smart Katalog AI fallback*) untuk membantu pengguna mencari saran buku sesuai kebutuhan.
7. Dokumentasi API interaktif **OpenAPI 3.0.3 / Swagger UI** (`/api-docs`), **Postman Collection**, pengujian otomatis **Jest + Supertest**, serta konfigurasi deployment **Vercel + Supabase** dan **VPS (PM2 + Nginx + Tailscale)**.

### 1.3 Definisi, Akronim, dan Singkatan
| Istilah | Pengertian |
| --- | --- |
| **API** | *Application Programming Interface* — antarmuka komunikasi data berbasis HTTP/JSON. |
| **CRUDS** | *Create, Read, Update, Delete, Search* — operasi dasar pengelolaan resource. |
| **JWT** | *JSON Web Token* — token terenkripsi/bertanda tangan digital untuk autentikasi stateless. |
| **RBAC** | *Role-Based Access Control* — pembatasan hak akses endpoint berdasarkan peran pengguna. |
| **ORM** | *Object-Relational Mapping* (Sequelize) — pemetaan tabel PostgreSQL ke objek JavaScript. |
| **RAG** | *Retrieval-Augmented Generation* — teknik menghubungkan AI Chatbot ke data katalog buku langsung dari database agar rekomendasi faktual dan anti-halusinasi. |
| **ERD** | *Entity-Relationship Diagram* — diagram struktur dan relasi antar tabel database. |
| **VPN / Tailscale** | Jaringan privat terenkripsi berbasis WireGuard untuk mengisolasi layanan backend internal. |

### 1.4 Dokumen Terkait
- Diagram ERD & Kamus Data: [`docs/ERD.md`](ERD.md) ([`erd.png`](diagrams/erd.png))
- Diagram Use Case & Skenario Aktor: [`docs/USE_CASE.md`](USE_CASE.md) ([`use_case.png`](diagrams/use_case.png))
- Spesifikasi OpenAPI 3.0.3: [`docs/openapi.json`](openapi.json)
- Koleksi Pengujian Postman: [`docs/postman_collection.json`](postman_collection.json)
- Laporan Pengujian & Coverage: [`docs/TEST_REPORT.md`](TEST_REPORT.md)
- Panduan Deployment, VPS, & Tailscale: [`docs/DEPLOYMENT_AND_TAILSCALE.md`](DEPLOYMENT_AND_TAILSCALE.md)

---

## 2. Deskripsi Umum Sistem

### 2.1 Perspektif & Arsitektur Produk
EduLib dibangun menggunakan pola **Layered Architecture** ketat dan dilengkapi lapisan **API Gateway**:

```text
[Web Client / Swagger UI / Postman]
                │ HTTPS (JSON / Multipart)
                ▼
┌────────────────────────────────────────────────────────┐
│ API Gateway (api/gateway.js + gatewayGuard + RateLimit)│
│  • X-Request-Id, X-Gateway, anti path-traversal        │
│  • Validasi format Authorization: Bearer <JWT>         │
│  • Mode in-process (Vercel) / Proxy (VPS via Tailscale)│
└───────────────────────────┬────────────────────────────┘
                            ▼
┌────────────────────────────────────────────────────────┐
│ Express.js 5 Backend (src/app.js)                      │
│  Routes -> Middlewares (Auth/RBAC/Joi/Multer)          │
│         -> Controllers -> Services -> Repositories     │
└───────────────────────────┬────────────────────────────┘
                            │ Sequelize ORM (SSL) + SDK
            ┌───────────────┴───────────────┐
            ▼                               ▼
 [Supabase PostgreSQL (8 Tabel)]   [Supabase Storage (Cover)]
                                            │
                                   [Gemini / OpenAI API (EduBot)]
```

### 2.2 Karakteristik Pengguna (Aktor)
| Aktor | Deskripsi | Hak Akses Utama |
| --- | --- | --- |
| **Pengunjung (Guest)** | Pengguna belum login. | Registrasi, login, mencari & melihat katalog buku/penulis/kategori/ulasan, serta bertanya rekomendasi buku ke Chatbot AI EduBot. |
| **Anggota** | Siswa/mahasiswa/guru terdaftar. | Semua akses Pengunjung + mengajukan peminjaman buku untuk diri sendiri, melihat riwayat pinjaman sendiri, dan mengelola ulasan buku yang pernah dipinjam. |
| **Pustakawan** | Petugas pengelola perpustakaan. | Mengelola penuh katalog (buku, penulis, kategori, upload cover), mengelola seluruh transaksi peminjaman/pengembalian & denda, moderasi ulasan, dan mengelola akun anggota. |
| **Admin** | Administrator sistem penuh. | Mewarisi seluruh hak akses Pustakawan + mengelola seluruh peran pengguna (`admin`, `pustakawan`, `anggota`) dan penghapusan permanen transaksi/akun. |

### 2.3 Lingkungan Operasi
- **Runtime**: Node.js ≥ 18 (diverifikasi pada Node.js v24.16.0).
- **Framework**: Express.js 5, Sequelize 6 ORM (`sequelize-cli`), driver `pg` + `pg-hstore`.
- **Database & Storage**: PostgreSQL Cloud (**Supabase** — SSL wajib) dan **Supabase Storage** (bucket `book-covers`).
- **Deployment**: Serverless **Vercel** (`vercel.json` + `api/gateway.js`) dan alternatif VPS Linux (**PM2** cluster + **Nginx** reverse proxy + **Tailscale**).
- **Testing**: SQLite in-memory (`NODE_ENV=test`) melalui Jest + Supertest.

### 2.4 Asumsi dan Ketergantungan
1. Seluruh kredensial rahasia (`DATABASE_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`) disimpan di environment variables dan **tidak pernah** dimasukkan ke repository Git.
2. Koneksi Supabase dari Vercel menggunakan **Pooler IPv4** (`*.pooler.supabase.com`) dengan SSL aktif.
3. Jika `GEMINI_API_KEY` / `OPENAI_API_KEY` belum diisi atau kuota habis, EduBot otomatis menggunakan *Smart Katalog AI* berbasis database lokal tanpa mengganggu ketersediaan layanan.

---

## 3. Kebutuhan Fungsional (*Functional Requirements*)

### 3.1 Modul Autentikasi & Token Lifecycle (`/api/v1/auth`)
| ID | Kebutuhan Fungsional | Aturan & Kriteria Penerimaan |
| --- | --- | --- |
| **FR-01** | **Registrasi Anggota** (`POST /auth/register`) | Sistem memvalidasi `name`, `email`, dan `password` (min. 8 karakter), menolak email duplikat (`409`), meng-hash password dengan `bcrypt`, menetapkan peran `anggota`, membuat `member_code` unik (`EDU-YYYY-AGT...`), dan mengembalikan `201` berisi profil (tanpa `password_hash`) + pasangan token. |
| **FR-02** | **Login Pengguna** (`POST /auth/login`) | Sistem memverifikasi email & hash `bcrypt`. Kredensial salah → `401` (pesan generik); akun nonaktif (`is_active=false`) → `403`; sukses → `200` dengan `accessToken` (15 menit) dan `refreshToken` (7 hari, disimpan sebagai hash SHA-256 di `refresh_tokens`). |
| **FR-03** | **Rotasi Refresh Token** (`POST /auth/refresh`) | Sistem memverifikasi JWT refresh token, mencocokkan hash di database, memeriksa masa berlaku & `is_revoked=false`, mencabut token lama dan menerbitkan pasangan baru secara atomik (`200`). Jika token yang sudah dicabut dipakai ulang (*reuse detection*), seluruh sesi milik user dicabut (`401`). |
| **FR-04** | **Logout & Revocation** (`POST /auth/logout`) | Sistem menandai `is_revoked=true` pada hash refresh token di DB (`200`). Token tidak dapat dipakai refresh lagi (`401`). |
| **FR-05** | **Profil Aktif** (`GET /auth/me`) | Wajib header `Authorization: Bearer <accessToken>`. Mengembalikan profil user aktif beserta `active_loans_count` (`200`), atau `401`/`403` jika token tidak valid/akun nonaktif. |

### 3.2 Modul Otorisasi (RBAC)
| ID | Kebutuhan Fungsional | Aturan & Kriteria Penerimaan |
| --- | --- | --- |
| **FR-06** | **Pembatasan Akses Berbasis Peran** | Middleware `authenticate` + `authorize(...roles)` menegakkan matriks hak akses 3 peran (`admin`, `pustakawan`, `anggota`). Akses tanpa token → `401`; peran tidak berwenang atau akses data milik anggota lain → `403`. |

### 3.3 Modul CRUDS Katalog (`/api/v1/authors`, `/categories`, `/books`)
| ID | Kebutuhan Fungsional | Aturan & Kriteria Penerimaan |
| --- | --- | --- |
| **FR-07** | **CRUDS Penulis** (`/authors`) | Publik dapat melihat daftar, mencari (`q`, `nationality`), melihat detail (`books_count`), dan melihat daftar buku per penulis (`GET /authors/:id/books`). Admin & Pustakawan dapat menambah (`201`), mengubah (`200`), dan menghapus (`200`). Penulis yang masih memiliki buku ditolak hapus (`409`). |
| **FR-08** | **CRUDS Kategori** (`/categories`) | Publik dapat melihat, mencari (`q`), dan melihat buku per kategori (`GET /categories/:id/books` via pivot M:N). Slug dibuat otomatis; duplikat nama/slug → `409`; kategori yang masih dipakai buku ditolak hapus (`409`). |
| **FR-09** | **CRUDS Buku & Multi-Field Search** (`/books`) | Publik dapat mencari buku berdasarkan **judul, ISBN, penerbit, nama penulis, dan nama/slug kategori** (`q`), filter `author_id`, `category`, `year`, `available`, serta *sorting* & *pagination* (`meta`). Admin & Pustakawan dapat membuat/mengubah buku dengan relasi `author_id` (1:N) & `category_ids` (M:N), validasi ISBN unik (`409`), `available_copies <= total_copies` (`400`), dan proteksi hapus buku berpinjaman (`409`). |
| **FR-10** | **Upload Cover Buku** (`POST /books/:id/cover`) | Khusus Admin & Pustakawan. Menerima `multipart/form-data` field `cover` (JPG/PNG/WEBP, maks. 2 MB) lewat `multer` *memoryStorage*, mengunggah ke Supabase Storage bucket `book-covers`, dan memperbarui `books.cover_url` (`200`). File salah/kosong → `400`; storage belum dikonfigurasi → `503`. |

### 3.4 Modul Sirkulasi Peminjaman & Denda (`/api/v1/loans`)
| ID | Kebutuhan Fungsional | Aturan & Kriteria Penerimaan |
| --- | --- | --- |
| **FR-11** | **Peminjaman Buku Atomik** (`POST /loans`) | Berjalan dalam **transaksi database** (dengan row lock di PostgreSQL): memastikan stok `available_copies > 0` (`409` jika habis), mencegah pinjam buku yang sama ganda (`409`), membatasi maksimal 3 pinjaman aktif (`409`), mengurangi `available_copies` sebanyak 1, dan menetapkan jatuh tempo default +7 hari (`201`). Anggota hanya boleh meminjam untuk dirinya sendiri (`403` jika untuk user lain). |
| **FR-12** | **Riwayat & Isolasi Data Pinjaman** (`GET /loans`, `GET /loans/:id`) | Sistem menyinkronkan status `terlambat` otomatis untuk pinjaman lewat jatuh tempo. Anggota hanya melihat miliknya sendiri (`403` untuk pinjaman orang lain); Pustakawan & Admin melihat seluruh transaksi dengan pencarian & filter `status`/`user_id`/`book_id`. |
| **FR-13** | **Pengembalian & Kalkulasi Denda Otomatis** (`PATCH /loans/:id/return`) | Khusus Admin & Pustakawan. Dalam transaksi DB: menghitung keterlambatan `max(0, return_date - due_date) × Rp1.000/hari`, memperbarui status menjadi `dikembalikan`, menyimpan `fine_amount`, dan mengembalikan `available_copies + 1` (`200`). Pengembalian ulang → `409`. |
| **FR-14** | **Perpanjangan & Penghapusan Transaksi** (`PUT /loans/:id`, `DELETE /loans/:id`) | Pustakawan/Admin dapat memperpanjang `due_date` & catatan pinjaman aktif. Admin dapat menghapus transaksi (`DELETE`); jika transaksi masih aktif, stok buku otomatis dikembalikan. |

### 3.5 Modul Ulasan & Rating (`/api/v1/reviews`)
| ID | Kebutuhan Fungsional | Aturan & Kriteria Penerimaan |
| --- | --- | --- |
| **FR-15** | **CRUDS Ulasan & Kepemilikan** (`/reviews`) | Publik dapat melihat daftar/filter ulasan. Anggota hanya boleh mengulas buku yang **pernah dipinjam** (`403`), maksimal 1 ulasan per buku (`409`), rating integer `1–5` (`400`), dan hanya pemilik/Admin dapat mengedit (`403`). Pustakawan/Admin dapat menghapus ulasan sebagai moderasi. |
| **FR-16** | **Agregasi Rata-rata Rating** (`GET /reviews/books/:bookId/summary`) | Menghitung rata-rata rating (`average_rating`), jumlah ulasan (`total_reviews`), dan distribusi bintang `1–5` secara real-time, serta tersinkron pada detail buku (`GET /books/:id`). |

### 3.6 Modul Manajemen Pengguna (`/api/v1/users`)
| ID | Kebutuhan Fungsional | Aturan & Kriteria Penerimaan |
| --- | --- | --- |
| **FR-17** | **CRUDS Pengguna dengan Hierarki Peran** | Khusus Admin & Pustakawan. Pustakawan hanya boleh membuat/mengubah akun berperan `anggota` (`403` untuk peran `admin`/`pustakawan` dan `DELETE`). Admin mengelola seluruh peran, dilarang menghapus/menonaktifkan dirinya sendiri (`400`), dan user berpinjaman ditolak hapus (`409`, disarankan nonaktif). Menonaktifkan akun otomatis mencabut seluruh refresh token user. |

### 3.7 Modul API Gateway, Chatbot AI, & Web Client
| ID | Kebutuhan Fungsional | Aturan & Kriteria Penerimaan |
| --- | --- | --- |
| **FR-18** | **API Gateway & Header Guard** (`api/gateway.js`) | Menyuntikkan `X-Request-Id`, `X-Gateway`, `X-Gateway-Mode`, menolak *path traversal* (`400`), memvalidasi format `Authorization: Bearer <JWT>` pada edge sebelum menyentuh backend/DB (`401`), menerapkan rate limit gateway (`429`), dan mendukung penerusan *in-process* maupun *reverse proxy HTTP* ke upstream privat (`GATEWAY_UPSTREAM_URL`). Menyediakan `GET /api/gateway/status`. |
| **FR-19** | **Chatbot AI EduBot Berbasis Database** (`GET /chat/status`, `POST /chat`) | Membaca langsung seluruh katalog buku, penulis, kategori, stok, dan rating dari database, lalu memberikan rekomendasi personal sesuai permintaan pengguna beserta daftar kartu buku terverifikasi dari DB (anti-halusinasi). Mendukung **Gemini API / OpenAI API** dan *Smart Katalog AI fallback* otomatis. |
| **FR-20** | **Antarmuka Web Demo End-to-End** (`/`) | Halaman HTML/CSS/JS ringan yang mengonsumsi REST API langsung untuk: pencarian katalog, chat AI EduBot + tombol pinjam langsung dari kartu rekomendasi, login/registrasi/rotasi token/logout, peminjaman/pengembalian, penulisan ulasan, serta **Live REST API Log**. |
| **FR-21** | **Health Check & Dokumentasi Interaktif** | `GET /api/v1/health`, `GET /api-docs` (Swagger UI CDN), dan `GET /openapi.json` (43 operasi) dapat diakses publik tanpa membutuhkan koneksi database. |

---

## 4. Kebutuhan Non-Fungsional (*Non-Functional Requirements*)

| ID | Kategori | Spesifikasi Kebutuhan |
| --- | --- | --- |
| **NFR-01** | **Keamanan Kata Sandi** | Seluruh kata sandi di-hash menggunakan `bcrypt` (10 rounds di produksi) dan `password_hash` dikecualikan melalui `defaultScope` Sequelize sehingga tidak pernah terekspos di JSON respons. |
| **NFR-02** | **Keamanan Token** | Access token berumur singkat (15 menit) dan refresh token disimpan di database dalam bentuk hash **SHA-256** (bukan plaintext) dengan mekanisme rotasi & *reuse detection*. |
| **NFR-03** | **Keamanan HTTP & Validasi** | Seluruh request melewati `helmet`, kebijakan `cors`, batas ukuran body `1 MB` (dan `2 MB` untuk upload gambar), serta validasi skema `Joi` (`stripUnknown: true`). |
| **NFR-04** | **Proteksi Brute Force & Rate Limiting** | Pembatasan laju terpisah: API umum (`300 req / 15 mnt`), endpoint auth (`10 req / 15 mnt`), Chatbot AI (`30 req / 15 mnt`), Gateway (`120 req / mnt`), dan zona rate limit Nginx (`429 Too Many Requests`). |
| **NFR-05** | **Konsistensi Antarmuka REST** | Seluruh respons mengikuti envelope standar `{ success, message, data, meta? }` (sukses) dan `{ success: false, message, errors? }` (error) dengan kode status HTTP tepat (`200, 201, 400, 401, 403, 404, 409, 429, 500, 502, 503`). |
| **NFR-06** | **Integritas Data** | Relasi database ditegakkan lewat *Foreign Key* (`RESTRICT` untuk riwayat transaksi/penulis, `CASCADE` untuk token/pivot/ulasan) dan transaksi ACID pada pembaruan stok buku. |
| **NFR-07** | **Ketersediaan & Toleransi Kegagalan** | Koneksi DB memakai inisialisasi *lazy* dengan percobaan ulang otomatis; Chatbot AI otomatis fallback ke *Smart Katalog AI* jika layanan LLM eksternal gagal; endpoint `/health` & `/api-docs` tetap aktif meski DB bermasalah. |
| **NFR-08** | **Maintainability & Portabilitas** | Pemisahan tanggung jawab ketat dalam 11 folder `src/`, konfigurasi terpusat di `src/config/env.js`, serta kompatibel untuk dijalankan di localhost, Vercel serverless, dan VPS Linux (PM2 + Nginx + Tailscale). |
| **NFR-09** | **Testability & Kualitas Kode** | Minimal 80% *statement/line coverage* melalui Jest + Supertest yang terisolasi pada SQLite in-memory (capaian aktual: **6 suite, 55/55 test lulus, ~85% statements coverage**). |
| **NFR-10** | **Privasi & Manajemen Rahasia** | Seluruh file `.env*` dikecualikan di `.gitignore` dan tidak tersimpan pada repository GitHub publik. |

---

## 5. Kebutuhan Antarmuka Eksternal

1. **Antarmuka Pengguna (*Web Client* & *Swagger UI*)**:
   - Portal Web responsif di `/` (`public/index.html`, `styles.css`, `app.js`).
   - Dokumentasi interaktif Swagger UI di `/api-docs` dengan autentikasi `bearerAuth`.
2. **Antarmuka Perangkat Lunak**:
   - **Supabase PostgreSQL**: protokol PostgreSQL over TLS/SSL melalui Sequelize ORM (`pg` + `pg-hstore`).
   - **Supabase Storage**: REST SDK `@supabase/supabase-js` untuk unggah cover ke bucket publik `book-covers`.
   - **Google Gemini API / OpenAI API** *(opsional)*: HTTPS JSON dengan timeout terkontrol (`AbortController`) untuk fitur EduBot AI.
3. **Antarmuka Komunikasi**:
   - HTTPS (TLS) pada deployment publik Vercel / Nginx + Certbot.
   - WireGuard VPN privat (**Tailscale** `100.x.y.z`) untuk komunikasi Gateway → Backend privat pada arsitektur VPS.

---

## 6. Rancangan Data & Model Basis Data

Sistem menggunakan **8 tabel berelasi** pada PostgreSQL (rincian lengkap atribut, tipe data, indeks, dan diagram tersedia di [`docs/ERD.md`](ERD.md)):
1. `users` — akun pengguna & peran RBAC (`admin`, `pustakawan`, `anggota`).
2. `refresh_tokens` — hash SHA-256 refresh token, waktu kedaluwarsa, dan status pencabutan (1:N dari `users`).
3. `authors` — data penulis buku.
4. `categories` — kategori buku & slug unik.
5. `books` — katalog buku, ISBN unik, stok (`total_copies`, `available_copies`), lokasi rak, `cover_url`, dan FK `author_id` (1:N dari `authors`).
6. `book_categories` — tabel pivot relasi Many-to-Many (`books` ↔ `categories`).
7. `loans` — transaksi peminjaman/pengembalian, status (`dipinjam`, `dikembalikan`, `terlambat`), dan `fine_amount`.
8. `reviews` — ulasan & rating (`1–5`) dengan constraint unik `(user_id, book_id)`.

---

## 7. Matriks Ketertelusuran (*Requirements Traceability Matrix*)

| Kebutuhan | Endpoint / Komponen | File Pengujian Otomatis | Status |
| --- | --- | --- | :---: |
| FR-01 s.d. FR-05 | `/api/v1/auth/*`, `authService.js`, `jwt.js` | `tests/unit/jwt.test.js`, `tests/integration/auth.test.js` | ✅ Terverifikasi |
| FR-06, NFR-01–04 | `authenticate.js`, `authorize.js`, `rateLimiter.js`, `validate.js` | `tests/integration/auth.test.js` | ✅ Terverifikasi |
| FR-07 s.d. FR-10 | `/api/v1/authors`, `/categories`, `/books`, `/books/:id/cover` | `tests/unit/services.test.js`, `tests/integration/cruds.test.js` | ✅ Terverifikasi |
| FR-11 s.d. FR-14 | `/api/v1/loans`, `/loans/:id/return`, `fineCalculator.js` | `tests/unit/fineCalculator.test.js`, `tests/integration/cruds.test.js` | ✅ Terverifikasi |
| FR-15 s.d. FR-17 | `/api/v1/reviews`, `/reviews/books/:bookId/summary`, `/users` | `tests/integration/cruds.test.js` | ✅ Terverifikasi |
| FR-18 | `api/gateway.js`, `gatewayGuard.js`, `vercel.json` | `tests/unit/services.test.js`, `tests/integration/auth.test.js` | ✅ Terverifikasi |
| FR-19 | `/api/v1/chat/status`, `/api/v1/chat`, `chatService.js` | `tests/integration/chat.test.js` | ✅ Terverifikasi |
| FR-20, FR-21 | `public/*`, `/api-docs`, `/openapi.json`, `/api/v1/health` | `tests/integration/cruds.test.js` | ✅ Terverifikasi |

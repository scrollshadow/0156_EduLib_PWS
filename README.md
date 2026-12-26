# EduLib — Sistem Informasi & REST API Perpustakaan Pendidikan

> Final Project **Pengembangan Web Service (PWS)** — NIM **0156** — GitHub [`scrollshadow`](https://github.com/scrollshadow)

EduLib adalah REST API manajemen data perpustakaan sekolah/kampus: katalog buku, penulis, kategori,
peminjaman & pengembalian (dengan denda otomatis), ulasan buku, serta manajemen pengguna berbasis peran
(Admin, Pustakawan, Anggota).

## Tech Stack (rencana)

| Lapisan | Teknologi |
| --- | --- |
| Runtime & Framework | Node.js 18+, Express.js 5 |
| Database & ORM | PostgreSQL (Supabase), Sequelize ORM, sequelize-cli (migration & seeder) |
| Keamanan | bcrypt, JWT (access + refresh token), helmet, cors, express-rate-limit |
| Validasi | Joi |
| Upload | Multer + Supabase Storage |
| Dokumentasi | Swagger / OpenAPI 3 (`/api-docs`), Postman Collection |
| Testing | Jest + Supertest (+ coverage) |
| Deployment | Vercel (serverless) + Supabase, VPS (PM2 + Nginx), Tailscale |

## Menjalankan di lokal

```bash
npm install
cp .env.example .env   # lalu isi konfigurasi PostgreSQL/Supabase & JWT sendiri
npm run db:migrate     # jalankan 8 tabel migrasi
npm run db:seed        # isi data awal (akun demo, katalog, pinjaman, ulasan)
npm run dev
```

### Akun Demo (hasil `npm run db:seed`)

| Peran | Email | Password |
| --- | --- | --- |
| Admin | `admin@edulib.ac.id` | `Admin123!` |
| Pustakawan | `pustakawan@edulib.ac.id` | `Pustakawan123!` |
| Anggota 1 | `anggota@edulib.ac.id` | `Anggota123!` |
| Anggota 2 | `budi@edulib.ac.id` | `Anggota123!` |

## Log Progress Mingguan

| Minggu | Target | Status |
| --- | --- | --- |
| 1 | Setup proyek, desain database (`docs/ERD.md`, `docs/USE_CASE.md`), Express skeleton, response envelope, error handler, 8 migrasi, 8 model berelasi, dan seeder | ✅ Selesai |
| 2 | Auth JWT + refresh rotation/revocation, RBAC, keamanan (helmet, cors, Joi, rate limit), dan 6 modul CRUDS (`books`, `authors`, `categories`, `loans`, `reviews`, `users`) + upload cover Supabase Storage | ✅ Selesai |
| 3 | API Gateway, Swagger, Postman, testing | 🚧 Berjalan |
| 4 | Web client, deployment (Vercel, VPS PM2 + Nginx, Tailscale), laporan | ⏳ Belum |

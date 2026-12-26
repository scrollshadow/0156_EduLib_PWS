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
cp .env.example .env   # lalu isi nilai sendiri
npm run dev
```

## Log Progress Mingguan

| Minggu | Target | Status |
| --- | --- | --- |
| 1 | Setup proyek, desain database (ERD, Use Case), migration, model, seeder | 🚧 Berjalan |
| 2 | Auth JWT + RBAC, keamanan, 6 modul CRUDS | ⏳ Belum |
| 3 | API Gateway, Swagger, Postman, testing | ⏳ Belum |
| 4 | Web client, deployment (Vercel, VPS PM2 + Nginx, Tailscale), laporan | ⏳ Belum |

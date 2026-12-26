# Panduan Deployment, Jaringan Privat Tailscale, & Demo Presentasi — EduLib

Dokumen ini mencakup panduan end-to-end untuk **CPMK 5** dan **Bukti UCP 2**:
1. Setup database & storage di **Supabase**
2. Deployment serverless di **Vercel** (Express API Gateway + Swagger UI + Web Client)
3. Deployment server di **VPS** (**PM2** + **Nginx** Reverse Proxy)
4. Setup jaringan privat **Tailscale** & verifikasi akses layanan privat
5. **Panduan Demo Presentasi (15–30 menit)**, verifikasi individual, dan **Troubleshooting**

---

## 1. Setup Supabase (PostgreSQL + Storage)

1. Buka <https://supabase.com/dashboard> → buat proyek baru (mis. `edulib-0156`, region `Southeast Asia (Singapore)`).
2. **Ambil Connection String PostgreSQL**:
   - Masuk ke **Project Settings → Database → Connect → Connection string → Transaction pooler (port `6543`)**.
   - Salin URI (format `postgresql://postgres.<ref>:<PASSWORD>@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres`).
3. **Buat Bucket Storage untuk Cover Buku**:
   - Masuk ke **Storage → New bucket** → nama: `book-covers` → centang **Public bucket** → Create.
   - Ambil `Project URL` dan `service_role` key dari **Project Settings → API** (jangan pernah taruh key ini di repo Git!).
4. **Jalankan Migration & Seeder ke Supabase dari komputer lokal**:
   ```bash
   cp .env.example .env
   # Isi DATABASE_URL, JWT_ACCESS_SECRET, JWT_REFRESH_SECRET, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
   npm run db:migrate
   npm run db:seed
   ```
   Verifikasi di **Supabase Table Editor**: seluruh 8 tabel (`users`, `refresh_tokens`, `authors`, `categories`, `books`, `book_categories`, `loans`, `reviews`) beserta data awal sudah terisi.

---

## 2. Deployment Serverless ke Vercel

1. Masuk ke <https://vercel.com> → **Add New Project** → impor repository `scrollshadow/0156_EduLib_PWS`.
2. Konfigurasi build: biarkan default (`vercel.json` di root otomatis mengatur serverless entry point `api/gateway.js` dan rewrites untuk `/api/*`, `/api-docs`, `/openapi.json`, serta file statis `public/`).
3. Tambahkan **Environment Variables** (Settings → Environment Variables untuk *Production* & *Preview*):

| Variabel | Contoh / Keterangan |
| --- | --- |
| `NODE_ENV` | `production` |
| `DATABASE_URL` | URI PostgreSQL Transaction Pooler Supabase (port `6543`) |
| `DB_SSL` | `true` |
| `JWT_ACCESS_SECRET` | String acak kuat ≥ 32 karakter (`openssl rand -hex 32`) |
| `JWT_REFRESH_SECRET` | String acak kuat berbeda ≥ 32 karakter |
| `JWT_ACCESS_EXPIRES_IN` | `15m` |
| `JWT_REFRESH_EXPIRES_DAYS` | `7` |
| `CORS_ORIGINS` | `https://<domain-vercel-anda>.vercel.app` (atau `*` saat demo) |
| `SUPABASE_URL` | `https://<ref>.supabase.co` |
| `SUPABASE_SERVICE_ROLE_KEY` | Service role key dari Supabase |
| `SUPABASE_BUCKET` | `book-covers` |

4. Klik **Deploy**, lalu verifikasi 5 URL produksi berikut:
   - `https://<domain>.vercel.app/` → Web Client EduLib
   - `https://<domain>.vercel.app/api-docs` → Swagger UI interaktif
   - `https://<domain>.vercel.app/openapi.json` → Spesifikasi OpenAPI 3.0.3 (41 operasi)
   - `https://<domain>.vercel.app/api/v1/health` → `{ "success": true, "data": { "status": "ok" } }`
   - `https://<domain>.vercel.app/api/gateway/status` → header `X-Gateway: EduLib-API-Gateway`

---

## 3. Deployment VPS (PM2 + Nginx Reverse Proxy)

### 3.1 Persiapan VPS (Ubuntu 22.04/24.04)
```bash
# Install Node.js 20 LTS, Nginx, dan PM2
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs nginx git ufw
sudo npm install -g pm2

# Clone repo dan install dependency produksi
sudo mkdir -p /var/www/edulib && sudo chown $USER:$USER /var/www/edulib
git clone https://github.com/scrollshadow/0156_EduLib_PWS.git /var/www/edulib
cd /var/www/edulib
npm ci --omit=dev
cp .env.example .env && nano .env   # isi kredensial produksi
mkdir -p logs
```

### 3.2 Jalankan dengan PM2
```bash
# Jalankan gateway + backend dalam cluster mode
pm2 start deploy/ecosystem.config.js --only edulib-api-gateway --env production
pm2 save
pm2 startup   # salin dan jalankan perintah sudo yang ditampilkan PM2

# Verifikasi status & log
pm2 status
pm2 logs edulib-api-gateway --lines 30
curl -i http://127.0.0.1:3000/api/v1/health
```

### 3.3 Konfigurasi Nginx Reverse Proxy + SSL
```bash
sudo cp deploy/nginx.conf /etc/nginx/sites-available/edulib
sudo nano /etc/nginx/sites-available/edulib   # sesuaikan server_name dengan domain/IP
sudo ln -sf /etc/nginx/sites-available/edulib /etc/nginx/sites-enabled/edulib
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t
sudo systemctl reload nginx

# Opsional SSL HTTPS (jika menggunakan domain publik)
sudo apt-get install -y certbot python3-certbot-nginx
sudo certbot --nginx -d edulib.example.com
```

---

## 4. Setup Jaringan Privat Tailscale & Verifikasi Layanan Privat

Tailscale membentuk mesh VPN privat terenkripsi (WireGuard) sehingga backend internal EduLib (port `4000` atau admin panel/monitoring) hanya dapat diakses oleh perangkat terotorisasi dalam tailnet — **tidak terekspos ke internet publik**.

### 4.1 Arsitektur Split Gateway → Private Backend via Tailscale

```text
[Client / Browser / Postman]
         │ HTTPS (Publik)
         ▼
[API Gateway (Nginx / Vercel / Node)]  ──(Tailscale Mesh 100.x.y.z)──►  [VPS Backend Privat :4000]
                                                                                  │ SSL
                                                                                  ▼
                                                                        [Supabase PostgreSQL]
```

### 4.2 Instalasi Tailscale di VPS & Laptop Penguji
```bash
# Di VPS Ubuntu:
curl -fsSL https://tailscale.com/install.sh | sh
sudo tailscale up --ssh --advertise-tags=tag:edulib-server

# Catat IP Tailscale VPS (berawalan 100.x.y.z):
tailscale ip -4
```
Di laptop Windows/macOS penguji, instal Tailscale Client dari <https://tailscale.com/download> lalu login menggunakan akun tailnet yang sama.

### 4.3 Mengunci Firewall VPS agar Port Backend Privat Hanya Bisa Diakses via Tailscale
```bash
# Jalankan backend privat di port 4000:
pm2 start deploy/ecosystem.config.js --only edulib-backend-private --env production

# Kunci UFW: izinkan HTTP/HTTPS publik (Nginx) dan akses penuh hanya dari tailscale0
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw allow in on tailscale0 to any port 4000 proto tcp comment 'EduLib private backend via Tailscale'
sudo ufw allow in on tailscale0 to any port 22 proto tcp comment 'SSH via Tailscale'
sudo ufw enable
sudo ufw status verbose
```

### 4.4 Menghubungkan Gateway ke Backend Privat (Mode Reverse Proxy)
Pada instance Gateway (`.env`), atur:
```env
SERVER_MODE=gateway
GATEWAY_UPSTREAM_URL=http://100.x.y.z:4000
```
Saat diaktifkan, `api/gateway.js` otomatis beralih ke mode `proxy` (`X-Gateway-Mode: proxy`), memvalidasi header `Authorization: Bearer <JWT>` & rate limit di edge, lalu meneruskan request ke backend privat melalui tunnel WireGuard Tailscale.

### 4.5 Bukti Verifikasi Akses Jaringan Privat (UCP 2)
Jalankan 4 perintah berikut dan tangkap layar (screenshot) hasilnya sebagai bukti UCP 2:
```bash
# 1. Pastikan node VPS & laptop penguji berstatus online di tailnet
tailscale status

# 2. Uji konektivitas terenkripsi antar node
tailscale ping <TAILSCALE_IP_VPS>

# 3. Akses layanan privat melalui IP Tailscale -> HARUS 200 OK
curl -i http://<TAILSCALE_IP_VPS>:4000/api/v1/health

# 4. Uji akses port 4000 lewat IP PUBLIK VPS -> HARUS timeout / connection refused (terblokir UFW)
curl --max-time 5 http://<PUBLIC_IP_VPS>:4000/api/v1/health
```

---

## 5. Panduan Demo Presentasi (15–30 Menit) & Verifikasi Individual

### Susunan Demo Runtut (20 Menit)
| Menit | Topik | Aksi Demo | Bukti Rubrik |
| --- | --- | --- | --- |
| 00–03 | Arsitektur & Repo | Tunjukkan GitHub `scrollshadow/0156_EduLib_PWS` (32 commit bertahap), struktur layered `src/`, `docs/ERD.md`, `docs/USE_CASE.md` | Konsistensi & Desain |
| 03–07 | Auth, Token Lifecycle & Gateway | Uji `GET /api/gateway/status`, `POST /auth/login`, `GET /auth/me`, `POST /auth/refresh` (rotasi), uji reuse token lama → `401`, `POST /auth/logout` (revocation) | CPMK 4 (30%) |
| 07–10 | RBAC & Rate Limit | Login sebagai `anggota` → akses `GET /users` → `403 Forbidden`; kirim header `Authorization: Basic x` → `401` ditolak langsung oleh Gateway (`X-Gateway`) | CPMK 4 (30%) |
| 10–15 | 6 Modul CRUDS & Transaksi | Di Swagger UI (`/api-docs`) & Web Client (`/`): cari buku multi-field, pinjam buku (stok turun), kembalikan terlambat (denda terhitung & stok kembali), tulis ulasan (rata-rata rating naik) | RESTful API (40%) |
| 15–18 | Testing & Coverage | Jalankan `npm test -- --coverage` (5 suites, 47 test lulus, ~85% coverage) & tunjukkan `docs/TEST_REPORT.md` + Postman Collection | CPMK 5 (30%) |
| 18–20 | Deployment & Tailscale | Akses URL live Vercel + Swagger UI online, tunjukkan `deploy/ecosystem.config.js`, `deploy/nginx.conf`, serta `tailscale status` & `curl` privat | CPMK 5 & UCP 2 |

### Peta Kode untuk Pertanyaan Verifikasi Individual Dosen
- **Di mana transaksi stok buku & anti race-condition?** → `src/services/loanService.js` (`createLoan` & `returnLoan` menggunakan `db.sequelize.transaction` + `transaction.LOCK.UPDATE` pada PostgreSQL).
- **Bagaimana pencegahan kebocoran `password_hash`?** → `defaultScope: { attributes: { exclude: ['password_hash'] } }` pada `src/models/User.js` dan `toSafeObject()`.
- **Bagaimana refresh token disimpan & dicabut?** → Di-hash SHA-256 (`src/utils/jwt.js:hashToken`) sebelum disimpan di tabel `refresh_tokens`; rotasi & reuse detection di `src/services/authService.js:refresh`.
- **Apa bedanya guard di Gateway vs Middleware Backend?** → `src/middlewares/gatewayGuard.js` menyaring format `Authorization: Bearer <JWT>`, path traversal, dan gateway rate limit di edge **sebelum** request diteruskan/menyentuh DB; `src/middlewares/authenticate.js` memverifikasi signature JWT & status `is_active` user di DB.

---

## 6. Troubleshooting

| Gejala / Error | Penyebab Umum | Solusi |
| --- | --- | --- |
| `self-signed certificate in certificate chain` saat konek Supabase | Parameter `?sslmode=require` pada URL Supabase berkonflik dengan `pg` v8 | Sudah ditangani otomatis oleh `sanitizeUrl()` di `src/config/database.js`; pastikan `DB_SSL=true`. |
| `503 Service Unavailable` saat `POST /books/:id/cover` | `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` belum diisi di `.env` / Vercel | Isi kedua variabel tersebut dan pastikan bucket `book-covers` sudah dibuat (public). |
| `401` di Swagger UI walau token sudah dimasukkan | Memasukkan awalan `Bearer ` di kotak Authorize Swagger | Masukkan **hanya token JWT-nya** tanpa kata `Bearer ` (Swagger otomatis menambahkan prefix). |
| `429 Too Many Requests` saat menguji login berulang | Terkena `authLimiter` (default 10 req / 15 menit) | Tunggu jendela waktu habis atau naikkan sementara `AUTH_RATE_LIMIT_MAX` di `.env` lokal. |
| `409 Conflict` saat menghapus penulis / kategori / buku / user | Masih ada data relasi (buku atau riwayat pinjaman) yang bergantung | Hapus/lepaskan relasi terlebih dahulu, atau nonaktifkan akun (`is_active: false`) untuk user berpinjaman. |
| `502 Bad Gateway` pada mode proxy Tailscale | Proses backend port 4000 mati atau tunnel Tailscale belum terhubung | Cek `pm2 status`, `tailscale status`, dan `curl http://<TAILSCALE_IP>:4000/api/v1/health`. |
| `EADDRINUSE: address already in use :::3000` | Port 3000 sedang dipakai proses lain | Ubah `PORT` di `.env` atau hentikan proses lama (`pm2 stop all`). |

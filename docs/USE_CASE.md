# Use Case Diagram & Skenario — EduLib

Dokumen ini memetakan **3 aktor utama** (`Admin`, `Pustakawan`, `Anggota`) — ditambah aktor pendukung
`Pengunjung` (guest belum login) — ke seluruh fitur sistem EduLib, beserta skenario tiap use case.

> File sumber: [`docs/diagrams/use_case.mmd`](diagrams/use_case.mmd) · Gambar siap tempel:
> [`docs/diagrams/use_case.png`](diagrams/use_case.png) / [`use_case.svg`](diagrams/use_case.svg)
>
> Catatan: Mermaid tidak memiliki tipe diagram *use case* resmi, sehingga digambar dengan `flowchart`
> (aktor = node 👤, use case = elips, batas sistem & subsistem = `subgraph`, relasi `«include»`/`«extend»`/generalisasi = garis putus-putus).
> Aktor abstrak **Pengguna Terautentikasi** dipakai untuk use case login/refresh/logout/profil; `Anggota` dan `Pustakawan`
> mewarisinya, sedangkan `Admin` mewarisi seluruh kemampuan `Pustakawan` (generalisasi aktor).

## 1. Diagram Use Case

```mermaid
flowchart LR
    Pengunjung(["👤 Pengunjung (Guest)"])
    Anggota(["👤 Anggota"])
    Pengguna(["👤 Pengguna Terautentikasi"])

    subgraph EduLib["Sistem EduLib — REST API Perpustakaan"]
        subgraph AUTH["Autentikasi & Token"]
            UC01(["UC-01 Registrasi Akun"])
            UC02(["UC-02 Login"])
            UC03(["UC-03 Refresh Token"])
            UC04(["UC-04 Logout / Revoke Token"])
            UC05(["UC-05 Lihat Profil (Me)"])
        end
        subgraph KATALOG["Katalog"]
            UC06(["UC-06 Cari & Lihat Katalog Buku"])
            UC07(["UC-07 Lihat Penulis & Kategori"])
            UC08(["UC-08 Kelola Buku (CRUD)"])
            UC09(["UC-09 Upload Cover Buku"])
            UC10(["UC-10 Kelola Penulis (CRUD)"])
            UC11(["UC-11 Kelola Kategori (CRUD)"])
        end
        subgraph SIRKULASI["Sirkulasi"]
            UC12(["UC-12 Ajukan Peminjaman"])
            UC13(["UC-13 Riwayat Pinjaman Sendiri"])
            UC14(["UC-14 Kelola Peminjaman & Pengembalian"])
            UC15(["UC-15 Hitung Denda Keterlambatan"])
        end
        subgraph ULASAN["Ulasan"]
            UC16(["UC-16 Kelola Ulasan Sendiri"])
            UC17(["UC-17 Lihat Ulasan & Rata-rata Rating"])
            UC18(["UC-18 Moderasi Ulasan"])
        end
        subgraph USERS["Manajemen Pengguna"]
            UC19(["UC-19 Kelola Anggota"])
            UC20(["UC-20 Kelola Semua Pengguna & Peran"])
        end
    end

    Pustakawan(["👤 Pustakawan"])
    Admin(["👤 Admin"])

    Pengunjung --- UC01
    Pengunjung --- UC02
    Pengunjung --- UC06
    Pengunjung --- UC07
    Pengunjung --- UC17

    Pengguna --- UC02
    Pengguna --- UC03
    Pengguna --- UC04
    Pengguna --- UC05

    Anggota --- UC12
    Anggota --- UC13
    Anggota --- UC16
    Anggota -. "generalisasi" .-> Pengguna

    UC08 --- Pustakawan
    UC09 --- Pustakawan
    UC10 --- Pustakawan
    UC11 --- Pustakawan
    UC14 --- Pustakawan
    UC18 --- Pustakawan
    UC19 --- Pustakawan
    UC20 --- Admin
    Pustakawan -. "generalisasi" .-> Pengguna
    Admin -. "generalisasi" .-> Pustakawan

    UC12 -. "«include»" .-> UC06
    UC14 -. "«include»" .-> UC15
    UC09 -. "«extend»" .-> UC08
    UC20 -. "«include»" .-> UC19
```

## 2. Deskripsi Aktor

| Aktor | Deskripsi | Hak Akses (RBAC) |
| --- | --- | --- |
| **Admin** | Pengelola sistem secara penuh. | Akses penuh semua resource, termasuk membuat/mengubah/menghapus pengguna dan mengubah peran. Mewarisi seluruh kemampuan Pustakawan. |
| **Pustakawan** | Petugas perpustakaan. | Kelola buku, penulis, kategori, upload cover, transaksi peminjaman/pengembalian, moderasi ulasan, kelola akun anggota. |
| **Anggota** | Siswa/mahasiswa/guru terdaftar. | Melihat & mencari katalog, mengajukan peminjaman untuk diri sendiri, melihat riwayat pinjaman sendiri, mengelola ulasan sendiri. |
| **Pengunjung** | Pengguna belum login. | Registrasi, login, melihat katalog/penulis/kategori/ulasan (endpoint `GET` publik). |

## 3. Matriks Use Case × Endpoint × Aktor

| Kode | Use Case | Endpoint | Admin | Pustakawan | Anggota | Guest |
| --- | --- | --- | :-: | :-: | :-: | :-: |
| UC-01 | Registrasi akun | `POST /api/v1/auth/register` | – | – | – | ✅ |
| UC-02 | Login | `POST /api/v1/auth/login` | ✅ | ✅ | ✅ | ✅ |
| UC-03 | Refresh token | `POST /api/v1/auth/refresh` | ✅ | ✅ | ✅ | – |
| UC-04 | Logout / revoke | `POST /api/v1/auth/logout` | ✅ | ✅ | ✅ | – |
| UC-05 | Profil | `GET /api/v1/auth/me` | ✅ | ✅ | ✅ | – |
| UC-06 | Cari & lihat katalog | `GET /api/v1/books`, `GET /api/v1/books/:id` | ✅ | ✅ | ✅ | ✅ |
| UC-07 | Lihat penulis & kategori | `GET /api/v1/authors[/:id[/books]]`, `GET /api/v1/categories[/:id[/books]]` | ✅ | ✅ | ✅ | ✅ |
| UC-08 | Kelola buku | `POST/PUT/DELETE /api/v1/books[/:id]` | ✅ | ✅ | ❌ 403 | ❌ 401 |
| UC-09 | Upload cover | `POST /api/v1/books/:id/cover` | ✅ | ✅ | ❌ 403 | ❌ 401 |
| UC-10 | Kelola penulis | `POST/PUT/DELETE /api/v1/authors[/:id]` | ✅ | ✅ | ❌ 403 | ❌ 401 |
| UC-11 | Kelola kategori | `POST/PUT/DELETE /api/v1/categories[/:id]` | ✅ | ✅ | ❌ 403 | ❌ 401 |
| UC-12 | Ajukan peminjaman | `POST /api/v1/loans` | ✅ | ✅ | ✅ (diri sendiri) | ❌ 401 |
| UC-13 | Riwayat pinjaman sendiri | `GET /api/v1/loans` (otomatis difilter), `GET /api/v1/loans/:id` | ✅ | ✅ | ✅ (milik sendiri) | ❌ 401 |
| UC-14 | Kelola peminjaman & pengembalian | `PUT /api/v1/loans/:id`, `PATCH /api/v1/loans/:id/return`, `DELETE /api/v1/loans/:id` | ✅ | ✅ (hapus: admin) | ❌ 403 | ❌ 401 |
| UC-15 | Hitung denda | otomatis di `PATCH /loans/:id/return` & sinkronisasi status `terlambat` | ✅ | ✅ | – | – |
| UC-16 | Kelola ulasan sendiri | `POST /api/v1/reviews`, `PUT/DELETE /api/v1/reviews/:id` | – | – | ✅ | ❌ 401 |
| UC-17 | Lihat ulasan & rata-rata | `GET /api/v1/reviews`, `GET /api/v1/reviews/books/:bookId/summary` | ✅ | ✅ | ✅ | ✅ |
| UC-18 | Moderasi ulasan | `DELETE /api/v1/reviews/:id` | ✅ | ✅ | (milik sendiri) | ❌ 401 |
| UC-19 | Kelola anggota | `GET/POST/PUT /api/v1/users[/:id]` (peran `anggota`) | ✅ | ✅ | ❌ 403 | ❌ 401 |
| UC-20 | Kelola semua pengguna & peran | `POST/PUT/DELETE /api/v1/users[/:id]` (semua peran) | ✅ | ❌ 403 | ❌ 403 | ❌ 401 |

## 4. Skenario Use Case

### UC-01 Registrasi Akun
- **Aktor**: Pengunjung · **Prasyarat**: belum memiliki akun.
- **Alur utama**: (1) Pengunjung mengirim `name`, `email`, `password`. (2) Sistem memvalidasi input (Joi).
  (3) Sistem memastikan email belum terdaftar. (4) Password di-hash dengan bcrypt, `member_code` dibuat otomatis,
  peran diset `anggota`. (5) Sistem mengembalikan **201** beserta profil dan pasangan token.
- **Alur alternatif**: input tidak valid → **400**; email sudah terdaftar → **409**; terlalu banyak percobaan → **429**.

### UC-02 Login
- **Aktor**: semua pengguna · **Alur utama**: kirim `email` + `password` → sistem membandingkan hash bcrypt →
  menerbitkan **access token** (JWT 15 menit) dan **refresh token** (JWT 7 hari, hash disimpan di `refresh_tokens`) → **200**.
- **Alternatif**: kredensial salah → **401**; akun nonaktif → **403**; brute force → **429** (rate limit khusus auth).

### UC-03 Refresh Token
- **Alur utama**: kirim `refreshToken` → sistem memverifikasi tanda tangan & masa berlaku JWT, mencari hash di DB,
  memastikan `is_revoked = false` dan `expires_at` belum lewat → token lama dicabut (rotasi) → pasangan token baru **200**.
- **Alternatif**: token tidak valid/kedaluwarsa/dicabut → **401**. Penggunaan ulang token yang sudah dicabut
  dianggap indikasi pencurian → seluruh refresh token milik user dicabut.

### UC-04 Logout / Revoke Token
- **Alur utama**: kirim `refreshToken` → sistem menandai `is_revoked = true` → **200**. Token tersebut tidak bisa dipakai refresh lagi.
- **Alternatif**: body kosong → **400**; token tidak dikenal → **401**.

### UC-05 Lihat Profil
- **Alur**: kirim header `Authorization: Bearer <access_token>` → sistem mengembalikan profil + ringkasan pinjaman aktif.
- **Alternatif**: tanpa token / format salah / token kedaluwarsa → **401**.

### UC-06 Cari & Lihat Katalog Buku
- **Alur**: `GET /books?q=&author=&category=&year=&available=true&page=&limit=&sort=&order=` → daftar buku
  ber-pagination (`meta.page`, `meta.total`, `meta.totalPages`) beserta penulis & kategori. Detail buku memuat
  rata-rata rating dan jumlah ulasan.
- **Alternatif**: parameter tidak valid → **400**; ID buku tidak ada → **404**.

### UC-07 Lihat Penulis & Kategori
- **Alur**: daftar/detail penulis dan kategori, termasuk `GET /authors/:id/books` dan `GET /categories/:id/books`.

### UC-08 Kelola Buku
- **Aktor**: Pustakawan, Admin · **Alur**: tambah buku (ISBN unik, `author_id` valid, `category_ids`), ubah, hapus.
- **Alternatif**: ISBN duplikat → **409**; penulis/kategori tidak ada → **404**; buku masih punya riwayat pinjaman → **409**;
  anggota mencoba → **403**.

### UC-09 Upload Cover Buku (extend UC-08)
- **Alur**: `multipart/form-data` field `cover` (JPG/PNG/WEBP ≤ 2 MB) → Multer (memory) → Supabase Storage bucket
  `book-covers` → `cover_url` diperbarui → **200**.
- **Alternatif**: file bukan gambar / terlalu besar / tidak dikirim → **400**; storage belum dikonfigurasi → **503**.

### UC-10 / UC-11 Kelola Penulis & Kategori
- **Alur**: CRUDS + pencarian (`q`) + pagination. Slug kategori dibuat otomatis.
- **Alternatif**: nama kategori duplikat → **409**; penulis masih memiliki buku → **409** saat dihapus.

### UC-12 Ajukan Peminjaman (include UC-06)
- **Aktor**: Anggota (untuk diri sendiri), Pustakawan/Admin (untuk anggota tertentu via `user_id`).
- **Alur**: pilih buku dari katalog → `POST /loans { book_id }` → dalam **transaksi DB**: kunci baris buku, cek
  `available_copies > 0`, cek batas pinjaman aktif (default 3), cek tidak sedang meminjam buku yang sama →
  kurangi `available_copies` → buat loan `dipinjam` dengan `due_date = loan_date + 7 hari` → **201**.
- **Alternatif**: stok habis / sudah meminjam buku sama / melebihi batas → **409**; buku tidak ada → **404**.

### UC-13 Riwayat Pinjaman Sendiri
- **Alur**: `GET /loans` oleh anggota otomatis hanya menampilkan pinjaman miliknya; `GET /loans/:id` milik orang lain → **403**.

### UC-14 Kelola Peminjaman & Pengembalian (include UC-15)
- **Alur**: pustakawan melihat semua pinjaman (filter `status`, `user_id`, `book_id`, `q`), memperpanjang `due_date` /
  menambah catatan (`PUT`), memproses pengembalian (`PATCH /loans/:id/return`) → dalam transaksi: set `return_date`,
  hitung denda, status `dikembalikan`, tambah `available_copies`.
- **Alternatif**: pinjaman sudah dikembalikan → **409**; anggota mencoba → **403**.

### UC-15 Hitung Denda Keterlambatan
- **Alur**: `fine = hari_terlambat × Rp1.000` (dapat dikonfigurasi `LOAN_FINE_PER_DAY`). Pinjaman aktif yang lewat jatuh tempo
  otomatis berstatus `terlambat` dengan estimasi denda berjalan.

### UC-16 Kelola Ulasan Sendiri
- **Alur**: anggota yang pernah meminjam buku dapat membuat ulasan (rating 1–5 + komentar), mengubah, dan menghapus ulasan miliknya.
- **Alternatif**: belum pernah meminjam → **403**; ulasan ganda untuk buku sama → **409**; rating di luar 1–5 → **400**;
  mengubah ulasan orang lain → **403**.

### UC-17 Lihat Ulasan & Rata-rata Rating
- **Alur**: `GET /reviews?book_id=` (publik) dan `GET /reviews/books/:bookId/summary` → rata-rata, jumlah, dan distribusi bintang.

### UC-18 Moderasi Ulasan
- **Alur**: Pustakawan/Admin dapat menghapus ulasan yang melanggar aturan.

### UC-19 Kelola Anggota (Pustakawan, Admin)
- **Alur**: daftar & cari pengguna (`q`, `role`, `is_active`), buat akun anggota, ubah data/nonaktifkan anggota.
- **Alternatif**: Pustakawan mengubah akun admin/pustakawan → **403**; email duplikat → **409**.

### UC-20 Kelola Semua Pengguna & Peran (Admin)
- **Alur**: Admin membuat pengguna dengan peran apa pun, mengubah peran, menghapus pengguna.
- **Alternatif**: Admin menghapus dirinya sendiri → **400**; pengguna masih memiliki riwayat pinjaman → **409** (disarankan nonaktifkan).

## 5. Cara Menempel ke Google Docs
1. Gunakan [`docs/diagrams/use_case.png`](diagrams/use_case.png) → *Insert → Image → Upload from computer*.
2. Alternatif: salin blok Mermaid ke <https://mermaid.live> → *Actions → PNG/SVG* → sisipkan ke dokumen.
3. Render ulang: `npx -y @mermaid-js/mermaid-cli -i docs/diagrams/use_case.mmd -o docs/diagrams/use_case.png -b white -s 2`.

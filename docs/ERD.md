# ERD & Kamus Data — EduLib

Dokumen ini menjelaskan rancangan basis data **EduLib** (PostgreSQL / Supabase) yang diimplementasikan
dengan **Sequelize Migration** (`src/migrations`), **Model + Association** (`src/models`), dan **Seeder** (`src/seeders`).

- Jumlah tabel: **8 tabel** (7 tabel entitas + 1 tabel pivot `book_categories`).
- Relasi **One-to-Many (1:N)**: `users → refresh_tokens`, `users → loans`, `users → reviews`,
  `authors → books`, `books → loans`, `books → reviews`.
- Relasi **Many-to-Many (M:N)**: `books ↔ categories` melalui pivot `book_categories`.
- Relasi M:N tidak langsung: `users ↔ books` melalui `loans` (transaksi) dan `reviews` (ulasan).

## 1. Diagram ERD (Mermaid)

> File sumber: [`docs/diagrams/erd.mmd`](diagrams/erd.mmd) · Gambar siap tempel: [`docs/diagrams/erd.png`](diagrams/erd.png) / [`erd.svg`](diagrams/erd.svg)

```mermaid
erDiagram
    USERS ||--o{ REFRESH_TOKENS : "memiliki"
    USERS ||--o{ LOANS : "meminjam"
    USERS ||--o{ REVIEWS : "menulis"
    AUTHORS ||--o{ BOOKS : "menulis"
    BOOKS ||--o{ BOOK_CATEGORIES : "dikelompokkan"
    CATEGORIES ||--o{ BOOK_CATEGORIES : "mengelompokkan"
    BOOKS ||--o{ LOANS : "dipinjam dalam"
    BOOKS ||--o{ REVIEWS : "diulas dalam"

    USERS {
        int id PK
        varchar name
        varchar email UK
        varchar password_hash
        enum role "admin | pustakawan | anggota"
        varchar member_code UK
        boolean is_active
        timestamptz created_at
        timestamptz updated_at
    }
    REFRESH_TOKENS {
        int id PK
        int user_id FK
        varchar token UK "SHA-256 hash"
        timestamptz expires_at
        boolean is_revoked
        timestamptz created_at
        timestamptz updated_at
    }
    AUTHORS {
        int id PK
        varchar name
        text biography
        varchar nationality
        timestamptz created_at
        timestamptz updated_at
    }
    CATEGORIES {
        int id PK
        varchar name UK
        varchar slug UK
        text description
        timestamptz created_at
        timestamptz updated_at
    }
    BOOKS {
        int id PK
        varchar isbn UK
        varchar title
        int author_id FK
        varchar publisher
        int published_year
        int total_copies
        int available_copies
        varchar shelf_location
        varchar cover_url
        timestamptz created_at
        timestamptz updated_at
    }
    BOOK_CATEGORIES {
        int book_id PK, FK
        int category_id PK, FK
    }
    LOANS {
        int id PK
        int user_id FK
        int book_id FK
        date loan_date
        date due_date
        date return_date
        enum status "dipinjam | dikembalikan | terlambat"
        int fine_amount
        text notes
        timestamptz created_at
        timestamptz updated_at
    }
    REVIEWS {
        int id PK
        int user_id FK
        int book_id FK
        smallint rating "1 - 5"
        text comment
        timestamptz created_at
        timestamptz updated_at
    }
```

## 2. Ringkasan Relasi & Kardinalitas

| Relasi | Kardinalitas | Foreign Key | Aturan `ON DELETE` | Asosiasi Sequelize |
| --- | --- | --- | --- | --- |
| users → refresh_tokens | 1 : N | `refresh_tokens.user_id` | CASCADE | `User.hasMany(RefreshToken)` / `RefreshToken.belongsTo(User)` |
| users → loans | 1 : N | `loans.user_id` | RESTRICT | `User.hasMany(Loan)` / `Loan.belongsTo(User)` |
| users → reviews | 1 : N | `reviews.user_id` | CASCADE | `User.hasMany(Review)` / `Review.belongsTo(User)` |
| authors → books | 1 : N | `books.author_id` | RESTRICT | `Author.hasMany(Book)` / `Book.belongsTo(Author)` |
| books ↔ categories | M : N | `book_categories.book_id`, `book_categories.category_id` | CASCADE | `Book.belongsToMany(Category, { through: BookCategory })` |
| books → loans | 1 : N | `loans.book_id` | RESTRICT | `Book.hasMany(Loan)` / `Loan.belongsTo(Book)` |
| books → reviews | 1 : N | `reviews.book_id` | CASCADE | `Book.hasMany(Review)` / `Review.belongsTo(Book)` |

> `RESTRICT` dipakai agar riwayat transaksi (peminjaman) dan data buku milik penulis tidak terhapus
> tanpa sengaja — API akan merespons **409 Conflict** bila penghapusan melanggar relasi.

## 3. Kamus Data

### 3.1 `users`
| Kolom | Tipe | Null | Kunci / Constraint | Keterangan |
| --- | --- | --- | --- | --- |
| id | INTEGER | Tidak | PK, auto increment | ID pengguna |
| name | VARCHAR(100) | Tidak | | Nama lengkap |
| email | VARCHAR(150) | Tidak | UNIQUE | Email login (disimpan lowercase) |
| password_hash | VARCHAR(255) | Tidak | | Hash bcrypt, tidak pernah dikirim di response |
| role | ENUM(`admin`,`pustakawan`,`anggota`) | Tidak | default `anggota` | Peran RBAC |
| member_code | VARCHAR(30) | Tidak | UNIQUE | Kode anggota, format `EDU-YYYY-XXXXXX` |
| is_active | BOOLEAN | Tidak | default `true` | Akun nonaktif tidak bisa login |
| created_at / updated_at | TIMESTAMPTZ | Tidak | | Timestamp otomatis |

### 3.2 `refresh_tokens`
| Kolom | Tipe | Null | Kunci / Constraint | Keterangan |
| --- | --- | --- | --- | --- |
| id | INTEGER | Tidak | PK | |
| user_id | INTEGER | Tidak | FK → users.id (CASCADE) | Pemilik token |
| token | VARCHAR(128) | Tidak | UNIQUE | **Hash SHA-256** dari refresh token JWT (token asli tidak disimpan) |
| expires_at | TIMESTAMPTZ | Tidak | INDEX | Waktu kedaluwarsa |
| is_revoked | BOOLEAN | Tidak | default `false` | `true` setelah logout / rotasi |
| created_at / updated_at | TIMESTAMPTZ | Tidak | | |

### 3.3 `authors`
| Kolom | Tipe | Null | Kunci / Constraint | Keterangan |
| --- | --- | --- | --- | --- |
| id | INTEGER | Tidak | PK | |
| name | VARCHAR(150) | Tidak | INDEX | Nama penulis |
| biography | TEXT | Ya | | Biografi singkat |
| nationality | VARCHAR(80) | Ya | | Kewarganegaraan |
| created_at / updated_at | TIMESTAMPTZ | Tidak | | |

### 3.4 `categories`
| Kolom | Tipe | Null | Kunci / Constraint | Keterangan |
| --- | --- | --- | --- | --- |
| id | INTEGER | Tidak | PK | |
| name | VARCHAR(100) | Tidak | UNIQUE | Nama kategori |
| slug | VARCHAR(120) | Tidak | UNIQUE | Slug URL (otomatis dari nama) |
| description | TEXT | Ya | | |
| created_at / updated_at | TIMESTAMPTZ | Tidak | | |

### 3.5 `books`
| Kolom | Tipe | Null | Kunci / Constraint | Keterangan |
| --- | --- | --- | --- | --- |
| id | INTEGER | Tidak | PK | |
| isbn | VARCHAR(20) | Tidak | UNIQUE | ISBN-10/13 |
| title | VARCHAR(255) | Tidak | INDEX | Judul buku |
| author_id | INTEGER | Tidak | FK → authors.id (RESTRICT) | Penulis (1:N) |
| publisher | VARCHAR(150) | Ya | | Penerbit |
| published_year | INTEGER | Ya | CHECK 1000 – tahun berjalan | Tahun terbit |
| total_copies | INTEGER | Tidak | default 1, ≥ 0 | Total eksemplar |
| available_copies | INTEGER | Tidak | default 1, 0 ≤ x ≤ total | Eksemplar tersedia (diubah via transaksi DB) |
| shelf_location | VARCHAR(50) | Ya | | Lokasi rak, mis. `A-01-03` |
| cover_url | VARCHAR(500) | Ya | | URL publik cover di Supabase Storage |
| created_at / updated_at | TIMESTAMPTZ | Tidak | | |

### 3.6 `book_categories` (pivot M:N)
| Kolom | Tipe | Null | Kunci / Constraint | Keterangan |
| --- | --- | --- | --- | --- |
| book_id | INTEGER | Tidak | PK (komposit), FK → books.id (CASCADE) | |
| category_id | INTEGER | Tidak | PK (komposit), FK → categories.id (CASCADE) | |

### 3.7 `loans`
| Kolom | Tipe | Null | Kunci / Constraint | Keterangan |
| --- | --- | --- | --- | --- |
| id | INTEGER | Tidak | PK | |
| user_id | INTEGER | Tidak | FK → users.id (RESTRICT) | Peminjam |
| book_id | INTEGER | Tidak | FK → books.id (RESTRICT) | Buku yang dipinjam |
| loan_date | DATE | Tidak | | Tanggal pinjam |
| due_date | DATE | Tidak | | Jatuh tempo (default `loan_date + 7 hari`) |
| return_date | DATE | Ya | | Tanggal kembali |
| status | ENUM(`dipinjam`,`dikembalikan`,`terlambat`) | Tidak | default `dipinjam`, INDEX | Status transaksi |
| fine_amount | INTEGER | Tidak | default 0 | Denda (Rupiah) = hari terlambat × `LOAN_FINE_PER_DAY` |
| notes | TEXT | Ya | | Catatan pustakawan |
| created_at / updated_at | TIMESTAMPTZ | Tidak | | |

### 3.8 `reviews`
| Kolom | Tipe | Null | Kunci / Constraint | Keterangan |
| --- | --- | --- | --- | --- |
| id | INTEGER | Tidak | PK | |
| user_id | INTEGER | Tidak | FK → users.id (CASCADE), UNIQUE(user_id, book_id) | Penulis ulasan |
| book_id | INTEGER | Tidak | FK → books.id (CASCADE) | Buku yang diulas |
| rating | SMALLINT | Tidak | CHECK 1 – 5 | Nilai bintang |
| comment | TEXT | Ya | | Isi ulasan |
| created_at / updated_at | TIMESTAMPTZ | Tidak | | |

## 4. Aturan Bisnis yang Terkait Basis Data

1. **Stok buku**: membuat peminjaman mengurangi `books.available_copies` dan pengembalian menambahkannya kembali,
   dijalankan dalam **satu transaksi database** (row lock `SELECT ... FOR UPDATE` pada PostgreSQL).
2. **Denda**: `fine_amount = max(0, return_date − due_date) × LOAN_FINE_PER_DAY` (default Rp1.000/hari).
3. **Status terlambat**: pinjaman `dipinjam` yang melewati `due_date` otomatis berstatus `terlambat`.
4. **Satu ulasan per buku per anggota** (unique `user_id + book_id`) — duplikat → **409 Conflict**.
5. **Refresh token** disimpan sebagai hash; token yang dicabut (`is_revoked = true`) atau kedaluwarsa ditolak (**401**).

## 5. Cara Menempel ke Google Docs

1. Buka [`docs/diagrams/erd.png`](diagrams/erd.png) → klik kanan → *Copy image* → tempel di Google Docs, **atau**
   di Google Docs pilih *Insert → Image → Upload from computer* lalu pilih `erd.png`.
2. Alternatif: salin isi blok Mermaid di atas ke <https://mermaid.live> → *Actions → PNG / SVG* → unduh → sisipkan.
3. Render ulang dari sumber: `npx -y @mermaid-js/mermaid-cli -i docs/diagrams/erd.mmd -o docs/diagrams/erd.png -b white -s 2`.

# School Inventory API

REST API **Sistem Inventaris Sekolah** dengan Node.js, Express 5, dan MongoDB (Mongoose 9).
User bisa melihat barang, mengajukan peminjaman, dan mengembalikan barang. Admin mengelola
barang dan kategori, memverifikasi peminjaman, dan memproses pengembalian. Setiap aksi penting
tercatat di activity log, dan sistem eksternal sekolah dapat mengirim callback memakai API Key.

## Fitur

- Autentikasi JWT (register, login, profil) + otorisasi role `user` / `admin`
- CRUD kategori & barang (admin), daftar barang publik dengan **search, filter, sort, pagination**
- Peminjaman dengan **validasi stok di server**, **snapshot** nama & kategori barang, dan **status workflow**
- Pengembalian: diajukan user, diverifikasi admin, **stok bertambah kembali**
- **Activity log** otomatis + filter (tipe aktivitas, sumber, user, rentang tanggal)
- **Callback eksternal** dengan header `x-api-key` + **rate limiting**
- Nilai plus: **denda keterlambatan**, **overdue otomatis**, **soft delete**, **notifikasi (simulasi console)**
- Dokumentasi **Swagger** di `/api-docs`, automated test dengan Jest + Supertest

## Teknologi

| Kategori | Teknologi |
|---|---|
| Runtime | Node.js 18+ (diuji di Node.js 22) |
| Framework | Express 5 |
| Database | MongoDB / MongoDB Atlas + Mongoose 9 |
| Autentikasi | JSON Web Token (`jsonwebtoken`), hash password `bcryptjs` |
| Validasi | `express-validator` 7 |
| Keamanan | `helmet`, `cors`, `express-rate-limit` 8, API Key dengan perbandingan timing-safe |
| Dokumentasi API | OpenAPI 3 + Swagger UI |
| Logging | `morgan` (HTTP log), activity log di database |
| Testing | Jest 30, Supertest, mongodb-memory-server |
| Tools | Nodemon, Postman / Newman, Vercel (deploy) |

## Struktur Folder

```
server.js                 # entry point: cek env, koneksi DB, start server, job overdue
src/
  app.js                  # konfigurasi Express, middleware global, routing, error handler
  config/                 # koneksi MongoDB, spesifikasi Swagger
  middlewares/            # auth (JWT + role), API Key, validasi, global error handler
  validators/             # aturan validasi input (express-validator)
  routes/                 # definisi endpoint
  controllers/            # menerima request & mengirim response
  services/               # business logic (stok, status workflow, denda, log, notifikasi)
  models/                 # schema Mongoose (6 collection)
  seed/seedData.js        # data contoh
  utils/                  # AppError, catchAsync, pagination, escapeRegex
api/index.js              # entry point serverless untuk Vercel
tests/                    # integration test (Jest + Supertest)
postman/                  # Postman collection
```

Alur request: `route → middleware (auth/role/validasi) → controller → service → model`.
Validasi & pengurangan stok ada di **service**, bukan di controller.

## Instalasi

Prasyarat: Node.js 18+, npm, Git, dan MongoDB (lokal atau MongoDB Atlas).

```bash
git clone https://github.com/Waltz15/inventaris_sekolah.git
cd inventaris_sekolah
npm install
cp .env.example .env      # lalu isi nilainya
npm run seed              # isi data contoh
npm run dev               # atau: npm start
```

## Menjalankan Aplikasi

| Perintah | Kegunaan |
|---|---|
| `npm run dev` | Mode development, server restart otomatis saat file berubah (nodemon) |
| `npm start` | Mode production |
| `npm run seed` | Mengisi data contoh (kategori, barang, akun) |
| `npm test` | Menjalankan seluruh automated test |

Jika berhasil, terminal menampilkan `MongoDB Connected: ...` dan `Server berjalan di http://localhost:3000`.
Cek dengan membuka `http://localhost:3000/` (health check).

## Dokumentasi API

| Dokumentasi | Lokasi |
|---|---|
| Swagger UI (interaktif) | http://localhost:3000/api-docs |
| Spesifikasi OpenAPI (JSON) | http://localhost:3000/api-docs.json |
| Swagger UI versi online | `https://<nama-project>.vercel.app/api-docs` (setelah deploy, lihat bagian Deploy ke Vercel) |
| Postman collection | [`postman/School-Inventory-API.postman_collection.json`](postman/School-Inventory-API.postman_collection.json) |

Di Swagger, klik **Authorize** lalu isi `bearerAuth` dengan token dari `POST /api/auth/login`
untuk endpoint yang butuh login, dan `apiKeyAuth` dengan `EXTERNAL_API_KEY` untuk endpoint eksternal.

## Environment Variable

File `.env` **tidak boleh di-commit** (sudah ada di `.gitignore`). Salin dari `.env.example`.

| Variabel | Wajib | Keterangan |
|---|---|---|
| `PORT` | | Port server (default 3000) |
| `MONGO_URI` | ✅ | Connection string MongoDB |
| `JWT_SECRET` | ✅ | Secret untuk menandatangani JWT (buat yang panjang & acak) |
| `JWT_EXPIRES_IN` | | Masa berlaku token (default `7d`) |
| `EXTERNAL_API_KEY` | ✅ | API Key untuk endpoint callback eksternal |
| `FINE_PER_DAY` | | Denda per hari keterlambatan (default 5000) |
| `EXTERNAL_RATE_LIMIT` | | Maks request callback per 15 menit (default 100) |
| `OVERDUE_CHECK_INTERVAL_MINUTES` | | Interval job pengecekan overdue (default 60) |
| `MONGO_URI_TEST` | | Database khusus test. Kosongkan untuk memakai MongoDB di memori (disarankan) |

## Seed Data

```bash
npm run seed              # tambah data contoh, aman dijalankan berulang (tidak menghapus data)
npm run seed -- --fresh   # HAPUS seluruh data lalu isi ulang
```

Isi seed: 5 kategori (Elektronik, Alat Tulis, Perabot, Olahraga, Laboratorium), masing-masing 5 barang, dan akun:

| Email | Password | Role |
|---|---|---|
| admin@sekolah.sch.id | admin123 | admin |
| budi@sekolah.sch.id | user123 | user |
| siti@sekolah.sch.id | user123 | user |

> Registrasi publik (`POST /api/auth/register`) **selalu** membuat role `user`. Akun admin hanya dibuat lewat seed / database.

## Daftar Endpoint

| Method | Endpoint | Akses |
|---|---|---|
| POST | `/api/auth/register` | Publik |
| POST | `/api/auth/login` | Publik |
| GET | `/api/auth/me` | User / Admin |
| GET | `/api/categories`, `/api/categories/:id` | Publik |
| POST, PUT, DELETE | `/api/categories`, `/api/categories/:id` | Admin |
| GET | `/api/items`, `/api/items/:id` | Publik |
| POST, PUT, DELETE | `/api/items`, `/api/items/:id` | Admin |
| POST | `/api/loans` | User |
| GET | `/api/loans/my`, `/api/loans/my/:id` | User |
| GET | `/api/loans`, `/api/loans/:id` | Admin |
| PATCH | `/api/loans/:id/status` | Admin |
| POST | `/api/returns` | User |
| GET | `/api/returns/my` | User |
| GET | `/api/returns` | Admin |
| PATCH | `/api/returns/:id/verify` | Admin |
| GET | `/api/activity-logs` | Admin |
| GET | `/api/activity-logs/my` | User / Admin |
| POST | `/api/external/activity` | API Key (`x-api-key`) |

Query `GET /api/items`: `search`, `category`, `condition` (`good`, `minor_damage`, `major_damage`),
`sort` (`name`, `-name`, `stock`, `-stock`, `createdAt`, `-createdAt`), `page`, `limit`.
Contoh: `/api/items?search=bola&condition=good&sort=-stock&page=1&limit=5`

Query `GET /api/activity-logs`: `activityType`, `source` (`internal`/`external`), `userId`,
`startDate`, `endDate` (YYYY-MM-DD), `page`, `limit`.

## Alur Status Peminjaman

```
pending ──approved──▶ approved ──borrowed──▶ borrowed ──(verifikasi return)──▶ returned
   │                  (stok -)                  │                               (stok +)
   └──rejected                                  └──overdue (otomatis)──(verifikasi return)──▶ returned
```

| Dari | Ke | Oleh | Efek |
|---|---|---|---|
| — | `pending` | Sistem (saat user mengajukan) | stok dicek, belum berkurang |
| `pending` | `approved` | Admin | **stok berkurang** (atomik, tidak bisa negatif) |
| `pending` | `rejected` | Admin | stok tidak berubah |
| `approved` | `borrowed` | Admin (barang diserahkan) | — |
| `borrowed` | `overdue` | Sistem otomatis (job berkala) | — |
| `borrowed` / `overdue` | `returned` | Admin lewat `PATCH /api/returns/:id/verify` | **stok bertambah**, denda dihitung |

Status tidak boleh melompat (misalnya `pending → returned`), dan `returned` **tidak bisa** diset lewat
`PATCH /api/loans/:id/status` supaya stok pasti dikembalikan lewat proses verifikasi pengembalian.

## Contoh Callback Sistem Eksternal

```bash
curl -X POST http://localhost:3000/api/external/activity \
  -H "Content-Type: application/json" \
  -H "x-api-key: <EXTERNAL_API_KEY>" \
  -d '{"userId":"<id user>","activityType":"external_notification","description":"Pengingat pengembalian"}'
```

Tanpa header → `401`, key salah → `403`, sukses → `201`. Log yang masuk bisa dilihat admin di
`GET /api/activity-logs?source=external`.

## Format Response

```json
{ "status": "success", "message": "...", "data": { } }
{ "status": "fail", "message": "Validasi gagal: ..." }
```

Status code: `200` OK, `201` dibuat, `400` validasi gagal / transisi status tidak valid,
`401` belum login / API Key tidak ada, `403` role tidak sesuai / API Key salah, `404` tidak ditemukan,
`409` konflik (duplikat, stok tidak cukup, data sedang dipakai), `429` rate limit, `500` error server.

## Postman

Collection ada di `postman/School-Inventory-API.postman_collection.json` (64 request, lengkap dengan test otomatis).

1. Postman → **Import** → pilih file collection tersebut.
2. Di environment Postman, pastikan ada variabel:
   - `baseUrl` → `http://localhost:3000` atau `https://<project>.vercel.app` (tanpa `/` di akhir)
   - `apiKey` → sama dengan `EXTERNAL_API_KEY`
   - opsional `adminEmail` / `adminPassword` (default akun seed `admin@sekolah.sch.id` / `admin123`)
3. Klik kanan collection → **Run collection** → **Run**. Seluruh alur berjalan berurutan: auth, kategori,
   barang, peminjaman, pengembalian, callback eksternal, activity log, error handling, lalu cleanup.

Token dan id disimpan otomatis oleh script test, jadi tidak perlu copy-paste. Data yang dibuat memakai nama unik
dan diarsipkan di akhir, sehingga collection aman dijalankan berulang kali.

## Deploy ke Vercel

Project sudah disiapkan untuk Vercel: `api/index.js` (entry point serverless) dan `vercel.json`.
Untuk di komputer sendiri tetap pakai `npm run dev` / `npm start`.

1. **MongoDB Atlas → Network Access → Add IP Address → Allow Access from Anywhere (`0.0.0.0/0`).**
   IP server Vercel berubah-ubah, jadi tanpa ini koneksi database akan ditolak.
2. Buka [vercel.com/new](https://vercel.com/new), login dengan GitHub, pilih repository ini, lalu **Import**.
3. Di bagian **Environment Variables**, isi: `MONGO_URI`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `EXTERNAL_API_KEY`
   (nilainya sama seperti `.env`; file `.env` tidak ikut ter-upload). Lalu klik **Deploy**.
4. Setelah selesai, buka `https://<nama-project>.vercel.app/api-docs`.

Setiap `git push` ke `main` akan otomatis di-deploy ulang oleh Vercel.

Catatan serverless:
- Job pengecekan overdue berkala (`setInterval` di `server.js`) tidak berjalan di Vercel. Status overdue tetap
  diperbarui otomatis setiap kali data peminjaman dibaca atau pengembalian diajukan.
- Rate limit endpoint external dihitung per instance server, jadi di Vercel sifatnya perkiraan.
- Seed data tetap dijalankan dari komputer sendiri (`npm run seed`) ke database Atlas yang sama.

## Testing

```bash
npm test
```

**Tidak perlu install MongoDB.** Secara default test memakai MongoDB sementara di memori
([mongodb-memory-server](https://github.com/typegoose/mongodb-memory-server)), jadi database asli tidak tersentuh.
Pertama kali dijalankan, binary MongoDB (~100 MB) diunduh otomatis lalu di-cache, jadi run pertama lebih lama.

Kalau mau memakai database sendiri, isi `MONGO_URI_TEST` di `.env`. Isi database itu akan **dihapus**,
jadi nama database wajib mengandung kata `test` (test akan menolak berjalan di database utama).

Peringatan `ExperimentalWarning: VM Modules` saat test itu normal: flag tersebut dibutuhkan agar
driver MongoDB 7 bisa berjalan di Jest.

Hasil terakhir: **29 test passed**. Postman collection (Newman): **64 request, 89 assertion, 0 gagal**.

Cakupan test: register tidak bisa menjadi admin, hash password, validasi input, search/filter/sort/pagination,
stok tidak cukup (409), alur lengkap pinjam–kembali beserta perubahan stok, larangan lompat status,
approve & verifikasi bersamaan (stok tidak negatif / tidak bertambah dua kali), snapshot data,
overdue otomatis + denda, API Key, filter activity log, dan field wajib di semua collection.

## Keamanan

- Secret (`MONGO_URI`, `JWT_SECRET`, `EXTERNAL_API_KEY`) hanya disimpan di `.env`, tidak pernah di kode.
- `.env` dan `node_modules/` tercantum di `.gitignore` dan tidak ikut ter-commit.
- Password disimpan dalam bentuk hash bcrypt, tidak pernah dikembalikan di response.
- Error tak terduga tidak menampilkan detail internal ke klien.

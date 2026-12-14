/**
 * Spesifikasi OpenAPI 3 untuk Swagger UI (/api-docs).
 * Ditulis langsung sebagai objek agar mudah dibaca dan dirawat.
 */
const bearer = [{ bearerAuth: [] }];
const apiKey = [{ apiKeyAuth: [] }];

const ref = (name) => ({ $ref: `#/components/schemas/${name}` });
const json = (schema) => ({ 'application/json': { schema } });
const body = (schema, required = true) => ({ required, content: json(schema) });
const ok = (description) => ({ description, content: json(ref('Success')) });
const err = (description) => ({ description, content: json(ref('Error')) });
const idParam = (description = 'MongoDB ObjectId') => ({
  name: 'id', in: 'path', required: true, description, schema: { type: 'string', example: '685d7c91f2a1b123456789ab' },
});
const q = (name, description, schema = { type: 'string' }) => ({ name, in: 'query', required: false, description, schema });
const pageParams = [q('page', 'Halaman (default 1)', { type: 'integer', minimum: 1 }), q('limit', 'Jumlah per halaman (default 10, maks 100)', { type: 'integer', minimum: 1, maximum: 100 })];

const R400 = err('Validasi gagal / request tidak valid');
const R401 = err('Belum login / token tidak valid');
const R403 = err('Tidak memiliki izin (role tidak sesuai)');
const R404 = err('Data tidak ditemukan');
const R409 = err('Konflik data (duplikat, stok tidak cukup, status berubah)');

const spec = {
  openapi: '3.0.3',
  info: {
    title: 'School Inventory API',
    version: '1.0.0',
    description:
      'REST API Sistem Inventaris Sekolah.\n\n' +
      '**Alur status peminjaman:** `pending → approved → borrowed → returned`, dengan jalur alternatif `pending → rejected` dan `borrowed → overdue → returned`.\n\n' +
      '- Stok berkurang saat status menjadi `approved`.\n' +
      '- Stok bertambah kembali saat admin memverifikasi pengembalian (`PATCH /api/returns/{id}/verify`), yang sekaligus mengubah loan menjadi `returned`.\n' +
      '- `overdue` ditandai otomatis oleh sistem ketika `dueDate` sudah lewat.\n\n' +
      'Akun seed: `admin@sekolah.sch.id / admin123` (admin), `budi@sekolah.sch.id / user123` (user).',
  },
  servers: [{ url: '/', description: 'Server saat ini' }],
  tags: [
    { name: 'Auth' }, { name: 'Categories' }, { name: 'Items' }, { name: 'Loans' },
    { name: 'Returns' }, { name: 'Activity Logs' }, { name: 'External' },
  ],
  components: {
    securitySchemes: {
      bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
      apiKeyAuth: { type: 'apiKey', in: 'header', name: 'x-api-key' },
    },
    schemas: {
      Success: { type: 'object', properties: { status: { type: 'string', example: 'success' }, message: { type: 'string' }, data: { type: 'object' } } },
      Error: { type: 'object', properties: { status: { type: 'string', example: 'fail' }, message: { type: 'string', example: 'Validasi gagal: ...' } } },
      RegisterInput: {
        type: 'object', required: ['name', 'email', 'password'],
        properties: { name: { type: 'string', example: 'Budi Santoso' }, email: { type: 'string', example: 'budi2@sekolah.sch.id' }, password: { type: 'string', example: 'rahasia123' } },
      },
      LoginInput: {
        type: 'object', required: ['email', 'password'],
        properties: { email: { type: 'string', example: 'admin@sekolah.sch.id' }, password: { type: 'string', example: 'admin123' } },
      },
      CategoryInput: {
        type: 'object', required: ['name'],
        properties: { name: { type: 'string', example: 'Kesenian' }, description: { type: 'string', example: 'Alat musik dan perlengkapan seni' } },
      },
      ItemInput: {
        type: 'object', required: ['name', 'description', 'stock', 'category'],
        properties: {
          name: { type: 'string', example: 'Gitar Akustik Yamaha F310' },
          description: { type: 'string', example: 'Gitar untuk ekskul musik' },
          stock: { type: 'integer', minimum: 0, example: 5 },
          condition: { type: 'string', enum: ['good', 'minor_damage', 'major_damage'], example: 'good' },
          imageUrl: { type: 'string', example: 'https://placehold.co/600x400?text=Gitar' },
          category: { type: 'string', description: 'Id kategori', example: '685d7c91f2a1b123456789ab' },
        },
      },
      LoanInput: {
        type: 'object', required: ['itemId', 'quantity', 'purpose', 'dueDate'],
        properties: {
          itemId: { type: 'string', example: '685d7c91f2a1b123456789ab' },
          quantity: { type: 'integer', minimum: 1, example: 1 },
          purpose: { type: 'string', example: 'Presentasi tugas kelompok' },
          dueDate: { type: 'string', format: 'date-time', example: '2027-01-10T07:00:00.000Z' },
        },
      },
      LoanStatusInput: {
        type: 'object', required: ['status'],
        properties: {
          status: { type: 'string', enum: ['approved', 'rejected', 'borrowed', 'overdue'], example: 'approved' },
          adminNote: { type: 'string', example: 'Silakan ambil di ruang sarpras' },
        },
      },
      ReturnInput: {
        type: 'object', required: ['loanId'],
        properties: {
          loanId: { type: 'string', example: '685d7c91f2a1b123456789ab' },
          itemCondition: { type: 'string', enum: ['good', 'minor_damage', 'major_damage'], example: 'good' },
          notes: { type: 'string', example: 'Barang dikembalikan lengkap' },
        },
      },
      ExternalActivityInput: {
        type: 'object', required: ['userId', 'activityType'],
        properties: {
          userId: { type: 'string', example: '685d7c91f2a1b123456789ab' },
          activityType: { type: 'string', example: 'external_notification' },
          description: { type: 'string', example: 'Notifikasi pengingat pengembalian dari sistem sekolah' },
        },
      },
    },
  },
  paths: {
    '/api/auth/register': {
      post: { tags: ['Auth'], summary: 'Registrasi user baru (role selalu "user")', requestBody: body(ref('RegisterInput')), responses: { 201: ok('Registrasi berhasil'), 400: R400, 409: err('Email sudah terdaftar') } },
    },
    '/api/auth/login': {
      post: { tags: ['Auth'], summary: 'Login, mengembalikan JWT', requestBody: body(ref('LoginInput')), responses: { 200: ok('Login berhasil'), 400: R400, 401: err('Email atau password salah') } },
    },
    '/api/auth/me': {
      get: { tags: ['Auth'], summary: 'Profil user yang sedang login', security: bearer, responses: { 200: ok('Profil user'), 401: R401 } },
    },

    '/api/categories': {
      get: { tags: ['Categories'], summary: 'Daftar kategori (publik)', responses: { 200: ok('Daftar kategori') } },
      post: { tags: ['Categories'], summary: 'Buat kategori (admin)', security: bearer, requestBody: body(ref('CategoryInput')), responses: { 201: ok('Kategori dibuat'), 400: R400, 401: R401, 403: R403, 409: R409 } },
    },
    '/api/categories/{id}': {
      get: { tags: ['Categories'], summary: 'Detail kategori (publik)', parameters: [idParam()], responses: { 200: ok('Detail kategori'), 400: R400, 404: R404 } },
      put: { tags: ['Categories'], summary: 'Perbarui kategori (admin)', security: bearer, parameters: [idParam()], requestBody: body(ref('CategoryInput')), responses: { 200: ok('Kategori diperbarui'), 400: R400, 401: R401, 403: R403, 404: R404, 409: R409 } },
      delete: { tags: ['Categories'], summary: 'Arsipkan kategori / soft delete (admin)', security: bearer, parameters: [idParam()], responses: { 200: ok('Kategori diarsipkan'), 401: R401, 403: R403, 404: R404, 409: err('Kategori masih dipakai barang aktif') } },
    },

    '/api/items': {
      get: {
        tags: ['Items'], summary: 'Daftar barang + search, filter, sort, pagination (publik)',
        parameters: [
          q('search', 'Cari di nama/deskripsi barang'),
          q('category', 'Filter id kategori'),
          q('condition', 'Filter kondisi barang', { type: 'string', enum: ['good', 'minor_damage', 'major_damage'] }),
          q('sort', 'Urutan', { type: 'string', enum: ['name', '-name', 'stock', '-stock', 'createdAt', '-createdAt'] }),
          ...pageParams,
        ],
        responses: { 200: ok('Daftar barang'), 400: R400 },
      },
      post: { tags: ['Items'], summary: 'Tambah barang (admin)', security: bearer, requestBody: body(ref('ItemInput')), responses: { 201: ok('Barang dibuat'), 400: R400, 401: R401, 403: R403, 404: err('Kategori tidak ditemukan') } },
    },
    '/api/items/{id}': {
      get: { tags: ['Items'], summary: 'Detail barang (publik)', parameters: [idParam()], responses: { 200: ok('Detail barang'), 400: R400, 404: R404 } },
      put: { tags: ['Items'], summary: 'Perbarui barang (admin)', security: bearer, parameters: [idParam()], requestBody: body(ref('ItemInput')), responses: { 200: ok('Barang diperbarui'), 400: R400, 401: R401, 403: R403, 404: R404 } },
      delete: { tags: ['Items'], summary: 'Arsipkan barang / soft delete (admin)', security: bearer, parameters: [idParam()], responses: { 200: ok('Barang diarsipkan'), 401: R401, 403: R403, 404: R404, 409: err('Barang masih dalam peminjaman aktif') } },
    },

    '/api/loans': {
      post: { tags: ['Loans'], summary: 'Ajukan peminjaman (user)', security: bearer, requestBody: body(ref('LoanInput')), responses: { 201: ok('Peminjaman dibuat (status pending)'), 400: R400, 401: R401, 403: R403, 404: R404, 409: err('Stok tidak mencukupi') } },
      get: {
        tags: ['Loans'], summary: 'Semua peminjaman (admin)', security: bearer,
        parameters: [q('status', 'Filter status', { type: 'string', enum: ['pending', 'approved', 'borrowed', 'returned', 'rejected', 'overdue'] }), q('userId', 'Filter id user'), ...pageParams],
        responses: { 200: ok('Daftar peminjaman'), 401: R401, 403: R403 },
      },
    },
    '/api/loans/my': {
      get: { tags: ['Loans'], summary: 'Riwayat peminjaman milik sendiri (user)', security: bearer, parameters: [q('status', 'Filter status'), ...pageParams], responses: { 200: ok('Riwayat peminjaman'), 401: R401, 403: R403 } },
    },
    '/api/loans/my/{id}': {
      get: { tags: ['Loans'], summary: 'Detail peminjaman milik sendiri (user)', security: bearer, parameters: [idParam()], responses: { 200: ok('Detail peminjaman'), 401: R401, 403: R403, 404: R404 } },
    },
    '/api/loans/{id}': {
      get: { tags: ['Loans'], summary: 'Detail peminjaman mana pun (admin)', security: bearer, parameters: [idParam()], responses: { 200: ok('Detail peminjaman'), 401: R401, 403: R403, 404: R404 } },
    },
    '/api/loans/{id}/status': {
      patch: {
        tags: ['Loans'], summary: 'Verifikasi / tolak / serahkan barang (admin)',
        description: 'Transisi valid: pending→approved (stok berkurang), pending→rejected, approved→borrowed, borrowed→overdue. Status `returned` hanya lewat verifikasi pengembalian.',
        security: bearer, parameters: [idParam()], requestBody: body(ref('LoanStatusInput')),
        responses: { 200: ok('Status diperbarui'), 400: err('Status/transisi tidak valid'), 401: R401, 403: R403, 404: R404, 409: err('Stok tidak mencukupi atau status sudah berubah') },
      },
    },

    '/api/returns': {
      post: { tags: ['Returns'], summary: 'Ajukan pengembalian berdasarkan loan (user)', security: bearer, requestBody: body(ref('ReturnInput')), responses: { 201: ok('Pengembalian diajukan (pending)'), 400: R400, 401: R401, 403: R403, 404: R404, 409: err('Pengembalian sudah pernah diajukan') } },
      get: { tags: ['Returns'], summary: 'Semua pengembalian (admin)', security: bearer, parameters: [q('status', 'pending / verified'), ...pageParams], responses: { 200: ok('Daftar pengembalian'), 401: R401, 403: R403 } },
    },
    '/api/returns/my': {
      get: { tags: ['Returns'], summary: 'Riwayat pengembalian milik sendiri (user)', security: bearer, parameters: [q('status', 'pending / verified'), ...pageParams], responses: { 200: ok('Riwayat pengembalian'), 401: R401, 403: R403 } },
    },
    '/api/returns/{id}/verify': {
      patch: { tags: ['Returns'], summary: 'Verifikasi pengembalian, stok bertambah & loan menjadi returned (admin)', security: bearer, parameters: [idParam()], responses: { 200: ok('Pengembalian diverifikasi'), 401: R401, 403: R403, 404: R404, 409: err('Sudah diverifikasi') } },
    },

    '/api/activity-logs': {
      get: {
        tags: ['Activity Logs'], summary: 'Seluruh activity log (admin)', security: bearer,
        parameters: [
          q('activityType', 'Contoh: login, create_loan, update_loan_status, verify_return, external_notification'),
          q('source', 'internal / external', { type: 'string', enum: ['internal', 'external'] }),
          q('userId', 'Filter id user'),
          q('startDate', 'Tanggal awal (YYYY-MM-DD)', { type: 'string', format: 'date' }),
          q('endDate', 'Tanggal akhir (YYYY-MM-DD)', { type: 'string', format: 'date' }),
          ...pageParams,
        ],
        responses: { 200: ok('Daftar log'), 400: R400, 401: R401, 403: R403 },
      },
    },
    '/api/activity-logs/my': {
      get: {
        tags: ['Activity Logs'], summary: 'Activity log milik sendiri', security: bearer,
        parameters: [q('activityType', 'Filter tipe aktivitas'), q('startDate', 'YYYY-MM-DD'), q('endDate', 'YYYY-MM-DD'), ...pageParams],
        responses: { 200: ok('Daftar log'), 401: R401 },
      },
    },

    '/api/external/activity': {
      post: {
        tags: ['External'], summary: 'Callback sistem eksternal sekolah (API Key)',
        description: 'Tanpa login. Wajib header `x-api-key`. Dibatasi rate limit (default 100 request / 15 menit).',
        security: apiKey, requestBody: body(ref('ExternalActivityInput')),
        responses: { 201: ok('Log eksternal dicatat'), 400: R400, 401: err('Header x-api-key tidak ada'), 403: err('API Key tidak valid'), 404: err('User tidak ditemukan'), 429: err('Terlalu banyak request') },
      },
    },
  },
};

module.exports = spec;

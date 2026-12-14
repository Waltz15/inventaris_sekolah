const { connectTestDB, disconnectTestDB, clearDB, mongoose } = require('./setup');
const request = require('supertest');
const app = require('../src/app');
const User = require('../src/models/User');
const Item = require('../src/models/Item');
const Loan = require('../src/models/Loan');
const ActivityLog = require('../src/models/ActivityLog');

const API_KEY = process.env.EXTERNAL_API_KEY;
const tomorrow = () => new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

describe('School Inventory API', () => {
  let adminToken;
  let userToken;
  let otherUserToken;
  let userId;
  let categoryId;
  let itemId;

  const auth = (token) => ({ Authorization: `Bearer ${token}` });

  const createLoan = (quantity, token = userToken, targetItem = itemId) =>
    request(app).post('/api/loans').set(auth(token)).send({ itemId: targetItem, quantity, purpose: 'Kegiatan kelas', dueDate: tomorrow() });

  const setStatus = (loanId, status) =>
    request(app).patch(`/api/loans/${loanId}/status`).set(auth(adminToken)).send({ status });

  const getStock = async () => (await Item.findById(itemId)).stock;

  beforeAll(async () => {
    await connectTestDB();
    await clearDB();
    await Promise.all(mongoose.modelNames().map((name) => mongoose.model(name).init()));

    // Admin dibuat langsung di database (registrasi publik tidak bisa jadi admin).
    await new User({ name: 'Admin Test', email: 'admin.test@sekolah.sch.id', password: 'password123', role: 'admin' }).save();
    adminToken = (await request(app).post('/api/auth/login').send({ email: 'admin.test@sekolah.sch.id', password: 'password123' })).body.data.token;

    const userReg = await request(app).post('/api/auth/register').send({ name: 'Siswa Test', email: 'siswa.test@sekolah.sch.id', password: 'password123' });
    userId = userReg.body.data.user._id;
    userToken = userReg.body.data.token;

    const otherReg = await request(app).post('/api/auth/register').send({ name: 'Siswa Lain', email: 'lain@sekolah.sch.id', password: 'password123' });
    otherUserToken = otherReg.body.data.token;

    const catRes = await request(app).post('/api/categories').set(auth(adminToken)).send({ name: 'Elektronik Test', description: 'Kategori uji' });
    categoryId = catRes.body.data.category._id;

    const itemRes = await request(app).post('/api/items').set(auth(adminToken)).send({
      name: 'Proyektor Uji', description: 'Stok terbatas untuk tes', stock: 2, condition: 'good', category: categoryId,
    });
    itemId = itemRes.body.data.item._id;
  }, 300000); // timeout panjang: pertama kali, binary MongoDB diunduh dulu

  afterAll(async () => {
    await disconnectTestDB();
  });

  describe('Auth', () => {
    test('register mengabaikan role admin dari body (tidak bisa jadi admin sendiri)', async () => {
      const res = await request(app).post('/api/auth/register').send({ name: 'Penyusup', email: 'hacker@x.com', password: 'password123', role: 'admin' });
      expect(res.statusCode).toBe(201);
      expect(res.body.data.user.role).toBe('user');
    });

    test('password tersimpan dalam bentuk hash', async () => {
      const user = await User.findOne({ email: 'siswa.test@sekolah.sch.id' }).select('+password');
      expect(user.password).not.toBe('password123');
      expect(user.password.startsWith('$2')).toBe(true);
    });

    test('register email duplikat -> 409', async () => {
      const res = await request(app).post('/api/auth/register').send({ name: 'X', email: 'siswa.test@sekolah.sch.id', password: 'password123' });
      expect(res.statusCode).toBe(409);
    });

    test('request tanpa body -> 400 (bukan 500)', async () => {
      const res = await request(app).post('/api/auth/login');
      expect(res.statusCode).toBe(400);
    });

    test('JSON rusak -> 400', async () => {
      const res = await request(app).post('/api/auth/login').set('Content-Type', 'application/json').send('{"email":');
      expect(res.statusCode).toBe(400);
    });

    test('password salah -> 401, /me tanpa token -> 401, /me dengan token -> 200', async () => {
      expect((await request(app).post('/api/auth/login').send({ email: 'siswa.test@sekolah.sch.id', password: 'salah123' })).statusCode).toBe(401);
      expect((await request(app).get('/api/auth/me')).statusCode).toBe(401);
      const me = await request(app).get('/api/auth/me').set(auth(userToken));
      expect(me.statusCode).toBe(200);
      expect(me.body.data.user.password).toBeUndefined();
    });

    test('login tercatat di activity log', async () => {
      expect(await ActivityLog.countDocuments({ activityType: 'login' })).toBeGreaterThan(0);
    });
  });

  describe('Categories & Items', () => {
    test('user biasa tidak boleh membuat kategori/barang -> 403', async () => {
      expect((await request(app).post('/api/categories').set(auth(userToken)).send({ name: 'X' })).statusCode).toBe(403);
      expect((await request(app).post('/api/items').set(auth(userToken)).send({})).statusCode).toBe(403);
    });

    test('nama kategori duplikat (beda huruf besar/kecil) -> 409', async () => {
      const res = await request(app).post('/api/categories').set(auth(adminToken)).send({ name: 'elektronik test' });
      expect(res.statusCode).toBe(409);
    });

    test('nama kategori dengan karakter regex tidak bikin error 500', async () => {
      const res = await request(app).post('/api/categories').set(auth(adminToken)).send({ name: 'Seni (Musik)' });
      expect(res.statusCode).toBe(201);
    });

    test('stok negatif ditolak -> 400', async () => {
      const res = await request(app).post('/api/items').set(auth(adminToken)).send({ name: 'X', description: 'Y', stock: -1, category: categoryId });
      expect(res.statusCode).toBe(400);
    });

    test('daftar barang publik + search, filter, sort, pagination', async () => {
      await request(app).post('/api/items').set(auth(adminToken)).send({ name: 'Kabel HDMI', description: 'Kabel', stock: 9, condition: 'minor_damage', category: categoryId });

      const all = await request(app).get('/api/items?sort=-stock&page=1&limit=1');
      expect(all.statusCode).toBe(200);
      expect(all.body.data.items).toHaveLength(1);
      expect(all.body.data.items[0].name).toBe('Kabel HDMI');
      expect(all.body.pagination.total).toBe(2);

      const search = await request(app).get('/api/items?search=proyektor');
      expect(search.body.data.items.map((i) => i.name)).toEqual(['Proyektor Uji']);

      const cond = await request(app).get(`/api/items?condition=minor_damage&category=${categoryId}`);
      expect(cond.body.data.items.map((i) => i.name)).toEqual(['Kabel HDMI']);

      expect((await request(app).get('/api/items?search=(')).statusCode).toBe(200);
      expect((await request(app).get('/api/items?condition=rusak')).statusCode).toBe(400);
      expect((await request(app).get('/api/items?category=abc')).statusCode).toBe(400);
    });

    test('id tidak valid -> 400, tidak ditemukan -> 404', async () => {
      expect((await request(app).get('/api/items/abc')).statusCode).toBe(400);
      expect((await request(app).get(`/api/items/${new mongoose.Types.ObjectId()}`)).statusCode).toBe(404);
    });

    test('kategori yang masih dipakai barang tidak bisa diarsipkan -> 409', async () => {
      const res = await request(app).delete(`/api/categories/${categoryId}`).set(auth(adminToken));
      expect(res.statusCode).toBe(409);
    });
  });

  describe('Loan & Return workflow', () => {
    test('gagal meminjam jika jumlah melebihi stok -> 409', async () => {
      const res = await createLoan(5);
      expect(res.statusCode).toBe(409);
    });

    test('validasi input peminjaman: quantity 0 dan dueDate lampau -> 400', async () => {
      expect((await createLoan(0)).statusCode).toBe(400);
      const past = await request(app).post('/api/loans').set(auth(userToken)).send({ itemId, quantity: 1, purpose: 'x', dueDate: '2020-01-01' });
      expect(past.statusCode).toBe(400);
    });

    test('admin tidak bisa mengajukan pinjaman lewat endpoint user -> 403', async () => {
      expect((await createLoan(1, adminToken)).statusCode).toBe(403);
    });

    test('alur lengkap: pending -> approved (stok -) -> borrowed -> return -> verify (stok +)', async () => {
      const loanRes = await createLoan(2);
      expect(loanRes.statusCode).toBe(201);
      expect(loanRes.body.data.loan.status).toBe('pending');
      expect(loanRes.body.data.loan.itemSnapshot).toEqual({ name: 'Proyektor Uji', categoryName: 'Elektronik Test' });
      const loanId = loanRes.body.data.loan._id;
      expect(await getStock()).toBe(2); // pending belum mengurangi stok

      // Tidak boleh melompat pending -> borrowed / returned
      expect((await setStatus(loanId, 'borrowed')).statusCode).toBe(400);
      expect((await setStatus(loanId, 'returned')).statusCode).toBe(400);

      const approve = await setStatus(loanId, 'approved');
      expect(approve.statusCode).toBe(200);
      expect(await getStock()).toBe(0);

      // approved -> rejected tidak boleh (stok sudah berkurang)
      expect((await setStatus(loanId, 'rejected')).statusCode).toBe(400);

      // Barang belum diserahkan -> belum bisa dikembalikan
      expect((await request(app).post('/api/returns').set(auth(userToken)).send({ loanId })).statusCode).toBe(400);

      expect((await setStatus(loanId, 'borrowed')).statusCode).toBe(200);

      // Admin tidak boleh langsung set returned (stok tidak akan kembali)
      expect((await setStatus(loanId, 'returned')).statusCode).toBe(400);

      // User lain tidak boleh mengembalikan loan milik orang lain
      expect((await request(app).post('/api/returns').set(auth(otherUserToken)).send({ loanId })).statusCode).toBe(403);
      // User lain tidak bisa melihat detail loan ini
      expect((await request(app).get(`/api/loans/my/${loanId}`).set(auth(otherUserToken))).statusCode).toBe(404);

      const ret = await request(app).post('/api/returns').set(auth(userToken)).send({ loanId, itemCondition: 'good', notes: 'Aman' });
      expect(ret.statusCode).toBe(201);
      const returnId = ret.body.data.return._id;

      expect((await request(app).post('/api/returns').set(auth(userToken)).send({ loanId })).statusCode).toBe(409);

      const verify = await request(app).patch(`/api/returns/${returnId}/verify`).set(auth(adminToken));
      expect(verify.statusCode).toBe(200);
      expect(verify.body.data.return.status).toBe('verified');
      expect(verify.body.data.return.loan.status).toBe('returned');
      expect(await getStock()).toBe(2);

      // Verifikasi ganda tidak menambah stok lagi
      expect((await request(app).patch(`/api/returns/${returnId}/verify`).set(auth(adminToken))).statusCode).toBe(409);
      expect(await getStock()).toBe(2);

      const loan = await Loan.findById(loanId);
      expect(loan.statusHistory.map((h) => h.status)).toEqual(['pending', 'approved', 'borrowed', 'returned']);
    });

    test('verifikasi pengembalian bersamaan hanya menambah stok sekali', async () => {
      const loanId = (await createLoan(1)).body.data.loan._id;
      await setStatus(loanId, 'approved');
      await setStatus(loanId, 'borrowed');
      const returnId = (await request(app).post('/api/returns').set(auth(userToken)).send({ loanId })).body.data.return._id;

      const results = await Promise.all(
        [1, 2, 3].map(() => request(app).patch(`/api/returns/${returnId}/verify`).set(auth(adminToken)))
      );
      expect(results.filter((r) => r.statusCode === 200)).toHaveLength(1);
      expect(await getStock()).toBe(2);
    });

    test('approve bersamaan tidak membuat stok negatif', async () => {
      const a = (await createLoan(2)).body.data.loan._id;
      const b = (await createLoan(2)).body.data.loan._id;
      const [r1, r2] = await Promise.all([setStatus(a, 'approved'), setStatus(b, 'approved')]);
      expect([r1.statusCode, r2.statusCode].sort()).toEqual([200, 409]);
      expect(await getStock()).toBe(0);

      // rejected tidak mengubah stok
      const pendingId = r1.statusCode === 409 ? a : b;
      expect((await setStatus(pendingId, 'rejected')).statusCode).toBe(200);
      expect(await getStock()).toBe(0);
    });

    test('snapshot tidak berubah walau admin mengganti nama barang', async () => {
      await request(app).put(`/api/items/${itemId}`).set(auth(adminToken)).send({ name: 'Proyektor Baru' });
      const res = await request(app).get('/api/loans/my').set(auth(userToken));
      expect(res.statusCode).toBe(200);
      expect(res.body.data.loans.every((l) => l.itemSnapshot.name === 'Proyektor Uji')).toBe(true);
    });

    test('barang dengan peminjaman aktif tidak bisa diarsipkan -> 409', async () => {
      expect((await request(app).delete(`/api/items/${itemId}`).set(auth(adminToken))).statusCode).toBe(409);
    });

    test('loan lewat jatuh tempo otomatis menjadi overdue, lalu dikenai denda saat dikembalikan', async () => {
      const borrowedLoan = await Loan.findOne({ status: 'approved' });
      await setStatus(borrowedLoan._id, 'borrowed');
      await Loan.updateOne({ _id: borrowedLoan._id }, { dueDate: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000 + 60 * 60 * 1000) }); // telat 2 hari 23 jam -> dihitung 3 hari

      const detail = await request(app).get(`/api/loans/${borrowedLoan._id}`).set(auth(adminToken));
      expect(detail.body.data.loan.status).toBe('overdue');

      const ret = await request(app).post('/api/returns').set(auth(userToken)).send({ loanId: borrowedLoan._id, itemCondition: 'minor_damage' });
      expect(ret.statusCode).toBe(201);
      expect(ret.body.data.return.lateDays).toBe(3);
      expect(ret.body.data.return.fineAmount).toBe(15000);

      const verify = await request(app).patch(`/api/returns/${ret.body.data.return._id}/verify`).set(auth(adminToken));
      expect(verify.statusCode).toBe(200);
      const item = await Item.findById(itemId);
      expect(item.stock).toBe(2);
      expect(item.condition).toBe('minor_damage');
    });

    test('admin melihat semua loan & return, user hanya miliknya', async () => {
      expect((await request(app).get('/api/loans?status=returned').set(auth(adminToken))).body.data.loans.length).toBeGreaterThan(0);
      expect((await request(app).get('/api/loans').set(auth(userToken))).statusCode).toBe(403);
      expect((await request(app).get('/api/returns').set(auth(adminToken))).statusCode).toBe(200);
      const mine = await request(app).get('/api/returns/my').set(auth(otherUserToken));
      expect(mine.body.data.returns).toHaveLength(0);
    });
  });

  describe('Activity log & external callback', () => {
    test('tanpa x-api-key -> 401, key salah -> 403', async () => {
      const payload = { userId, activityType: 'external_notification' };
      expect((await request(app).post('/api/external/activity').send(payload)).statusCode).toBe(401);
      expect((await request(app).post('/api/external/activity').set('x-api-key', 'salah').send(payload)).statusCode).toBe(403);
    });

    test('callback valid -> 201 dan muncul di activity log admin', async () => {
      const res = await request(app).post('/api/external/activity').set('x-api-key', API_KEY).send({
        userId, activityType: 'external_notification', description: 'Pengingat pengembalian dari sistem sekolah',
      });
      expect(res.statusCode).toBe(201);
      expect(res.body.data.log.source).toBe('external');
      expect(res.body.data.log.created_by).toBe('external-system');

      const logs = await request(app).get('/api/activity-logs?source=external&activityType=external_notification').set(auth(adminToken));
      expect(logs.statusCode).toBe(200);
      expect(logs.body.data.logs).toHaveLength(1);
    });

    test('callback dengan userId tidak valid / tidak ada -> 400 / 404', async () => {
      expect((await request(app).post('/api/external/activity').set('x-api-key', API_KEY).send({ userId: 'abc', activityType: 'x' })).statusCode).toBe(400);
      expect((await request(app).post('/api/external/activity').set('x-api-key', API_KEY).send({ userId: String(new mongoose.Types.ObjectId()), activityType: 'x' })).statusCode).toBe(404);
    });

    test('filter log berdasarkan rentang tanggal & log milik sendiri', async () => {
      const today = new Date().toISOString().slice(0, 10);
      const ranged = await request(app).get(`/api/activity-logs?startDate=${today}&endDate=${today}`).set(auth(adminToken));
      expect(ranged.body.pagination.total).toBeGreaterThan(0);
      const future = await request(app).get('/api/activity-logs?startDate=2099-01-01').set(auth(adminToken));
      expect(future.body.pagination.total).toBe(0);

      const mine = await request(app).get('/api/activity-logs/my').set(auth(userToken));
      expect(mine.statusCode).toBe(200);
      expect(mine.body.data.logs.every((l) => String(l.user._id) === userId)).toBe(true);

      expect((await request(app).get('/api/activity-logs').set(auth(userToken))).statusCode).toBe(403);
    });

    test('setiap dokumen punya field wajib created_by, updated_by, created_at, updated_at, archived', async () => {
      for (const name of ['User', 'Category', 'Item', 'Loan', 'Return', 'ActivityLog']) {
        const doc = await mongoose.model(name).findOne().lean();
        expect(doc).toEqual(expect.objectContaining({ created_by: expect.any(String), updated_by: expect.any(String), archived: false }));
        expect(doc.created_at).toBeInstanceOf(Date);
        expect(doc.updated_at).toBeInstanceOf(Date);
      }
    });
  });
});

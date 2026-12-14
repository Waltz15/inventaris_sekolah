require('dotenv').config();
const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../src/app');
const User = require('../src/models/User');
const Category = require('../src/models/Category');
const Item = require('../src/models/Item');
const Loan = require('../src/models/Loan');
const Return = require('../src/models/Return');
const ActivityLog = require('../src/models/ActivityLog');

describe('School Inventory API Integration Tests', () => {
  let adminToken;
  let userToken;
  let userId;
  let categoryId;
  let itemId;
  let loanId;
  let returnId;

  beforeAll(async () => {
    const uri = process.env.MONGO_URI || 'mongodb://localhost:27017/school_inventory_test';
    await mongoose.connect(uri);

    await Promise.all([
      ActivityLog.deleteMany({}),
      Return.deleteMany({}),
      Loan.deleteMany({}),
      Item.deleteMany({}),
      Category.deleteMany({}),
      User.deleteMany({}),
    ]);

    await request(app).post('/api/auth/register').send({
      name: 'Admin Test',
      email: 'admin.test@sekolah.sch.id',
      password: 'password123',
      role: 'admin',
    });

    const adminLogin = await request(app).post('/api/auth/login').send({
      email: 'admin.test@sekolah.sch.id',
      password: 'password123',
    });
    adminToken = adminLogin.body.data.token;

    const userReg = await request(app).post('/api/auth/register').send({
      name: 'Siswa Test',
      email: 'siswa.test@sekolah.sch.id',
      password: 'password123',
      role: 'user',
    });
    userId = userReg.body.data.user._id;
    userToken = userReg.body.data.token;

    const catRes = await request(app)
      .post('/api/categories')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Elektronik Test', description: 'Kategori uji coba' });
    categoryId = catRes.body.data.category._id;

    const itemRes = await request(app)
      .post('/api/items')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Proyektor Uji',
        description: 'Stok terbatas untuk tes',
        stock: 2,
        condition: 'good',
        category: categoryId,
      });
    itemId = itemRes.body.data.item._id;
  });

  afterAll(async () => {
    await mongoose.connection.close();
  });

  test('Gagal meminjam jika jumlah melebihi stok tersedia (stok habis / tidak cukup)', async () => {
    const res = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        itemId,
        quantity: 5,
        purpose: 'Presentasi kelas',
        dueDate: new Date(Date.now() + 86400000).toISOString(),
      });

    expect(res.statusCode).toBe(409);
  });

  test('Alur peminjaman valid, verifikasi admin mengurangi stok, lalu pengembalian mengembalikan stok', async () => {
    const loanRes = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        itemId,
        quantity: 2,
        purpose: 'Kegiatan lab',
        dueDate: new Date(Date.now() + 86400000).toISOString(),
      });

    expect(loanRes.statusCode).toBe(201);
    expect(loanRes.body.data.loan.status).toBe('pending');
    expect(loanRes.body.data.loan.itemSnapshot.name).toBe('Proyektor Uji');
    loanId = loanRes.body.data.loan._id;

    const approveRes = await request(app)
      .patch(`/api/loans/${loanId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'approved', adminNote: 'Disetujui' });

    expect(approveRes.statusCode).toBe(200);
    expect(approveRes.body.data.loan.status).toBe('approved');

    const itemAfterApprove = await request(app).get(`/api/items/${itemId}`);
    expect(itemAfterApprove.body.data.item.stock).toBe(0);

    const returnRes = await request(app)
      .post('/api/returns')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ loanId, itemCondition: 'good', notes: 'Aman' });

    expect(returnRes.statusCode).toBe(201);
    returnId = returnRes.body.data.return._id;

    const verifyRes = await request(app)
      .patch(`/api/returns/${returnId}/verify`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(verifyRes.statusCode).toBe(200);
    expect(verifyRes.body.data.return.status).toBe('verified');

    const itemAfterVerify = await request(app).get(`/api/items/${itemId}`);
    expect(itemAfterVerify.body.data.item.stock).toBe(2);
  });

  test('Endpoint external callback mencatat aktivitas dengan x-api-key valid', async () => {
    const res = await request(app)
      .post('/api/external/activity')
      .set('x-api-key', process.env.EXTERNAL_API_KEY || 'rahasia_sistem_eksternal_sekolah_123')
      .send({
        userId,
        activityType: 'external_sync',
        description: 'Sinkronisasi absensi sistem sekolah',
      });

    expect(res.statusCode).toBe(201);
    expect(res.body.data.log.source).toBe('external');
  });
});

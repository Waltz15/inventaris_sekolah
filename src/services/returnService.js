const Return = require('../models/Return');
const Loan = require('../models/Loan');
const Item = require('../models/Item');
const AppError = require('../utils/AppError');
const activityLogService = require('./activityLogService');
const loanService = require('./loanService');
const notificationService = require('./notificationService');
const { getPagination, buildPaginationMeta } = require('../utils/pagination');

// Denda keterlambatan per hari (default Rp5.000), bisa diatur lewat .env
const FINE_PER_DAY = Number(process.env.FINE_PER_DAY) || 5000;
const CONDITION_RANK = { good: 0, minor_damage: 1, major_damage: 2 };

const calculateLateInfo = (dueDate, returnDate = new Date()) => {
  const diffMs = new Date(returnDate).getTime() - new Date(dueDate).getTime();
  if (diffMs <= 0) {
    return { lateDays: 0, fineAmount: 0 };
  }
  const lateDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  return { lateDays, fineAmount: lateDays * FINE_PER_DAY };
};

const RETURN_POPULATE = [
  { path: 'user', select: 'name email role' },
  { path: 'loan', select: 'itemSnapshot quantity borrowDate dueDate status' },
  { path: 'verifiedBy', select: 'name email' },
];

const createReturn = async ({ loanId, itemCondition, notes }, user) => {
  // Pastikan status overdue sudah terbaru sebelum dicek.
  await loanService.markOverdueLoans();

  const loan = await Loan.findOne({ _id: loanId, archived: false });
  if (!loan) {
    throw new AppError('Data peminjaman tidak ditemukan.', 404);
  }

  if (String(loan.user) !== String(user._id)) {
    throw new AppError('Anda hanya dapat mengajukan pengembalian untuk peminjaman milik sendiri.', 403);
  }

  if (loan.status === 'approved') {
    throw new AppError(
      'Barang belum diserahkan (status "approved"). Admin harus mengubah status menjadi "borrowed" terlebih dahulu.',
      400
    );
  }

  if (!['borrowed', 'overdue'].includes(loan.status)) {
    throw new AppError(
      `Pengembalian tidak dapat diajukan karena status peminjaman saat ini adalah "${loan.status}".`,
      400
    );
  }

  const existingReturn = await Return.findOne({ loan: loan._id, archived: false });
  if (existingReturn) {
    throw new AppError('Pengajuan pengembalian untuk peminjaman ini sudah pernah dibuat.', 409);
  }

  const returnDate = new Date();
  const { lateDays, fineAmount } = calculateLateInfo(loan.dueDate, returnDate);

  const returnDoc = await Return.create({
    loan: loan._id,
    user: user._id,
    returnDate,
    itemCondition: itemCondition || 'good',
    notes: notes ? String(notes).trim() : '',
    status: 'pending',
    lateDays,
    fineAmount,
    created_by: String(user._id),
    updated_by: String(user._id),
  });

  await returnDoc.populate(RETURN_POPULATE);

  await activityLogService.createLog({
    userId: user._id,
    activityType: 'create_return',
    description: `User ${user.name} mengajukan pengembalian barang "${loan.itemSnapshot.name}" (${loan.quantity}x)${
      lateDays > 0 ? `, terlambat ${lateDays} hari (denda Rp${fineAmount})` : ''
    }.`,
    actor: String(user._id),
  });

  return returnDoc;
};

const findReturns = async (filter, query) => {
  const { page, limit, skip } = getPagination(query);
  const [returns, total] = await Promise.all([
    Return.find(filter).populate(RETURN_POPULATE).sort({ created_at: -1, _id: 1 }).skip(skip).limit(limit),
    Return.countDocuments(filter),
  ]);
  return { returns, pagination: buildPaginationMeta(total, page, limit) };
};

const getMyReturns = async (userId, query = {}) => {
  const filter = { user: userId, archived: false };
  if (query.status) filter.status = query.status;
  return findReturns(filter, query);
};

const getAllReturns = async (query = {}) => {
  const filter = { archived: false };
  if (query.status) filter.status = query.status;
  return findReturns(filter, query);
};

const verifyReturn = async (returnId, adminUser) => {
  const actor = String(adminUser._id);
  const now = new Date();

  const existing = await Return.findOne({ _id: returnId, archived: false });
  if (!existing) {
    throw new AppError('Data pengembalian tidak ditemukan.', 404);
  }
  if (existing.status === 'verified') {
    throw new AppError('Pengembalian ini sudah diverifikasi sebelumnya.', 409);
  }

  // 1) "Klaim" return secara atomik: hanya satu request yang bisa mengubah
  //    pending -> verified, sehingga stok tidak mungkin bertambah dua kali.
  const loanInfo = await Loan.findById(existing.loan).select('dueDate');
  const { lateDays, fineAmount } = calculateLateInfo(loanInfo ? loanInfo.dueDate : now, existing.returnDate);

  const returnDoc = await Return.findOneAndUpdate(
    { _id: existing._id, status: 'pending' },
    {
      $set: {
        status: 'verified',
        verifiedBy: adminUser._id,
        lateDays,
        fineAmount,
        updated_by: actor,
        updated_at: now,
      },
    },
    { returnDocument: 'after' }
  );
  if (!returnDoc) {
    throw new AppError('Pengembalian ini sudah diverifikasi oleh proses lain.', 409);
  }

  // 2) Tutup loan: borrowed/overdue -> returned.
  const loan = await Loan.findOneAndUpdate(
    { _id: returnDoc.loan, archived: false, status: { $in: ['borrowed', 'overdue'] } },
    {
      $set: { status: 'returned', returnedAt: now, updated_by: actor, updated_at: now },
      $push: { statusHistory: { status: 'returned', changedBy: actor, changedAt: now, note: 'Pengembalian diverifikasi' } },
    },
    { returnDocument: 'after' }
  ).populate('user', 'name email');

  if (!loan) {
    // Kembalikan klaim return agar data tetap konsisten.
    await Return.updateOne({ _id: returnDoc._id }, { $set: { status: 'pending', verifiedBy: null } });
    throw new AppError('Status peminjaman terkait tidak dapat diubah menjadi "returned".', 409);
  }

  // 3) Tambah stok kembali. Kondisi barang hanya diturunkan jika barang
  //    kembali dalam kondisi lebih buruk (tidak pernah "diperbaiki" otomatis).
  const item = await Item.findById(loan.item);
  const update = { $inc: { stock: loan.quantity }, $set: { updated_by: actor, updated_at: now } };
  if (item && CONDITION_RANK[returnDoc.itemCondition] > CONDITION_RANK[item.condition]) {
    update.$set.condition = returnDoc.itemCondition;
  }
  await Item.updateOne({ _id: loan.item }, update);

  await returnDoc.populate(RETURN_POPULATE);

  notificationService.notifyLoanStatusChange(loan, loan.user, 'returned');
  await activityLogService.createLog({
    userId: returnDoc.user._id,
    activityType: 'verify_return',
    description: `Admin ${adminUser.name} memverifikasi pengembalian "${loan.itemSnapshot.name}" (${loan.quantity}x), stok bertambah kembali${
      fineAmount > 0 ? `. Denda keterlambatan ${lateDays} hari: Rp${fineAmount}` : ''
    }.`,
    actor,
  });

  return returnDoc;
};

module.exports = {
  calculateLateInfo,
  createReturn,
  getMyReturns,
  getAllReturns,
  verifyReturn,
};

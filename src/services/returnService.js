const Return = require('../models/Return');
const Loan = require('../models/Loan');
const Item = require('../models/Item');
const AppError = require('../utils/AppError');
const activityLogService = require('./activityLogService');

const FINE_PER_DAY = 5000; // Contoh denda keterlambatan per hari (Rp5.000)

const calculateLateInfo = (dueDate, returnDate = new Date()) => {
  const due = new Date(dueDate);
  const returned = new Date(returnDate);
  const diffMs = returned.getTime() - due.getTime();
  if (diffMs <= 0) {
    return { lateDays: 0, fineAmount: 0 };
  }
  const lateDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  return {
    lateDays,
    fineAmount: lateDays * FINE_PER_DAY,
  };
};

const createReturn = async ({ loanId, itemCondition, notes }, user) => {
  const loan = await Loan.findOne({ _id: loanId, archived: false });
  if (!loan) {
    throw new AppError('Data peminjaman tidak ditemukan.', 404);
  }

  if (String(loan.user) !== String(user._id)) {
    throw new AppError('Anda hanya dapat mengajukan pengembalian untuk peminjaman milik sendiri.', 403);
  }

  if (!['approved', 'borrowed', 'overdue'].includes(loan.status)) {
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

  await returnDoc.populate([
    { path: 'user', select: 'name email role' },
    { path: 'loan', select: 'itemSnapshot quantity borrowDate dueDate status' },
  ]);

  await activityLogService.createLog({
    userId: user._id,
    activityType: 'create_return',
    description: `User ${user.name} mengajukan pengembalian barang "${loan.itemSnapshot.name}" (${loan.quantity}x).`,
    actor: String(user._id),
  });

  return returnDoc;
};

const getMyReturns = async (userId, query = {}) => {
  const filter = { user: userId, archived: false };
  if (query.status) filter.status = query.status;

  const page = Math.max(parseInt(query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(query.limit, 10) || 10, 1), 100);
  const skip = (page - 1) * limit;

  const [returns, total] = await Promise.all([
    Return.find(filter)
      .populate('loan', 'itemSnapshot quantity borrowDate dueDate status')
      .sort({ created_at: -1 })
      .skip(skip)
      .limit(limit),
    Return.countDocuments(filter),
  ]);

  return {
    returns,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
};

const getAllReturns = async (query = {}) => {
  const filter = { archived: false };
  if (query.status) filter.status = query.status;

  const page = Math.max(parseInt(query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(query.limit, 10) || 10, 1), 100);
  const skip = (page - 1) * limit;

  const [returns, total] = await Promise.all([
    Return.find(filter)
      .populate('user', 'name email role')
      .populate('loan', 'itemSnapshot quantity borrowDate dueDate status')
      .populate('verifiedBy', 'name email')
      .sort({ created_at: -1 })
      .skip(skip)
      .limit(limit),
    Return.countDocuments(filter),
  ]);

  return {
    returns,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
};

const verifyReturn = async (returnId, adminUser) => {
  const returnDoc = await Return.findOne({ _id: returnId, archived: false });
  if (!returnDoc) {
    throw new AppError('Data pengembalian tidak ditemukan.', 404);
  }

  if (returnDoc.status === 'verified') {
    throw new AppError('Pengembalian ini sudah diverifikasi sebelumnya.', 400);
  }

  const loan = await Loan.findOne({ _id: returnDoc.loan, archived: false });
  if (!loan) {
    throw new AppError('Data peminjaman terkait tidak ditemukan.', 404);
  }

  // Kembalikan stok barang otomatis
  const item = await Item.findOneAndUpdate(
    { _id: loan.item, archived: false },
    {
      $inc: { stock: loan.quantity },
      $set: {
        condition: returnDoc.itemCondition,
        updated_by: String(adminUser._id),
        updated_at: new Date(),
      },
    },
    { new: true }
  );

  if (!item) {
    throw new AppError('Barang terkait pengembalian tidak ditemukan.', 404);
  }

  loan.status = 'returned';
  loan.updated_by = String(adminUser._id);
  await loan.save();

  const { lateDays, fineAmount } = calculateLateInfo(loan.dueDate, returnDoc.returnDate);
  returnDoc.lateDays = lateDays;
  returnDoc.fineAmount = fineAmount;
  returnDoc.status = 'verified';
  returnDoc.verifiedBy = adminUser._id;
  returnDoc.updated_by = String(adminUser._id);
  await returnDoc.save();

  await returnDoc.populate([
    { path: 'user', select: 'name email role' },
    { path: 'loan', select: 'itemSnapshot quantity borrowDate dueDate status' },
    { path: 'verifiedBy', select: 'name email' },
  ]);

  await activityLogService.createLog({
    userId: returnDoc.user._id,
    activityType: 'verify_return',
    description: `Admin ${adminUser.name} memverifikasi pengembalian "${loan.itemSnapshot.name}" (${loan.quantity}x), stok bertambah kembali.`,
    actor: String(adminUser._id),
  });

  return returnDoc;
};

module.exports = {
  createReturn,
  getMyReturns,
  getAllReturns,
  verifyReturn,
};
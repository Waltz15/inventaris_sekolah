const Loan = require('../models/Loan');
const Item = require('../models/Item');
const AppError = require('../utils/AppError');
const activityLogService = require('./activityLogService');

const ALLOWED_TRANSITIONS = {
  pending: ['approved', 'rejected'],
  approved: ['borrowed', 'rejected'],
  borrowed: ['returned', 'overdue'],
  overdue: ['returned'],
  returned: [],
  rejected: [],
};

const createLoan = async ({ itemId, quantity, purpose, dueDate }, user) => {
  const qty = Number(quantity);
  if (!Number.isInteger(qty) || qty < 1) {
    throw new AppError('Jumlah barang yang dipinjam harus berupa bilangan bulat minimal 1.', 400);
  }

  const parsedDueDate = new Date(dueDate);
  if (!dueDate || Number.isNaN(parsedDueDate.getTime())) {
    throw new AppError('Tanggal jatuh tempo (dueDate) tidak valid.', 400);
  }

  const item = await Item.findOne({ _id: itemId, archived: false }).populate('category', 'name');
  if (!item) {
    throw new AppError('Barang tidak ditemukan.', 404);
  }

  if (item.stock < qty) {
    throw new AppError(
      `Stok tidak mencukupi. Stok tersedia untuk "${item.name}" hanya ${item.stock}, diminta ${qty}.`,
      409
    );
  }

  const loan = await Loan.create({
    user: user._id,
    item: item._id,
    itemSnapshot: {
      name: item.name,
      categoryName: item.category ? item.category.name : 'Tanpa Kategori',
    },
    quantity: qty,
    purpose: purpose.trim(),
    borrowDate: new Date(),
    dueDate: parsedDueDate,
    status: 'pending',
    created_by: String(user._id),
    updated_by: String(user._id),
  });

  await loan.populate([
    { path: 'user', select: 'name email role' },
    { path: 'item', select: 'name stock condition' },
  ]);

  await activityLogService.createLog({
    userId: user._id,
    activityType: 'create_loan',
    description: `User ${user.name} mengajukan peminjaman ${qty}x "${item.name}" (status: pending).`,
    actor: String(user._id),
  });

  return loan;
};

const getMyLoans = async (userId, query = {}) => {
  const filter = { user: userId, archived: false };
  if (query.status) filter.status = query.status;

  const page = Math.max(parseInt(query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(query.limit, 10) || 10, 1), 100);
  const skip = (page - 1) * limit;

  const [loans, total] = await Promise.all([
    Loan.find(filter)
      .populate('item', 'name stock condition')
      .sort({ created_at: -1 })
      .skip(skip)
      .limit(limit),
    Loan.countDocuments(filter),
  ]);

  return {
    loans,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
};

const getMyLoanById = async (loanId, userId) => {
  const loan = await Loan.findOne({ _id: loanId, user: userId, archived: false })
    .populate('user', 'name email role')
    .populate('item', 'name stock condition');

  if (!loan) {
    throw new AppError('Data peminjaman tidak ditemukan atau bukan milik Anda.', 404);
  }

  return loan;
};

const getAllLoans = async (query = {}) => {
  const filter = { archived: false };
  if (query.status) filter.status = query.status;
  if (query.userId) filter.user = query.userId;

  const page = Math.max(parseInt(query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(query.limit, 10) || 10, 1), 100);
  const skip = (page - 1) * limit;

  const [loans, total] = await Promise.all([
    Loan.find(filter)
      .populate('user', 'name email role')
      .populate('item', 'name stock condition')
      .sort({ created_at: -1 })
      .skip(skip)
      .limit(limit),
    Loan.countDocuments(filter),
  ]);

  return {
    loans,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
};

const getLoanById = async (loanId) => {
  const loan = await Loan.findOne({ _id: loanId, archived: false })
    .populate('user', 'name email role')
    .populate('item', 'name stock condition');

  if (!loan) {
    throw new AppError('Data peminjaman tidak ditemukan.', 404);
  }

  return loan;
};

const updateLoanStatus = async (loanId, { status, adminNote }, adminUser) => {
  const allowedStatuses = Object.keys(ALLOWED_TRANSITIONS);
  if (!allowedStatuses.includes(status)) {
    throw new AppError(`Status "${status}" tidak valid.`, 400);
  }

  const loan = await Loan.findOne({ _id: loanId, archived: false }).populate('user', 'name email');
  if (!loan) {
    throw new AppError('Data peminjaman tidak ditemukan.', 404);
  }

  if (loan.status === status) {
    throw new AppError(`Status peminjaman sudah "${status}".`, 400);
  }

  const validNext = ALLOWED_TRANSITIONS[loan.status] || [];
  if (!validNext.includes(status)) {
    throw new AppError(
      `Transisi status dari "${loan.status}" ke "${status}" tidak diizinkan.`,
      400
    );
  }

  // Kurangi stok secara atomik saat disetujui (approved)
  if (status === 'approved') {
    const updatedItem = await Item.findOneAndUpdate(
      { _id: loan.item, archived: false, stock: { $gte: loan.quantity } },
      {
        $inc: { stock: -loan.quantity },
        $set: { updated_by: String(adminUser._id), updated_at: new Date() },
      },
      { new: true }
    );

    if (!updatedItem) {
      throw new AppError(
        `Stok barang "${loan.itemSnapshot.name}" tidak mencukupi untuk menyetujui peminjaman (${loan.quantity} unit).`,
        409
      );
    }
  }

  loan.status = status;
  if (adminNote !== undefined) {
    loan.adminNote = String(adminNote).trim();
  }
  loan.updated_by = String(adminUser._id);
  await loan.save();

  await loan.populate('item', 'name stock condition');

  await activityLogService.createLog({
    userId: loan.user._id,
    activityType: 'update_loan_status',
    description: `Admin ${adminUser.name} mengubah status peminjaman "${loan.itemSnapshot.name}" (${loan.quantity}x) milik ${loan.user.name} menjadi "${status}".`,
    actor: String(adminUser._id),
  });

  return loan;
};

module.exports = {
  createLoan,
  getMyLoans,
  getMyLoanById,
  getAllLoans,
  getLoanById,
  updateLoanStatus,
};
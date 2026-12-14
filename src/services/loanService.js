const Loan = require('../models/Loan');
const Item = require('../models/Item');
const AppError = require('../utils/AppError');
const activityLogService = require('./activityLogService');
const notificationService = require('./notificationService');
const { getPagination, buildPaginationMeta } = require('../utils/pagination');

/**
 * Loan status workflow.
 *
 *   pending  -> approved | rejected        (admin)
 *   approved -> borrowed                   (admin, barang diserahkan)
 *   borrowed -> overdue                    (sistem otomatis / admin)
 *   borrowed -> returned                   (HANYA lewat PATCH /api/returns/:id/verify)
 *   overdue  -> returned                   (HANYA lewat PATCH /api/returns/:id/verify)
 *
 * "returned" sengaja tidak bisa di-set lewat PATCH /loans/:id/status karena
 * penambahan stok kembali hanya terjadi saat admin memverifikasi pengembalian.
 */
const ALLOWED_TRANSITIONS = {
  pending: ['approved', 'rejected'],
  approved: ['borrowed'],
  borrowed: ['overdue'],
  overdue: [],
  returned: [],
  rejected: [],
};

const ACTIVE_STATUSES = ['pending', 'approved', 'borrowed', 'overdue'];

const LOAN_POPULATE = [
  { path: 'user', select: 'name email role' },
  { path: 'item', select: 'name stock condition imageUrl' },
];

/**
 * Menandai otomatis loan berstatus "borrowed" yang sudah melewati dueDate
 * menjadi "overdue". Dipanggil berkala dari server.js dan juga sebelum data
 * loan dibaca, supaya status yang ditampilkan selalu terbaru.
 */
const markOverdueLoans = async () => {
  const now = new Date();
  const candidates = await Loan.find({ status: 'borrowed', dueDate: { $lt: now }, archived: false })
    .populate('user', 'name email')
    .select('_id user itemSnapshot quantity dueDate');

  let updatedCount = 0;
  for (const loan of candidates) {
    // Kondisi status: 'borrowed' membuat update ini aman jika dijalankan bersamaan.
    const updated = await Loan.findOneAndUpdate(
      { _id: loan._id, status: 'borrowed' },
      {
        $set: { status: 'overdue', updated_by: 'system', updated_at: now },
        $push: { statusHistory: { status: 'overdue', changedBy: 'system', changedAt: now, note: 'Melewati jatuh tempo' } },
      },
      { returnDocument: 'after' }
    );
    if (!updated) continue;
    updatedCount += 1;

    await notificationService.notifyAndLog({
      loan: updated,
      user: loan.user,
      newStatus: 'overdue',
      description: `Sistem menandai peminjaman "${loan.itemSnapshot.name}" (${loan.quantity}x) milik ${
        loan.user ? loan.user.name : loan.user
      } sebagai overdue (jatuh tempo ${loan.dueDate.toISOString()}).`,
      actor: 'system',
    });
  }

  return updatedCount;
};

const createLoan = async ({ itemId, quantity, purpose, dueDate }, user) => {
  // Jangan percaya nilai dari client: validasi ulang di service.
  const qty = Number(quantity);
  if (!Number.isInteger(qty) || qty < 1) {
    throw new AppError('Jumlah barang yang dipinjam harus berupa bilangan bulat minimal 1.', 400);
  }

  const parsedDueDate = new Date(dueDate);
  if (!dueDate || Number.isNaN(parsedDueDate.getTime())) {
    throw new AppError('Tanggal jatuh tempo (dueDate) tidak valid.', 400);
  }
  if (parsedDueDate.getTime() <= Date.now()) {
    throw new AppError('Tanggal jatuh tempo (dueDate) harus di masa depan.', 400);
  }

  const item = await Item.findOne({ _id: itemId, archived: false }).populate('category', 'name');
  if (!item) {
    throw new AppError('Barang tidak ditemukan.', 404);
  }

  // Validasi stok terkini dari database (bukan dari client).
  if (item.stock < qty) {
    throw new AppError(
      `Stok tidak mencukupi. Stok tersedia untuk "${item.name}" hanya ${item.stock}, diminta ${qty}.`,
      409
    );
  }

  const now = new Date();
  const loan = await Loan.create({
    user: user._id,
    item: item._id,
    // Snapshot: riwayat tidak berubah walau data barang/kategori diubah admin.
    itemSnapshot: {
      name: item.name,
      categoryName: item.category ? item.category.name : 'Tanpa Kategori',
    },
    quantity: qty,
    purpose: String(purpose).trim(),
    borrowDate: now,
    dueDate: parsedDueDate,
    status: 'pending',
    statusHistory: [{ status: 'pending', changedBy: String(user._id), changedAt: now, note: 'Pengajuan dibuat' }],
    created_by: String(user._id),
    updated_by: String(user._id),
  });

  await loan.populate(LOAN_POPULATE);

  await activityLogService.createLog({
    userId: user._id,
    activityType: 'create_loan',
    description: `User ${user.name} mengajukan peminjaman ${qty}x "${item.name}" (status: pending).`,
    actor: String(user._id),
  });

  return loan;
};

const findLoans = async (filter, query) => {
  await markOverdueLoans();

  const { page, limit, skip } = getPagination(query);
  const [loans, total] = await Promise.all([
    Loan.find(filter).populate(LOAN_POPULATE).sort({ created_at: -1, _id: 1 }).skip(skip).limit(limit),
    Loan.countDocuments(filter),
  ]);

  return { loans, pagination: buildPaginationMeta(total, page, limit) };
};

const getMyLoans = async (userId, query = {}) => {
  const filter = { user: userId, archived: false };
  if (query.status) filter.status = query.status;
  return findLoans(filter, query);
};

const getAllLoans = async (query = {}) => {
  const filter = { archived: false };
  if (query.status) filter.status = query.status;
  if (query.userId) filter.user = query.userId;
  return findLoans(filter, query);
};

const getMyLoanById = async (loanId, userId) => {
  await markOverdueLoans();
  const loan = await Loan.findOne({ _id: loanId, user: userId, archived: false }).populate(LOAN_POPULATE);
  if (!loan) {
    throw new AppError('Data peminjaman tidak ditemukan atau bukan milik Anda.', 404);
  }
  return loan;
};

const getLoanById = async (loanId) => {
  await markOverdueLoans();
  const loan = await Loan.findOne({ _id: loanId, archived: false }).populate(LOAN_POPULATE);
  if (!loan) {
    throw new AppError('Data peminjaman tidak ditemukan.', 404);
  }
  return loan;
};

const updateLoanStatus = async (loanId, { status, adminNote }, adminUser) => {
  if (!Object.keys(ALLOWED_TRANSITIONS).includes(status)) {
    throw new AppError(`Status "${status}" tidak valid.`, 400);
  }

  if (status === 'returned') {
    throw new AppError(
      'Status "returned" hanya dapat diset melalui verifikasi pengembalian (PATCH /api/returns/:id/verify).',
      400
    );
  }

  const loan = await Loan.findOne({ _id: loanId, archived: false }).populate('user', 'name email');
  if (!loan) {
    throw new AppError('Data peminjaman tidak ditemukan.', 404);
  }

  const currentStatus = loan.status;
  if (currentStatus === status) {
    throw new AppError(`Status peminjaman sudah "${status}".`, 400);
  }

  const validNext = ALLOWED_TRANSITIONS[currentStatus] || [];
  if (!validNext.includes(status)) {
    throw new AppError(
      `Transisi status dari "${currentStatus}" ke "${status}" tidak diizinkan. Transisi yang valid: ${
        validNext.length ? validNext.join(', ') : '(tidak ada)'
      }.`,
      400
    );
  }

  const actor = String(adminUser._id);
  const now = new Date();

  // 1) Saat approved: kurangi stok secara atomik. Kondisi stock >= quantity
  //    menjamin stok tidak pernah negatif walau ada dua admin approve bersamaan.
  if (status === 'approved') {
    const updatedItem = await Item.findOneAndUpdate(
      { _id: loan.item, archived: false, stock: { $gte: loan.quantity } },
      { $inc: { stock: -loan.quantity }, $set: { updated_by: actor, updated_at: now } },
      { returnDocument: 'after' }
    );

    if (!updatedItem) {
      throw new AppError(
        `Stok barang "${loan.itemSnapshot.name}" tidak mencukupi untuk menyetujui peminjaman (${loan.quantity} unit).`,
        409
      );
    }
  }

  // 2) Ubah status secara atomik, hanya jika status belum diubah proses lain.
  const setFields = { status, updated_by: actor, updated_at: now };
  if (adminNote !== undefined) setFields.adminNote = String(adminNote).trim();
  if (status === 'approved') setFields.approvedAt = now;
  if (status === 'borrowed') setFields.borrowedAt = now;

  const updatedLoan = await Loan.findOneAndUpdate(
    { _id: loan._id, status: currentStatus },
    {
      $set: setFields,
      $push: { statusHistory: { status, changedBy: actor, changedAt: now, note: setFields.adminNote || '' } },
    },
    { returnDocument: 'after' }
  );

  if (!updatedLoan) {
    // Status keburu diubah proses lain -> batalkan pengurangan stok di langkah 1.
    if (status === 'approved') {
      await Item.updateOne({ _id: loan.item }, { $inc: { stock: loan.quantity } });
    }
    throw new AppError('Status peminjaman baru saja diubah oleh proses lain. Silakan muat ulang data.', 409);
  }

  await updatedLoan.populate(LOAN_POPULATE);

  await notificationService.notifyAndLog({
    loan: updatedLoan,
    user: loan.user,
    newStatus: status,
    description: `Admin ${adminUser.name} mengubah status peminjaman "${loan.itemSnapshot.name}" (${loan.quantity}x) milik ${loan.user.name} dari "${currentStatus}" menjadi "${status}".`,
    actor,
  });

  return updatedLoan;
};

module.exports = {
  ALLOWED_TRANSITIONS,
  ACTIVE_STATUSES,
  markOverdueLoans,
  createLoan,
  getMyLoans,
  getMyLoanById,
  getAllLoans,
  getLoanById,
  updateLoanStatus,
};

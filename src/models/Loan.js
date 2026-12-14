const mongoose = require('mongoose');

const loanSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'User peminjam wajib ada'],
  },
  item: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Item',
    required: [true, 'Barang wajib dipilih'],
  },
  itemSnapshot: {
    name: { type: String, required: true },
    categoryName: { type: String, required: true },
  },
  quantity: {
    type: Number,
    required: [true, 'Jumlah pinjam wajib diisi'],
    min: [1, 'Minimal jumlah pinjam adalah 1'],
  },
  purpose: {
    type: String,
    required: [true, 'Keperluan peminjaman wajib diisi'],
    trim: true,
  },
  borrowDate: {
    type: Date,
    default: Date.now,
  },
  dueDate: {
    type: Date,
    required: [true, 'Tanggal jatuh tempo wajib diisi'],
  },
  status: {
    type: String,
    enum: ['pending', 'approved', 'borrowed', 'returned', 'rejected', 'overdue'],
    default: 'pending',
  },
  approvedAt: { type: Date, default: null },
  borrowedAt: { type: Date, default: null },
  returnedAt: { type: Date, default: null },
  statusHistory: [
    {
      _id: false,
      status: { type: String, required: true },
      changedBy: { type: String, required: true },
      changedAt: { type: Date, default: Date.now },
      note: { type: String, default: '' },
    },
  ],
  adminNote: {
    type: String,
    trim: true,
    default: '',
  },
  created_by: { type: String, default: 'system' },
  updated_by: { type: String, default: 'system' },
  created_at: { type: Date, default: Date.now },
  updated_at: { type: Date, default: Date.now },
  archived: { type: Boolean, default: false },
});

loanSchema.pre('save', function () {
  this.updated_at = new Date();
});

loanSchema.index({ status: 1, dueDate: 1 });
loanSchema.index({ user: 1, created_at: -1 });

module.exports = mongoose.model('Loan', loanSchema);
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

loanSchema.pre('save', function (next) {
  this.updated_at = new Date();
  next();
});

module.exports = mongoose.model('Loan', loanSchema);
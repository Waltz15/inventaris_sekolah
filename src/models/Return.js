const mongoose = require('mongoose');

const returnSchema = new mongoose.Schema({
  loan: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Loan',
    required: [true, 'Referensi peminjaman wajib ada'],
    unique: true,
  },
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'User wajib ada'],
  },
  returnDate: {
    type: Date,
    default: Date.now,
  },
  itemCondition: {
    type: String,
    enum: ['good', 'minor_damage', 'major_damage'],
    default: 'good',
  },
  notes: {
    type: String,
    trim: true,
    default: '',
  },
  status: {
    type: String,
    enum: ['pending', 'verified'],
    default: 'pending',
  },
  lateDays: {
    type: Number,
    default: 0,
    min: 0,
  },
  fineAmount: {
    type: Number,
    default: 0,
    min: 0,
  },
  verifiedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null,
  },
  created_by: { type: String, default: 'system' },
  updated_by: { type: String, default: 'system' },
  created_at: { type: Date, default: Date.now },
  updated_at: { type: Date, default: Date.now },
  archived: { type: Boolean, default: false },
});

returnSchema.pre('save', function (next) {
  this.updated_at = new Date();
  next();
});

module.exports = mongoose.model('Return', returnSchema);
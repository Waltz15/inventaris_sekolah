const mongoose = require('mongoose');

const itemSchema = new mongoose.Schema({
  name: { type: String, required: [true, 'Nama barang wajib diisi'], trim: true },
  description: { type: String, required: [true, 'Deskripsi barang wajib diisi'], trim: true },
  stock: {
    type: Number,
    required: [true, 'Stok wajib diisi'],
    min: [0, 'Stok tidak boleh kurang dari 0'],
  },
  condition: {
    type: String,
    enum: ['good', 'minor_damage', 'major_damage'],
    default: 'good',
  },
  imageUrl: { type: String, trim: true, default: '' },
  category: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Category',
    required: [true, 'Kategori wajib dipilih'],
  },
  created_by: { type: String, default: 'system' },
  updated_by: { type: String, default: 'system' },
  created_at: { type: Date, default: Date.now },
  updated_at: { type: Date, default: Date.now },
  archived: { type: Boolean, default: false },
});

itemSchema.pre('save', function (next) {
  this.updated_at = new Date();
  next();
});

module.exports = mongoose.model('Item', itemSchema);
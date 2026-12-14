const mongoose = require('mongoose');

const categorySchema = new mongoose.Schema({
  name: { type: String, required: [true, 'Nama kategori wajib diisi'], trim: true },
  description: { type: String, trim: true, default: '' },
  created_by: { type: String, default: 'system' },
  updated_by: { type: String, default: 'system' },
  created_at: { type: Date, default: Date.now },
  updated_at: { type: Date, default: Date.now },
  archived: { type: Boolean, default: false },
});

categorySchema.pre('save', function () {
  this.updated_at = new Date();
});

// Nama unik hanya di antara kategori yang belum diarsipkan,
// supaya kategori yang sudah dihapus (soft delete) bisa dibuat ulang.
categorySchema.index(
  { name: 1 },
  {
    name: 'name_unique_active',
    unique: true,
    partialFilterExpression: { archived: false },
    collation: { locale: 'en', strength: 2 },
  }
);

module.exports = mongoose.model('Category', categorySchema);
const { body } = require('express-validator');

const createCategoryRules = [
  body('name').isString().withMessage('Nama kategori wajib diisi').trim().notEmpty().withMessage('Nama kategori wajib diisi')
    .isLength({ max: 100 }).withMessage('Nama kategori maksimal 100 karakter'),
  body('description').optional().isString().withMessage('Deskripsi harus berupa teks').trim(),
];

const updateCategoryRules = [
  body('name').optional().isString().withMessage('Nama kategori harus berupa teks').trim()
    .notEmpty().withMessage('Nama kategori tidak boleh kosong')
    .isLength({ max: 100 }).withMessage('Nama kategori maksimal 100 karakter'),
  body('description').optional().isString().withMessage('Deskripsi harus berupa teks').trim(),
];

module.exports = { createCategoryRules, updateCategoryRules };

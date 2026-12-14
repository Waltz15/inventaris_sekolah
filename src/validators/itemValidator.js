const { body, query } = require('express-validator');

const CONDITIONS = ['good', 'minor_damage', 'major_damage'];
const SORT_FIELDS = ['name', '-name', 'stock', '-stock', 'createdAt', '-createdAt', 'created_at', '-created_at'];

const createItemRules = [
  body('name').isString().withMessage('Nama barang wajib diisi').trim().notEmpty().withMessage('Nama barang wajib diisi'),
  body('description').isString().withMessage('Deskripsi barang wajib diisi').trim().notEmpty().withMessage('Deskripsi barang wajib diisi'),
  body('stock').isInt({ min: 0 }).withMessage('Stok wajib berupa bilangan bulat dan tidak boleh negatif'),
  body('condition').optional().isIn(CONDITIONS).withMessage(`Kondisi harus salah satu dari: ${CONDITIONS.join(', ')}`),
  body('imageUrl').optional({ values: 'falsy' }).isURL().withMessage('imageUrl harus berupa URL yang valid'),
  body('category').isMongoId().withMessage('Kategori wajib berupa id kategori yang valid'),
];

const updateItemRules = [
  body('name').optional().isString().trim().notEmpty().withMessage('Nama barang tidak boleh kosong'),
  body('description').optional().isString().trim().notEmpty().withMessage('Deskripsi barang tidak boleh kosong'),
  body('stock').optional().isInt({ min: 0 }).withMessage('Stok wajib berupa bilangan bulat dan tidak boleh negatif'),
  body('condition').optional().isIn(CONDITIONS).withMessage(`Kondisi harus salah satu dari: ${CONDITIONS.join(', ')}`),
  body('imageUrl').optional({ values: 'falsy' }).isURL().withMessage('imageUrl harus berupa URL yang valid'),
  body('category').optional().isMongoId().withMessage('Kategori harus berupa id kategori yang valid'),
];

const listItemRules = [
  query('category').optional().isMongoId().withMessage('Parameter category harus berupa id kategori yang valid'),
  query('condition').optional().isIn(CONDITIONS).withMessage(`Parameter condition harus salah satu dari: ${CONDITIONS.join(', ')}`),
  query('sort').optional().isIn(SORT_FIELDS).withMessage(`Parameter sort harus salah satu dari: ${SORT_FIELDS.join(', ')}`),
  query('page').optional().isInt({ min: 1 }).withMessage('Parameter page minimal 1'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Parameter limit antara 1 sampai 100'),
];

module.exports = { createItemRules, updateItemRules, listItemRules, CONDITIONS, SORT_FIELDS };

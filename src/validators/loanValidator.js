const { body, query } = require('express-validator');

const LOAN_STATUSES = ['pending', 'approved', 'borrowed', 'returned', 'rejected', 'overdue'];

const createLoanRules = [
  body('itemId').isMongoId().withMessage('itemId wajib berupa id barang yang valid'),
  body('quantity').isInt({ min: 1 }).withMessage('Jumlah pinjam wajib berupa bilangan bulat minimal 1'),
  body('purpose').isString().withMessage('Keperluan peminjaman wajib diisi').trim()
    .notEmpty().withMessage('Keperluan peminjaman wajib diisi')
    .isLength({ max: 500 }).withMessage('Keperluan maksimal 500 karakter'),
  body('dueDate').isISO8601().withMessage('dueDate wajib berupa tanggal (format ISO 8601, contoh 2026-12-31)')
    .custom((value) => {
      if (new Date(value).getTime() <= Date.now()) {
        throw new Error('dueDate harus tanggal di masa depan');
      }
      return true;
    }),
];

const updateLoanStatusRules = [
  body('status').isIn(LOAN_STATUSES).withMessage(`Status harus salah satu dari: ${LOAN_STATUSES.join(', ')}`),
  body('adminNote').optional().isString().withMessage('adminNote harus berupa teks').trim(),
];

const listLoanRules = [
  query('status').optional().isIn(LOAN_STATUSES).withMessage(`Parameter status harus salah satu dari: ${LOAN_STATUSES.join(', ')}`),
  query('userId').optional().isMongoId().withMessage('Parameter userId tidak valid'),
  query('page').optional().isInt({ min: 1 }).withMessage('Parameter page minimal 1'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Parameter limit antara 1 sampai 100'),
];

module.exports = { createLoanRules, updateLoanStatusRules, listLoanRules, LOAN_STATUSES };

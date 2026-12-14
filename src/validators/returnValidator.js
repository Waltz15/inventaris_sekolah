const { body, query } = require('express-validator');

const createReturnRules = [
  body('loanId').isMongoId().withMessage('loanId wajib berupa id peminjaman yang valid'),
  body('itemCondition').optional().isIn(['good', 'minor_damage', 'major_damage'])
    .withMessage('itemCondition harus salah satu dari: good, minor_damage, major_damage'),
  body('notes').optional().isString().withMessage('notes harus berupa teks').trim()
    .isLength({ max: 500 }).withMessage('notes maksimal 500 karakter'),
];

const listReturnRules = [
  query('status').optional().isIn(['pending', 'verified']).withMessage('Parameter status harus pending atau verified'),
  query('page').optional().isInt({ min: 1 }).withMessage('Parameter page minimal 1'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Parameter limit antara 1 sampai 100'),
];

module.exports = { createReturnRules, listReturnRules };

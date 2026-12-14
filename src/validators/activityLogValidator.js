const { query } = require('express-validator');

const listActivityLogRules = [
  query('source').optional().isIn(['internal', 'external']).withMessage('Parameter source harus internal atau external'),
  query('userId').optional().isMongoId().withMessage('Parameter userId tidak valid'),
  query('startDate').optional().isISO8601().withMessage('Parameter startDate harus tanggal ISO 8601'),
  query('endDate').optional().isISO8601().withMessage('Parameter endDate harus tanggal ISO 8601'),
  query('page').optional().isInt({ min: 1 }).withMessage('Parameter page minimal 1'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Parameter limit antara 1 sampai 100'),
];

module.exports = { listActivityLogRules };

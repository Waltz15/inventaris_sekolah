const { body } = require('express-validator');

const externalActivityRules = [
  body('userId').isMongoId().withMessage('userId wajib berupa id user yang valid'),
  body('activityType').isString().withMessage('activityType wajib diisi').trim()
    .notEmpty().withMessage('activityType wajib diisi')
    .isLength({ max: 100 }).withMessage('activityType maksimal 100 karakter'),
  body('description').optional().isString().withMessage('description harus berupa teks').trim()
    .isLength({ max: 1000 }).withMessage('description maksimal 1000 karakter'),
];

module.exports = { externalActivityRules };

const { body } = require('express-validator');

const registerRules = [
  body('name').isString().withMessage('Nama wajib berupa teks').trim().notEmpty().withMessage('Nama wajib diisi')
    .isLength({ max: 100 }).withMessage('Nama maksimal 100 karakter'),
  body('email').isString().withMessage('Email wajib diisi').trim().isEmail().withMessage('Format email tidak valid'),
  body('password').isString().withMessage('Password wajib diisi')
    .isLength({ min: 6 }).withMessage('Password minimal 6 karakter'),
];

const loginRules = [
  body('email').isString().withMessage('Email wajib diisi').trim().notEmpty().withMessage('Email wajib diisi'),
  body('password').isString().withMessage('Password wajib diisi').notEmpty().withMessage('Password wajib diisi'),
];

module.exports = { registerRules, loginRules };

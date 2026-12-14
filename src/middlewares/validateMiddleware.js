const mongoose = require('mongoose');
const { validationResult } = require('express-validator');
const AppError = require('../utils/AppError');

/**
 * Menjalankan aturan express-validator lalu mengubah hasilnya menjadi error 400
 * yang konsisten dengan format error global.
 */
const validate = (rules) => {
  return async (req, res, next) => {
    for (const rule of rules) {
      await rule.run(req);
    }
    const result = validationResult(req);
    if (result.isEmpty()) return next();

    const messages = [...new Set(result.array().map((err) => err.msg))];
    return next(new AppError(`Validasi gagal: ${messages.join('. ')}`, 400));
  };
};

const validateObjectId = (paramName = 'id') => {
  return (req, res, next) => {
    const id = req.params[paramName];
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(new AppError(`Format ${paramName} tidak valid.`, 400));
    }
    next();
  };
};

const requireFields = (...fields) => {
  return (req, res, next) => {
    const body = req.body || {};
    const missing = fields.filter((field) => {
      const val = body[field];
      return val === undefined || val === null || String(val).trim() === '';
    });

    if (missing.length > 0) {
      return next(new AppError(`Field wajib diisi: ${missing.join(', ')}.`, 400));
    }
    next();
  };
};

module.exports = { validate, validateObjectId, requireFields };

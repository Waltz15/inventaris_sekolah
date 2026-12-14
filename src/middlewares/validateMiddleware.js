const mongoose = require('mongoose');
const AppError = require('../utils/AppError');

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
    const missing = fields.filter((field) => {
      const val = req.body[field];
      return val === undefined || val === null || String(val).trim() === '';
    });

    if (missing.length > 0) {
      return next(new AppError(`Field wajib diisi: ${missing.join(', ')}.`, 400));
    }
    next();
  };
};

module.exports = { validateObjectId, requireFields };
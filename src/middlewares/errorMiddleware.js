const AppError = require('../utils/AppError');

const handleCastErrorDB = (err) => {
  return new AppError(`Nilai ${err.value} tidak valid untuk field ${err.path}.`, 400);
};

const handleDuplicateFieldsDB = (err) => {
  const field = Object.keys(err.keyValue || {})[0] || 'field';
  return new AppError(`Data duplikat pada ${field}. Gunakan nilai yang berbeda.`, 409);
};

const handleValidationErrorDB = (err) => {
  const messages = Object.values(err.errors).map((el) => el.message);
  return new AppError(`Validasi gagal: ${messages.join('. ')}`, 400);
};

const handleJWTError = () => {
  return new AppError('Token tidak valid. Silakan login kembali.', 401);
};

const handleJWTExpiredError = () => {
  return new AppError('Token sudah kedaluwarsa. Silakan login kembali.', 401);
};

const errorHandler = (err, req, res, next) => {
  err.statusCode = err.statusCode || 500;
  err.status = err.status || 'error';

  let error = { ...err, message: err.message, name: err.name };

  if (error.name === 'CastError') error = handleCastErrorDB(error);
  if (error.code === 11000) error = handleDuplicateFieldsDB(error);
  if (error.name === 'ValidationError') error = handleValidationErrorDB(error);
  if (error.name === 'JsonWebTokenError') error = handleJWTError();
  if (error.name === 'TokenExpiredError') error = handleJWTExpiredError();

  res.status(error.statusCode).json({
    status: error.status,
    message: error.message || 'Terjadi kesalahan pada server.',
  });
};

module.exports = errorHandler;
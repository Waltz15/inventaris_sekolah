const AppError = require('../utils/AppError');

const handleCastErrorDB = (err) => new AppError(`Nilai ${err.value} tidak valid untuk field ${err.path}.`, 400);

const handleDuplicateFieldsDB = (err) => {
  const field = Object.keys(err.keyValue || {})[0] || 'field';
  return new AppError(`Data duplikat pada ${field}. Gunakan nilai yang berbeda.`, 409);
};

const handleValidationErrorDB = (err) => {
  const messages = Object.values(err.errors).map((el) => el.message);
  return new AppError(`Validasi gagal: ${messages.join('. ')}`, 400);
};

const handleJWTError = () => new AppError('Token tidak valid. Silakan login kembali.', 401);
const handleJWTExpiredError = () => new AppError('Token sudah kedaluwarsa. Silakan login kembali.', 401);
const handleJSONParseError = () => new AppError('Format JSON pada body request tidak valid.', 400);

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  let error = err;

  if (err.name === 'CastError') error = handleCastErrorDB(err);
  else if (err.code === 11000) error = handleDuplicateFieldsDB(err);
  else if (err.name === 'ValidationError') error = handleValidationErrorDB(err);
  else if (err.name === 'JsonWebTokenError') error = handleJWTError();
  else if (err.name === 'TokenExpiredError') error = handleJWTExpiredError();
  else if (err.type === 'entity.parse.failed') error = handleJSONParseError();
  else if (err.type === 'entity.too.large') error = new AppError('Ukuran body request terlalu besar.', 413);

  const statusCode = error.statusCode || 500;
  const isOperational = error.isOperational === true;

  // Error tak terduga (bug) dicatat lengkap di server, tapi detailnya
  // tidak dibocorkan ke client.
  if (!isOperational) {
    console.error('UNEXPECTED ERROR:', err);
  }

  const body = {
    status: `${statusCode}`.startsWith('4') ? 'fail' : 'error',
    message: isOperational ? error.message : 'Terjadi kesalahan pada server.',
  };
  if (process.env.NODE_ENV === 'development' && !isOperational) {
    body.detail = err.message;
  }

  res.status(statusCode).json(body);
};

module.exports = errorHandler;

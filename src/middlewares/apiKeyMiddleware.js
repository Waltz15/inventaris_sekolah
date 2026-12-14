const crypto = require('crypto');
const AppError = require('../utils/AppError');

// Perbandingan constant-time agar API Key tidak bisa ditebak lewat timing attack.
const safeEqual = (a, b) => {
  const bufA = Buffer.from(String(a));
  const bufB = Buffer.from(String(b));
  return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
};

const verifyApiKey = (req, res, next) => {
  const expectedKey = process.env.EXTERNAL_API_KEY;
  if (!expectedKey) {
    return next(new AppError('EXTERNAL_API_KEY belum dikonfigurasi di server.', 500));
  }

  const apiKey = req.headers['x-api-key'];
  if (!apiKey) {
    return next(new AppError('API Key tidak ditemukan. Sertakan header x-api-key.', 401));
  }

  if (!safeEqual(apiKey, expectedKey)) {
    return next(new AppError('API Key tidak valid.', 403));
  }

  next();
};

module.exports = verifyApiKey;

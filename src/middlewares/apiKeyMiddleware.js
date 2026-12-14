const AppError = require('../utils/AppError');

const verifyApiKey = (req, res, next) => {
  const apiKey = req.headers['x-api-key'];

  if (!apiKey) {
    return next(new AppError('Header x-api-key wajib disertakan.', 401));
  }

  if (apiKey !== process.env.EXTERNAL_API_KEY) {
    return next(new AppError('API Key tidak valid.', 403));
  }

  next();
};

module.exports = verifyApiKey;
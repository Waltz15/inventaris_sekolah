const express = require('express');
const { rateLimit } = require('express-rate-limit');
const router = express.Router();
const verifyApiKey = require('../middlewares/apiKeyMiddleware');
const externalController = require('../controllers/externalController');
const { validate } = require('../middlewares/validateMiddleware');
const { externalActivityRules } = require('../validators/externalValidator');

const externalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: Number(process.env.EXTERNAL_RATE_LIMIT) || 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    status: 'fail',
    message: 'Terlalu banyak request ke endpoint eksternal. Coba lagi nanti.',
  },
});

// Urutan: rate limit -> cek API Key -> validasi body -> controller
router.post(
  '/activity',
  externalLimiter,
  verifyApiKey,
  validate(externalActivityRules),
  externalController.createExternalActivity
);

module.exports = router;
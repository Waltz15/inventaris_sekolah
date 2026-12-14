const express = require('express');
const { rateLimit } = require('express-rate-limit');
const router = express.Router();
const verifyApiKey = require('../middlewares/apiKeyMiddleware');
const externalController = require('../controllers/externalController');

const externalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    status: 'fail',
    message: 'Terlalu banyak request ke endpoint eksternal. Coba lagi nanti.',
  },
});

router.post('/activity', externalLimiter, verifyApiKey, externalController.createExternalActivity);

module.exports = router;
const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { protect } = require('../middlewares/authMiddleware');
const { requireFields } = require('../middlewares/validateMiddleware');

router.post('/register', requireFields('name', 'email', 'password'), authController.register);
router.post('/login', requireFields('email', 'password'), authController.login);
router.get('/me', protect, authController.getMe);

module.exports = router;
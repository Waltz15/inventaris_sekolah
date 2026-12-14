const express = require('express');
const router = express.Router();
const returnController = require('../controllers/returnController');
const { protect, restrictTo } = require('../middlewares/authMiddleware');
const { validateObjectId, requireFields } = require('../middlewares/validateMiddleware');

router.use(protect);

// User routes
router.post(
  '/',
  restrictTo('user'),
  requireFields('loanId'),
  returnController.createReturn
);
router.get('/my', restrictTo('user'), returnController.getMyReturns);

// Admin routes
router.get('/', restrictTo('admin'), returnController.getAllReturns);
router.patch(
  '/:id/verify',
  restrictTo('admin'),
  validateObjectId('id'),
  returnController.verifyReturn
);

module.exports = router;
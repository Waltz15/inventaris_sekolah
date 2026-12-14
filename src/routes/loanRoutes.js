const express = require('express');
const router = express.Router();
const loanController = require('../controllers/loanController');
const { protect, restrictTo } = require('../middlewares/authMiddleware');
const { validateObjectId, requireFields } = require('../middlewares/validateMiddleware');

router.use(protect);

// User routes
router.post(
  '/',
  restrictTo('user'),
  requireFields('itemId', 'quantity', 'purpose', 'dueDate'),
  loanController.createLoan
);
router.get('/my', restrictTo('user'), loanController.getMyLoans);
router.get('/my/:id', restrictTo('user'), validateObjectId('id'), loanController.getMyLoanById);

// Admin routes
router.get('/', restrictTo('admin'), loanController.getAllLoans);
router.get('/:id', restrictTo('admin'), validateObjectId('id'), loanController.getLoanById);
router.patch(
  '/:id/status',
  restrictTo('admin'),
  validateObjectId('id'),
  requireFields('status'),
  loanController.updateLoanStatus
);

module.exports = router;
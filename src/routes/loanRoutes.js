const express = require('express');
const router = express.Router();
const loanController = require('../controllers/loanController');
const { protect, restrictTo } = require('../middlewares/authMiddleware');
const { validate, validateObjectId } = require('../middlewares/validateMiddleware');
const { createLoanRules, updateLoanStatusRules, listLoanRules } = require('../validators/loanValidator');

router.use(protect);

// User
router.post('/', restrictTo('user'), validate(createLoanRules), loanController.createLoan);
router.get('/my', restrictTo('user'), validate(listLoanRules), loanController.getMyLoans);
router.get('/my/:id', restrictTo('user'), validateObjectId('id'), loanController.getMyLoanById);

// Admin
router.get('/', restrictTo('admin'), validate(listLoanRules), loanController.getAllLoans);
router.get('/:id', restrictTo('admin'), validateObjectId('id'), loanController.getLoanById);
router.patch(
  '/:id/status',
  restrictTo('admin'),
  validateObjectId('id'),
  validate(updateLoanStatusRules),
  loanController.updateLoanStatus
);

module.exports = router;

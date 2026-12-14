const express = require('express');
const router = express.Router();
const returnController = require('../controllers/returnController');
const { protect, restrictTo } = require('../middlewares/authMiddleware');
const { validate, validateObjectId } = require('../middlewares/validateMiddleware');
const { createReturnRules, listReturnRules } = require('../validators/returnValidator');

router.use(protect);

// User
router.post('/', restrictTo('user'), validate(createReturnRules), returnController.createReturn);
router.get('/my', restrictTo('user'), validate(listReturnRules), returnController.getMyReturns);

// Admin
router.get('/', restrictTo('admin'), validate(listReturnRules), returnController.getAllReturns);
router.patch('/:id/verify', restrictTo('admin'), validateObjectId('id'), returnController.verifyReturn);

module.exports = router;

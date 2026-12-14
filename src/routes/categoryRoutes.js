const express = require('express');
const router = express.Router();
const categoryController = require('../controllers/categoryController');
const { protect, restrictTo } = require('../middlewares/authMiddleware');
const { validate, validateObjectId } = require('../middlewares/validateMiddleware');
const { createCategoryRules, updateCategoryRules } = require('../validators/categoryValidator');

// Publik
router.get('/', categoryController.getAllCategories);
router.get('/:id', validateObjectId('id'), categoryController.getCategoryById);

// Admin
router.post('/', protect, restrictTo('admin'), validate(createCategoryRules), categoryController.createCategory);
router.put(
  '/:id',
  protect,
  restrictTo('admin'),
  validateObjectId('id'),
  validate(updateCategoryRules),
  categoryController.updateCategory
);
router.delete('/:id', protect, restrictTo('admin'), validateObjectId('id'), categoryController.deleteCategory);

module.exports = router;

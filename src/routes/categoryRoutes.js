const express = require('express');
const router = express.Router();
const categoryController = require('../controllers/categoryController');
const { protect, restrictTo } = require('../middlewares/authMiddleware');
const { validateObjectId, requireFields } = require('../middlewares/validateMiddleware');

router.get('/', categoryController.getAllCategories);
router.get('/:id', validateObjectId('id'), categoryController.getCategoryById);

router.post(
  '/',
  protect,
  restrictTo('admin'),
  requireFields('name'),
  categoryController.createCategory
);

router.put(
  '/:id',
  protect,
  restrictTo('admin'),
  validateObjectId('id'),
  categoryController.updateCategory
);

router.delete(
  '/:id',
  protect,
  restrictTo('admin'),
  validateObjectId('id'),
  categoryController.deleteCategory
);

module.exports = router;
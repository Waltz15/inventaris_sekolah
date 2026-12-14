const express = require('express');
const router = express.Router();
const itemController = require('../controllers/itemController');
const { protect, restrictTo } = require('../middlewares/authMiddleware');
const { validateObjectId, requireFields } = require('../middlewares/validateMiddleware');

router.get('/', itemController.getAllItems);
router.get('/:id', validateObjectId('id'), itemController.getItemById);

router.post(
  '/',
  protect,
  restrictTo('admin'),
  requireFields('name', 'description', 'stock', 'category'),
  itemController.createItem
);

router.put(
  '/:id',
  protect,
  restrictTo('admin'),
  validateObjectId('id'),
  itemController.updateItem
);

router.delete(
  '/:id',
  protect,
  restrictTo('admin'),
  validateObjectId('id'),
  itemController.deleteItem
);

module.exports = router;
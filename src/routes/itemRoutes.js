const express = require('express');
const router = express.Router();
const itemController = require('../controllers/itemController');
const { protect, restrictTo } = require('../middlewares/authMiddleware');
const { validate, validateObjectId } = require('../middlewares/validateMiddleware');
const { createItemRules, updateItemRules, listItemRules } = require('../validators/itemValidator');

// Publik
router.get('/', validate(listItemRules), itemController.getAllItems);
router.get('/:id', validateObjectId('id'), itemController.getItemById);

// Admin
router.post('/', protect, restrictTo('admin'), validate(createItemRules), itemController.createItem);
router.put(
  '/:id',
  protect,
  restrictTo('admin'),
  validateObjectId('id'),
  validate(updateItemRules),
  itemController.updateItem
);
router.delete('/:id', protect, restrictTo('admin'), validateObjectId('id'), itemController.deleteItem);

module.exports = router;

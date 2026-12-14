const express = require('express');
const router = express.Router();
const activityLogController = require('../controllers/activityLogController');
const { protect, restrictTo } = require('../middlewares/authMiddleware');

router.use(protect);

router.get('/my', restrictTo('user'), activityLogController.getMyLogs);
router.get('/', restrictTo('admin'), activityLogController.getAllLogs);

module.exports = router;
const express = require('express');
const router = express.Router();
const activityLogController = require('../controllers/activityLogController');
const { protect, restrictTo } = require('../middlewares/authMiddleware');
const { validate } = require('../middlewares/validateMiddleware');
const { listActivityLogRules } = require('../validators/activityLogValidator');

router.use(protect);

// Filter: ?activityType=&source=&userId=&startDate=&endDate=&page=&limit=
router.get('/my', restrictTo('user', 'admin'), validate(listActivityLogRules), activityLogController.getMyLogs);
router.get('/', restrictTo('admin'), validate(listActivityLogRules), activityLogController.getAllLogs);

module.exports = router;

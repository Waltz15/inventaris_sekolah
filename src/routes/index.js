const express = require('express');
const router = express.Router();

const authRoutes = require('./authRoutes');
const categoryRoutes = require('./categoryRoutes');
const itemRoutes = require('./itemRoutes');
const loanRoutes = require('./loanRoutes');
const returnRoutes = require('./returnRoutes');
const activityLogRoutes = require('./activityLogRoutes');
const externalRoutes = require('./externalRoutes');

router.use('/auth', authRoutes);
router.use('/categories', categoryRoutes);
router.use('/items', itemRoutes);
router.use('/loans', loanRoutes);
router.use('/returns', returnRoutes);
router.use('/activity-logs', activityLogRoutes);
router.use('/external', externalRoutes);

module.exports = router;
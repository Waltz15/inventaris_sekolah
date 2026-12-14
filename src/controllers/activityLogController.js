const activityLogService = require('../services/activityLogService');
const catchAsync = require('../utils/catchAsync');

const getAllLogs = catchAsync(async (req, res) => {
  const result = await activityLogService.getAllLogs(req.query);
  res.status(200).json({
    status: 'success',
    results: result.logs.length,
    pagination: result.pagination,
    data: { logs: result.logs },
  });
});

const getMyLogs = catchAsync(async (req, res) => {
  const result = await activityLogService.getMyLogs(req.user._id, req.query);
  res.status(200).json({
    status: 'success',
    results: result.logs.length,
    pagination: result.pagination,
    data: { logs: result.logs },
  });
});

module.exports = { getAllLogs, getMyLogs };
const mongoose = require('mongoose');
const activityLogService = require('../services/activityLogService');
const catchAsync = require('../utils/catchAsync');
const AppError = require('../utils/AppError');

const createExternalActivity = catchAsync(async (req, res, next) => {
  const { userId, activityType, description } = req.body;

  if (!userId || !activityType) {
    return next(new AppError('userId dan activityType wajib diisi.', 400));
  }

  if (!mongoose.Types.ObjectId.isValid(userId)) {
    return next(new AppError('Format userId tidak valid.', 400));
  }

  const log = await activityLogService.createLog({
    userId,
    activityType,
    description: description || `Aktivitas eksternal: ${activityType}`,
    source: 'external',
    actor: 'external-system',
  });

  res.status(201).json({
    status: 'success',
    message: 'Activity log dari sistem eksternal berhasil dicatat.',
    data: { log },
  });
});

module.exports = { createExternalActivity };
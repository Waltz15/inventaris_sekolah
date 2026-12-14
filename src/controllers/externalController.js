const User = require('../models/User');
const activityLogService = require('../services/activityLogService');
const catchAsync = require('../utils/catchAsync');
const AppError = require('../utils/AppError');

const createExternalActivity = catchAsync(async (req, res, next) => {
  const { userId, activityType, description } = req.body;

  // Validasi format sudah dilakukan oleh externalValidator; di sini pastikan user-nya ada.
  const user = await User.findOne({ _id: userId, archived: false });
  if (!user) {
    return next(new AppError('User dengan userId tersebut tidak ditemukan.', 404));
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
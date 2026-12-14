const mongoose = require('mongoose');
const ActivityLog = require('../models/ActivityLog');
const AppError = require('../utils/AppError');
const { getPagination, buildPaginationMeta } = require('../utils/pagination');

/**
 * Mencatat satu activity log. Dipanggil oleh service lain (login, loan, return,
 * perubahan barang) maupun oleh endpoint callback sistem eksternal.
 */
const createLog = async ({ userId = null, activityType, description, source = 'internal', actor = 'system' }) => {
  return ActivityLog.create({
    user: userId,
    activityType,
    description,
    source,
    created_by: String(actor),
    updated_by: String(actor),
  });
};

const parseDate = (value, name, endOfDay = false) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new AppError(`Parameter ${name} bukan tanggal yang valid.`, 400);
  }
  // Jika hanya tanggal (YYYY-MM-DD) dikirim sebagai endDate, ikutkan seluruh hari tsb.
  if (endOfDay && /^\d{4}-\d{2}-\d{2}$/.test(String(value))) {
    date.setUTCHours(23, 59, 59, 999);
  }
  return date;
};

/**
 * Filter lanjutan: activityType, source, userId, startDate, endDate.
 */
const buildFilter = (query = {}) => {
  const filter = { archived: false };

  if (query.activityType) filter.activityType = String(query.activityType);
  if (query.source) {
    if (!['internal', 'external'].includes(query.source)) {
      throw new AppError('Parameter source harus internal atau external.', 400);
    }
    filter.source = query.source;
  }
  if (query.userId) {
    if (!mongoose.Types.ObjectId.isValid(query.userId)) {
      throw new AppError('Format userId tidak valid.', 400);
    }
    filter.user = query.userId;
  }
  if (query.startDate || query.endDate) {
    filter.created_at = {};
    if (query.startDate) filter.created_at.$gte = parseDate(query.startDate, 'startDate');
    if (query.endDate) filter.created_at.$lte = parseDate(query.endDate, 'endDate', true);
  }

  return filter;
};

const findLogs = async (filter, query) => {
  const { page, limit, skip } = getPagination(query, 20);
  const sort = query.sort === 'created_at' ? { created_at: 1 } : { created_at: -1 };

  const [logs, total] = await Promise.all([
    ActivityLog.find(filter).populate('user', 'name email role').sort(sort).skip(skip).limit(limit),
    ActivityLog.countDocuments(filter),
  ]);

  return { logs, pagination: buildPaginationMeta(total, page, limit) };
};

const getAllLogs = async (query = {}) => findLogs(buildFilter(query), query);

const getMyLogs = async (userId, query = {}) => {
  const filter = buildFilter({ ...query, userId: undefined });
  filter.user = userId;
  return findLogs(filter, query);
};

module.exports = { createLog, getAllLogs, getMyLogs };

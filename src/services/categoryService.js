const Category = require('../models/Category');
const AppError = require('../utils/AppError');
const activityLogService = require('./activityLogService');

const getAllCategories = async () => {
  return Category.find({ archived: false }).sort({ name: 1 });
};

const getCategoryById = async (id) => {
  const category = await Category.findOne({ _id: id, archived: false });
  if (!category) {
    throw new AppError('Kategori tidak ditemukan.', 404);
  }
  return category;
};

const createCategory = async (data, actorId) => {
  const existing = await Category.findOne({
    name: { $regex: new RegExp(`^${data.name.trim()}$`, 'i') },
    archived: false,
  });

  if (existing) {
    throw new AppError('Nama kategori sudah ada.', 409);
  }

  const category = await Category.create({
    name: data.name.trim(),
    description: data.description || '',
    created_by: String(actorId),
    updated_by: String(actorId),
  });

  await activityLogService.createLog({
    userId: actorId,
    activityType: 'create_category',
    description: `Admin membuat kategori baru: ${category.name}.`,
    actor: String(actorId),
  });

  return category;
};

const updateCategory = async (id, data, actorId) => {
  const category = await getCategoryById(id);

  if (data.name !== undefined) category.name = data.name.trim();
  if (data.description !== undefined) category.description = data.description.trim();
  category.updated_by = String(actorId);

  await category.save();

  await activityLogService.createLog({
    userId: actorId,
    activityType: 'update_category',
    description: `Admin memperbarui kategori: ${category.name}.`,
    actor: String(actorId),
  });

  return category;
};

const deleteCategory = async (id, actorId) => {
  const category = await getCategoryById(id);

  category.archived = true;
  category.updated_by = String(actorId);
  await category.save();

  await activityLogService.createLog({
    userId: actorId,
    activityType: 'delete_category',
    description: `Admin mengarsipkan kategori: ${category.name}.`,
    actor: String(actorId),
  });

  return category;
};

module.exports = {
  getAllCategories,
  getCategoryById,
  createCategory,
  updateCategory,
  deleteCategory,
};
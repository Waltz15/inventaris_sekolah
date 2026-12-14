const Category = require('../models/Category');
const Item = require('../models/Item');
const AppError = require('../utils/AppError');
const escapeRegex = require('../utils/escapeRegex');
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

const ensureNameAvailable = async (name, excludeId = null) => {
  const filter = {
    name: { $regex: `^${escapeRegex(name.trim())}$`, $options: 'i' },
    archived: false,
  };
  if (excludeId) filter._id = { $ne: excludeId };

  if (await Category.exists(filter)) {
    throw new AppError('Nama kategori sudah ada.', 409);
  }
};

const createCategory = async (data, actorId) => {
  await ensureNameAvailable(data.name);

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

  if (data.name !== undefined) {
    await ensureNameAvailable(data.name, category._id);
    category.name = data.name.trim();
  }
  if (data.description !== undefined) category.description = String(data.description).trim();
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

  // Cegah kategori diarsipkan selagi masih dipakai barang aktif.
  const activeItems = await Item.countDocuments({ category: category._id, archived: false });
  if (activeItems > 0) {
    throw new AppError(
      `Kategori masih dipakai oleh ${activeItems} barang aktif. Pindahkan atau arsipkan barangnya terlebih dahulu.`,
      409
    );
  }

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
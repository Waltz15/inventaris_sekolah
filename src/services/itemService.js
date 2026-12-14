const Item = require('../models/Item');
const Category = require('../models/Category');
const Loan = require('../models/Loan');
const AppError = require('../utils/AppError');
const activityLogService = require('./activityLogService');
const escapeRegex = require('../utils/escapeRegex');
const { getPagination, buildPaginationMeta } = require('../utils/pagination');

const ACTIVE_LOAN_STATUSES = ['pending', 'approved', 'borrowed', 'overdue'];

const getAllItems = async (query = {}) => {
  const filter = { archived: false };

  if (query.search && String(query.search).trim() !== '') {
    const keyword = escapeRegex(String(query.search).trim());
    filter.$or = [
      { name: { $regex: keyword, $options: 'i' } },
      { description: { $regex: keyword, $options: 'i' } },
    ];
  }

  if (query.category) {
    filter.category = query.category;
  }

  if (query.condition) {
    filter.condition = query.condition;
  }

  const allowedSortFields = ['name', '-name', 'stock', '-stock', 'created_at', '-created_at', 'createdAt', '-createdAt'];
  let sortOption = { created_at: -1 };
  if (query.sort && allowedSortFields.includes(query.sort)) {
    if (query.sort === 'createdAt') sortOption = { created_at: 1 };
    else if (query.sort === '-createdAt') sortOption = { created_at: -1 };
    else if (query.sort.startsWith('-')) {
      sortOption = { [query.sort.slice(1)]: -1 };
    } else {
      sortOption = { [query.sort]: 1 };
    }
  }

  // _id sebagai tie-breaker agar urutan pagination stabil saat nilai sort sama
  sortOption._id = 1;

  const { page, limit, skip } = getPagination(query);

  const [items, total] = await Promise.all([
    Item.find(filter)
      .populate('category', 'name description')
      .sort(sortOption)
      .skip(skip)
      .limit(limit),
    Item.countDocuments(filter),
  ]);

  return {
    items,
    pagination: buildPaginationMeta(total, page, limit),
  };
};

const getItemById = async (id) => {
  const item = await Item.findOne({ _id: id, archived: false }).populate('category', 'name description');
  if (!item) {
    throw new AppError('Barang tidak ditemukan.', 404);
  }
  return item;
};

const createItem = async (data, actorId) => {
  const category = await Category.findOne({ _id: data.category, archived: false });
  if (!category) {
    throw new AppError('Kategori barang tidak ditemukan.', 404);
  }

  const stock = Number(data.stock);
  if (!Number.isInteger(stock) || stock < 0) {
    throw new AppError('Jumlah stok harus berupa bilangan bulat dan tidak boleh negatif.', 400);
  }

  const item = await Item.create({
    name: data.name.trim(),
    description: data.description.trim(),
    stock,
    condition: data.condition || 'good',
    imageUrl: data.imageUrl || '',
    category: category._id,
    created_by: String(actorId),
    updated_by: String(actorId),
  });

  await item.populate('category', 'name description');

  await activityLogService.createLog({
    userId: actorId,
    activityType: 'create_item',
    description: `Admin menambahkan barang baru: ${item.name} (stok: ${item.stock}, kategori: ${category.name}).`,
    actor: String(actorId),
  });

  return item;
};

const updateItem = async (id, data, actorId) => {
  const item = await Item.findOne({ _id: id, archived: false });
  if (!item) {
    throw new AppError('Barang tidak ditemukan.', 404);
  }

  if (data.category !== undefined) {
    const category = await Category.findOne({ _id: data.category, archived: false });
    if (!category) {
      throw new AppError('Kategori tujuan tidak ditemukan.', 404);
    }
    item.category = category._id;
  }

  if (data.stock !== undefined) {
    const stock = Number(data.stock);
    if (!Number.isInteger(stock) || stock < 0) {
      throw new AppError('Jumlah stok harus berupa bilangan bulat dan tidak boleh negatif.', 400);
    }
    item.stock = stock;
  }

  if (data.name !== undefined) item.name = data.name.trim();
  if (data.description !== undefined) item.description = data.description.trim();
  if (data.condition !== undefined) item.condition = data.condition;
  if (data.imageUrl !== undefined) item.imageUrl = data.imageUrl;

  item.updated_by = String(actorId);
  await item.save();
  await item.populate('category', 'name description');

  await activityLogService.createLog({
    userId: actorId,
    activityType: 'update_item',
    description: `Admin memperbarui data barang: ${item.name} (stok saat ini: ${item.stock}).`,
    actor: String(actorId),
  });

  return item;
};

const deleteItem = async (id, actorId) => {
  const item = await Item.findOne({ _id: id, archived: false });
  if (!item) {
    throw new AppError('Barang tidak ditemukan.', 404);
  }

  // Barang yang masih dalam proses pinjam tidak boleh diarsipkan,
  // karena pengembalian stoknya nanti tidak akan bisa diproses.
  const activeLoans = await Loan.countDocuments({
    item: item._id,
    status: { $in: ACTIVE_LOAN_STATUSES },
    archived: false,
  });
  if (activeLoans > 0) {
    throw new AppError(
      `Barang masih memiliki ${activeLoans} peminjaman yang belum selesai, tidak dapat diarsipkan.`,
      409
    );
  }

  item.archived = true;
  item.updated_by = String(actorId);
  await item.save();

  await activityLogService.createLog({
    userId: actorId,
    activityType: 'delete_item',
    description: `Admin mengarsipkan (soft delete) barang: ${item.name}.`,
    actor: String(actorId),
  });

  return item;
};

module.exports = {
  getAllItems,
  getItemById,
  createItem,
  updateItem,
  deleteItem,
};
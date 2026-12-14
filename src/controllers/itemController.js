const itemService = require('../services/itemService');
const catchAsync = require('../utils/catchAsync');

const getAllItems = catchAsync(async (req, res) => {
  const result = await itemService.getAllItems(req.query);
  res.status(200).json({
    status: 'success',
    results: result.items.length,
    pagination: result.pagination,
    data: { items: result.items },
  });
});

const getItemById = catchAsync(async (req, res) => {
  const item = await itemService.getItemById(req.params.id);
  res.status(200).json({
    status: 'success',
    data: { item },
  });
});

const createItem = catchAsync(async (req, res) => {
  const item = await itemService.createItem(req.body, req.user._id);
  res.status(201).json({
    status: 'success',
    message: 'Barang berhasil ditambahkan.',
    data: { item },
  });
});

const updateItem = catchAsync(async (req, res) => {
  const item = await itemService.updateItem(req.params.id, req.body, req.user._id);
  res.status(200).json({
    status: 'success',
    message: 'Barang berhasil diperbarui.',
    data: { item },
  });
});

const deleteItem = catchAsync(async (req, res) => {
  const item = await itemService.deleteItem(req.params.id, req.user._id);
  res.status(200).json({
    status: 'success',
    message: 'Barang berhasil dihapus/diarsipkan.',
    data: { item },
  });
});

module.exports = {
  getAllItems,
  getItemById,
  createItem,
  updateItem,
  deleteItem,
};
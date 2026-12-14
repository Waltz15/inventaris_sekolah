const categoryService = require('../services/categoryService');
const catchAsync = require('../utils/catchAsync');

const getAllCategories = catchAsync(async (req, res) => {
  const categories = await categoryService.getAllCategories();
  res.status(200).json({
    status: 'success',
    results: categories.length,
    data: { categories },
  });
});

const getCategoryById = catchAsync(async (req, res) => {
  const category = await categoryService.getCategoryById(req.params.id);
  res.status(200).json({
    status: 'success',
    data: { category },
  });
});

const createCategory = catchAsync(async (req, res) => {
  const category = await categoryService.createCategory(req.body, req.user._id);
  res.status(201).json({
    status: 'success',
    message: 'Kategori berhasil dibuat.',
    data: { category },
  });
});

const updateCategory = catchAsync(async (req, res) => {
  const category = await categoryService.updateCategory(req.params.id, req.body, req.user._id);
  res.status(200).json({
    status: 'success',
    message: 'Kategori berhasil diperbarui.',
    data: { category },
  });
});

const deleteCategory = catchAsync(async (req, res) => {
  const category = await categoryService.deleteCategory(req.params.id, req.user._id);
  res.status(200).json({
    status: 'success',
    message: 'Kategori berhasil dihapus/diarsipkan.',
    data: { category },
  });
});

module.exports = {
  getAllCategories,
  getCategoryById,
  createCategory,
  updateCategory,
  deleteCategory,
};
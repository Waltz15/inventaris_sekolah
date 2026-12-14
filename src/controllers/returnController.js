const returnService = require('../services/returnService');
const catchAsync = require('../utils/catchAsync');

const createReturn = catchAsync(async (req, res) => {
  const returnData = await returnService.createReturn(req.body, req.user);
  res.status(201).json({
    status: 'success',
    message: 'Pengajuan pengembalian berhasil dibuat.',
    data: { return: returnData },
  });
});

const getMyReturns = catchAsync(async (req, res) => {
  const result = await returnService.getMyReturns(req.user._id, req.query);
  res.status(200).json({
    status: 'success',
    results: result.returns.length,
    pagination: result.pagination,
    data: { returns: result.returns },
  });
});

const getAllReturns = catchAsync(async (req, res) => {
  const result = await returnService.getAllReturns(req.query);
  res.status(200).json({
    status: 'success',
    results: result.returns.length,
    pagination: result.pagination,
    data: { returns: result.returns },
  });
});

const verifyReturn = catchAsync(async (req, res) => {
  const returnData = await returnService.verifyReturn(req.params.id, req.user);
  res.status(200).json({
    status: 'success',
    message: 'Pengembalian berhasil diverifikasi dan stok barang telah diperbarui.',
    data: { return: returnData },
  });
});

module.exports = {
  createReturn,
  getMyReturns,
  getAllReturns,
  verifyReturn,
};
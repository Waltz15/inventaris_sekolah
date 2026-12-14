const loanService = require('../services/loanService');
const catchAsync = require('../utils/catchAsync');

const createLoan = catchAsync(async (req, res) => {
  const loan = await loanService.createLoan(req.body, req.user);
  res.status(201).json({
    status: 'success',
    message: 'Pengajuan peminjaman berhasil dibuat.',
    data: { loan },
  });
});

const getMyLoans = catchAsync(async (req, res) => {
  const result = await loanService.getMyLoans(req.user._id, req.query);
  res.status(200).json({
    status: 'success',
    results: result.loans.length,
    pagination: result.pagination,
    data: { loans: result.loans },
  });
});

const getMyLoanById = catchAsync(async (req, res) => {
  const loan = await loanService.getMyLoanById(req.params.id, req.user._id);
  res.status(200).json({
    status: 'success',
    data: { loan },
  });
});

const getAllLoans = catchAsync(async (req, res) => {
  const result = await loanService.getAllLoans(req.query);
  res.status(200).json({
    status: 'success',
    results: result.loans.length,
    pagination: result.pagination,
    data: { loans: result.loans },
  });
});

const getLoanById = catchAsync(async (req, res) => {
  const loan = await loanService.getLoanById(req.params.id);
  res.status(200).json({
    status: 'success',
    data: { loan },
  });
});

const updateLoanStatus = catchAsync(async (req, res) => {
  const loan = await loanService.updateLoanStatus(req.params.id, req.body, req.user);
  res.status(200).json({
    status: 'success',
    message: 'Status peminjaman berhasil diperbarui.',
    data: { loan },
  });
});

module.exports = {
  createLoan,
  getMyLoans,
  getMyLoanById,
  getAllLoans,
  getLoanById,
  updateLoanStatus,
};
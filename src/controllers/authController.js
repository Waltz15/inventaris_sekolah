const authService = require('../services/authService');
const catchAsync = require('../utils/catchAsync');

const register = catchAsync(async (req, res) => {
  const result = await authService.registerUser(req.body);
  res.status(201).json({
    status: 'success',
    message: 'Registrasi pengguna berhasil.',
    data: result,
  });
});

const login = catchAsync(async (req, res) => {
  const result = await authService.loginUser(req.body);
  res.status(200).json({
    status: 'success',
    message: 'Login berhasil.',
    data: result,
  });
});

const getMe = catchAsync(async (req, res) => {
  const user = await authService.getCurrentUser(req.user._id);
  res.status(200).json({
    status: 'success',
    data: { user },
  });
});

module.exports = { register, login, getMe };
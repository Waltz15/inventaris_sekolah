const jwt = require('jsonwebtoken');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const activityLogService = require('./activityLogService');

const signToken = (user) => {
  return jwt.sign(
    { id: user._id, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
};

const registerUser = async ({ name, email, password, role }) => {
  const existingUser = await User.findOne({ email: email.toLowerCase().trim(), archived: false });
  if (existingUser) {
    throw new AppError('Email sudah terdaftar.', 409);
  }

  const safeRole = role === 'admin' ? 'admin' : 'user';

  const user = await User.create({
    name,
    email,
    password,
    role: safeRole,
    created_by: 'self-register',
    updated_by: 'self-register',
  });

  await activityLogService.createLog({
    userId: user._id,
    activityType: 'register',
    description: `Pengguna baru mendaftar: ${user.name} (${user.email}) dengan role ${user.role}.`,
    actor: String(user._id),
  });

  const token = signToken(user);

  return {
    user: {
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      created_at: user.created_at,
    },
    token,
  };
};

const loginUser = async ({ email, password }) => {
  if (!email || !password) {
    throw new AppError('Email dan password wajib diisi.', 400);
  }

  const user = await User.findOne({ email: email.toLowerCase().trim(), archived: false }).select('+password');
  if (!user || !(await user.comparePassword(password))) {
    throw new AppError('Email atau password salah.', 401);
  }

  const token = signToken(user);

  await activityLogService.createLog({
    userId: user._id,
    activityType: 'login',
    description: `Pengguna ${user.name} (${user.role}) berhasil login.`,
    actor: String(user._id),
  });

  return {
    user: {
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
    },
    token,
  };
};

const getCurrentUser = async (userId) => {
  const user = await User.findById(userId);
  if (!user || user.archived) {
    throw new AppError('User tidak ditemukan.', 404);
  }
  return user;
};

module.exports = { registerUser, loginUser, getCurrentUser };
const jwt = require('jsonwebtoken');
const config = require('../config/db');
const User = require('../models/User');
const { ROLES } = require('../utils/constants');

const generateToken = (userId) => {
  return jwt.sign({ id: userId }, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn,
  });
};

const register = async (userData) => {
  const existing = await User.findOne({ email: userData.email });
  if (existing) {
    throw new Error('Email already registered');
  }

  if (userData.role && !Object.values(ROLES).includes(userData.role)) {
    throw new Error('Invalid role');
  }

  const user = await User.create(userData);
  const token = generateToken(user._id);

  return { user, token };
};

const login = async (email, password) => {
  const user = await User.findOne({ email }).select('+password');
  if (!user) {
    throw new Error('Invalid email or password');
  }

  if (user.status !== 'Active') {
    throw new Error('Account is not active');
  }

  const isMatch = await user.comparePassword(password);
  if (!isMatch) {
    throw new Error('Invalid email or password');
  }

  const token = generateToken(user._id);
  user.password = undefined;

  return { user, token };
};

const getProfile = async (userId) => {
  const user = await User.findById(userId);
  if (!user) {
    throw new Error('User not found');
  }
  return user;
};

module.exports = {
  generateToken,
  register,
  login,
  getProfile,
};

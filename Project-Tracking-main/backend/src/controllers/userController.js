const User = require('../models/User');
const { sendSuccess, sendError } = require('../utils/helpers');

const getUsers = async (req, res) => {
  try {
    const query = {};
    if (req.query.role) query.role = req.query.role;
    if (req.query.status) query.status = req.query.status;
    if (req.query.search) {
      query.$or = [
        { name: { $regex: req.query.search, $options: 'i' } },
        { email: { $regex: req.query.search, $options: 'i' } },
      ];
    }

    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 10;
    const skip = (page - 1) * limit;

    const [users, total] = await Promise.all([
      User.find(query).sort({ createdAt: -1 }).skip(skip).limit(limit),
      User.countDocuments(query),
    ]);

    return sendSuccess(res, 'Users retrieved', {
      users,
      pagination: { total, page, limit, totalPages: Math.ceil(total / limit) },
    });
  } catch (error) {
    return sendError(res, error.message, 500);
  }
};

const getUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return sendError(res, 'User not found', 404);
    return sendSuccess(res, 'User retrieved', { user });
  } catch (error) {
    return sendError(res, error.message, 500);
  }
};

const createUser = async (req, res) => {
  try {
    const existing = await User.findOne({ email: req.body.email });
    if (existing) return sendError(res, 'Email already registered', 400);

    const user = await User.create(req.body);
    return sendSuccess(res, 'User created', { user }, 201);
  } catch (error) {
    return sendError(res, error.message, 400);
  }
};

const updateUser = async (req, res) => {
  try {
    const { password, ...updates } = req.body;
    const user = await User.findById(req.params.id);

    if (!user) return sendError(res, 'User not found', 404);

    Object.assign(user, updates);
    if (password) user.password = password;
    await user.save();

    return sendSuccess(res, 'User updated', { user });
  } catch (error) {
    return sendError(res, error.message, 400);
  }
};

const deleteUser = async (req, res) => {
  try {
    const user = await User.findByIdAndDelete(req.params.id);
    if (!user) return sendError(res, 'User not found', 404);
    return sendSuccess(res, 'User deleted');
  } catch (error) {
    return sendError(res, error.message, 500);
  }
};

module.exports = { getUsers, getUser, createUser, updateUser, deleteUser };

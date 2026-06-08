const authService = require('../services/authService');
const { sendSuccess, sendError } = require('../utils/helpers');
const { ROLES } = require('../utils/constants');

const register = async (req, res) => {
  try {
    const role = req.body.role || ROLES.CLIENT;
    const { user, token } = await authService.register({ ...req.body, role });

    return sendSuccess(res, 'User registered successfully', { user, token }, 201);
  } catch (error) {
    return sendError(res, error.message, 400);
  }
};

const login = async (req, res) => {
  try {
    const { email, password } = req.body;
    const { user, token } = await authService.login(email, password);

    return sendSuccess(res, 'Login successful', { user, token });
  } catch (error) {
    return sendError(res, error.message, 401);
  }
};

const getProfile = async (req, res) => {
  try {
    const user = await authService.getProfile(req.user._id);
    return sendSuccess(res, 'Profile retrieved', { user });
  } catch (error) {
    return sendError(res, error.message, 404);
  }
};

const logout = async (_req, res) => {
  return sendSuccess(res, 'Logged out successfully');
};

module.exports = { register, login, getProfile, logout };

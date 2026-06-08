const jwt = require('jsonwebtoken');
const config = require('../config/db');
const User = require('../models/User');
const { sendError } = require('../utils/helpers');

const protect = async (req, res, next) => {
  try {
    let token;

    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
      token = req.headers.authorization.split(' ')[1];
    }

    if (!token) {
      return sendError(res, 'Not authorized. No token provided.', 401);
    }

    const decoded = jwt.verify(token, config.jwtSecret);
    const user = await User.findById(decoded.id);

    if (!user) {
      return sendError(res, 'User not found. Token invalid.', 401);
    }

    if (user.status !== 'Active') {
      return sendError(res, 'Account is not active.', 403);
    }

    req.user = user;
    next();
  } catch (error) {
    return sendError(res, 'Not authorized. Invalid token.', 401);
  }
};

module.exports = { protect };

const { ROLES } = require('../utils/constants');
const { sendError } = require('../utils/helpers');

const authorize = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return sendError(res, 'Not authorized.', 401);
    }

    if (allowedRoles.includes(req.user.role) || req.user.role === ROLES.SUPER_ADMIN) {
      return next();
    }

    return sendError(res, 'Access denied. Insufficient permissions.', 403);
  };
};

const adminOnly = authorize(ROLES.SUPER_ADMIN);
const managerAndAbove = authorize(ROLES.SUPER_ADMIN, ROLES.PROJECT_MANAGER);
const engineerAndAbove = authorize(
  ROLES.SUPER_ADMIN,
  ROLES.PROJECT_MANAGER,
  ROLES.SITE_ENGINEER
);
const inventoryAndAbove = authorize(
  ROLES.SUPER_ADMIN,
  ROLES.PROJECT_MANAGER,
  ROLES.INVENTORY_MANAGER
);

module.exports = {
  authorize,
  adminOnly,
  managerAndAbove,
  engineerAndAbove,
  inventoryAndAbove,
};

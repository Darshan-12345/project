const { body, param, query } = require('express-validator');
const {
  ROLES,
  PROJECT_STATUS,
  TASK_PRIORITY,
  TASK_STATUS,
  MILESTONE_STATUS,
  DOCUMENT_TYPES,
  APPROVAL_TYPES,
  APPROVAL_STATUS,
  RESOURCE_TYPES,
  USER_STATUS,
} = require('../utils/constants');

const registerValidator = [
  body('name').trim().notEmpty().withMessage('Name is required'),
  body('email').isEmail().withMessage('Valid email is required'),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  body('role').optional().isIn(Object.values(ROLES)).withMessage('Invalid role'),
  body('department').optional().trim(),
];

const loginValidator = [
  body('email').isEmail().withMessage('Valid email is required'),
  body('password').notEmpty().withMessage('Password is required'),
];

const projectValidator = [
  body('projectName').trim().notEmpty().withMessage('Project name is required'),
  body('clientName').trim().notEmpty().withMessage('Client name is required'),
  body('capacityKW').isFloat({ min: 0.1 }).withMessage('Capacity must be greater than 0'),
  body('location').trim().notEmpty().withMessage('Location is required'),
  body('startDate').isISO8601().withMessage('Valid start date is required'),
  body('expectedEndDate').isISO8601().withMessage('Valid expected end date is required'),
  body('status').optional().isIn(PROJECT_STATUS).withMessage('Invalid status'),
  body('budget').optional().isFloat({ min: 0 }).withMessage('Budget must be non-negative'),
];

const projectUpdateValidator = [
  body('projectName').optional().trim().notEmpty().withMessage('Project name cannot be empty'),
  body('capacityKW').optional().isFloat({ min: 0.1 }).withMessage('Capacity must be greater than 0'),
  body('status').optional().isIn(PROJECT_STATUS).withMessage('Invalid status'),
  body('startDate').optional().isISO8601().withMessage('Invalid start date'),
  body('expectedEndDate').optional().isISO8601().withMessage('Invalid expected end date'),
  body('actualEndDate').optional().isISO8601().withMessage('Invalid actual end date'),
];

const taskValidator = [
  body('projectId').notEmpty().withMessage('Project ID is required'),
  body('taskName').trim().notEmpty().withMessage('Task name is required'),
  body('priority').optional().isIn(TASK_PRIORITY).withMessage('Invalid priority'),
  body('status').optional().isIn(TASK_STATUS).withMessage('Invalid status'),
  body('deadline').isISO8601().withMessage('Valid deadline is required'),
];

const milestoneValidator = [
  body('projectId').notEmpty().withMessage('Project ID is required'),
  body('milestoneName').trim().notEmpty().withMessage('Milestone name is required'),
  body('dueDate').isISO8601().withMessage('Valid due date is required'),
  body('completionPercent').optional().isFloat({ min: 0, max: 100 }).withMessage('Completion must be 0-100'),
  body('status').optional().isIn(MILESTONE_STATUS).withMessage('Invalid status'),
];

const userValidator = [
  body('name').trim().notEmpty().withMessage('Name is required'),
  body('email').isEmail().withMessage('Valid email is required'),
  body('password').optional().isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  body('role').isIn(Object.values(ROLES)).withMessage('Invalid role'),
  body('status').optional().isIn(USER_STATUS).withMessage('Invalid status'),
];

const approvalValidator = [
  body('projectId').notEmpty().withMessage('Project ID is required'),
  body('approvalType').isIn(APPROVAL_TYPES).withMessage('Invalid approval type'),
  body('status').optional().isIn(APPROVAL_STATUS).withMessage('Invalid status'),
];

const resourceValidator = [
  body('resourceType').isIn(RESOURCE_TYPES).withMessage('Invalid resource type'),
  body('resourceName').trim().notEmpty().withMessage('Resource name is required'),
  body('utilizationPercent').optional().isFloat({ min: 0, max: 100 }).withMessage('Utilization must be 0-100'),
];

const mongoIdParam = (name = 'id') => [
  param(name).isMongoId().withMessage(`Invalid ${name}`),
];

const documentUploadValidator = [
  body('projectId').notEmpty().withMessage('Project ID is required'),
  body('documentType').isIn(DOCUMENT_TYPES).withMessage('Invalid document type'),
];

module.exports = {
  registerValidator,
  loginValidator,
  projectValidator,
  projectUpdateValidator,
  taskValidator,
  milestoneValidator,
  userValidator,
  approvalValidator,
  resourceValidator,
  mongoIdParam,
  documentUploadValidator,
};

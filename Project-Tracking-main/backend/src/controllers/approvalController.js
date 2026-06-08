const approvalService = require('../services/approvalService');
const { sendSuccess, sendError } = require('../utils/helpers');

const getApprovals = async (req, res) => {
  try {
    const approvals = await approvalService.getAllApprovals(req.query);
    return sendSuccess(res, 'Approvals retrieved', { approvals });
  } catch (error) {
    return sendError(res, error.message, 500);
  }
};

const getApprovalsByProject = async (req, res) => {
  try {
    const approvals = await approvalService.getApprovalsByProject(req.params.projectId);
    return sendSuccess(res, 'Project approvals retrieved', { approvals });
  } catch (error) {
    return sendError(res, error.message, 500);
  }
};

const createApproval = async (req, res) => {
  try {
    const approval = await approvalService.createApproval(req.body);
    const populated = await approval.populate([
      { path: 'projectId', select: 'projectId projectName' },
      { path: 'approvedBy', select: 'name email role' },
    ]);

    return sendSuccess(res, 'Approval created', { approval: populated }, 201);
  } catch (error) {
    return sendError(res, error.message, 400);
  }
};

const updateApproval = async (req, res) => {
  try {
    const approval = await approvalService.updateApproval(
      req.params.id,
      req.body,
      req.user._id
    );

    return sendSuccess(res, 'Approval updated', { approval });
  } catch (error) {
    return sendError(res, error.message, 400);
  }
};

module.exports = { getApprovals, getApprovalsByProject, createApproval, updateApproval };

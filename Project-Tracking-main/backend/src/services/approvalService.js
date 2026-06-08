const Approval = require('../models/Approval');
const { APPROVAL_WORKFLOW } = require('../utils/constants');

const getPreviousApprovalType = (approvalType) => {
  const index = APPROVAL_WORKFLOW.indexOf(approvalType);
  if (index <= 0) return null;
  return APPROVAL_WORKFLOW[index - 1];
};

const validateWorkflow = async (projectId, approvalType) => {
  const previousType = getPreviousApprovalType(approvalType);
  if (!previousType) return true;

  const previousApproval = await Approval.findOne({
    projectId,
    approvalType: previousType,
    status: 'Approved',
  });

  if (!previousApproval) {
    throw new Error(
      `Cannot create ${approvalType}. ${previousType} must be approved first.`
    );
  }

  return true;
};

const getAllApprovals = async (filters = {}) => {
  const query = {};
  if (filters.status) query.status = filters.status;
  if (filters.approvalType) query.approvalType = filters.approvalType;

  return Approval.find(query)
    .populate('projectId', 'projectId projectName')
    .populate('approvedBy', 'name email role')
    .sort({ timestamp: -1 });
};

const getApprovalsByProject = async (projectId) => {
  return Approval.find({ projectId })
    .populate('approvedBy', 'name email role')
    .sort({ timestamp: 1 });
};

const createApproval = async (data) => {
  await validateWorkflow(data.projectId, data.approvalType);

  const existing = await Approval.findOne({
    projectId: data.projectId,
    approvalType: data.approvalType,
  });

  if (existing) {
    throw new Error(`${data.approvalType} already exists for this project`);
  }

  return Approval.create(data);
};

const updateApproval = async (id, updates, userId) => {
  const approval = await Approval.findById(id);
  if (!approval) throw new Error('Approval not found');

  if (updates.status === 'Approved' || updates.status === 'Rejected') {
    if (approval.status !== 'Pending') {
      throw new Error('Approval has already been processed');
    }

    if (updates.status === 'Approved') {
      await validateWorkflow(approval.projectId, approval.approvalType);
    }

    updates.approvedBy = userId;
    updates.timestamp = new Date();
  }

  const updated = await Approval.findByIdAndUpdate(id, updates, {
    new: true,
    runValidators: true,
  })
    .populate('projectId', 'projectId projectName')
    .populate('approvedBy', 'name email role');

  return updated;
};

const getNextApprovalType = (projectId) => {
  return Approval.find({ projectId, status: 'Pending' }).sort({ timestamp: 1 }).limit(1);
};

module.exports = {
  getAllApprovals,
  getApprovalsByProject,
  createApproval,
  updateApproval,
  validateWorkflow,
  getNextApprovalType,
};

const Milestone = require('../models/Milestone');
const { sendSuccess, sendError } = require('../utils/helpers');

const getMilestones = async (req, res) => {
  try {
    const query = {};
    if (req.query.projectId) query.projectId = req.query.projectId;
    if (req.query.status) query.status = req.query.status;

    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 10;
    const skip = (page - 1) * limit;

    const [milestones, total] = await Promise.all([
      Milestone.find(query)
        .populate('projectId', 'projectId projectName')
        .sort({ dueDate: 1 })
        .skip(skip)
        .limit(limit),
      Milestone.countDocuments(query),
    ]);

    return sendSuccess(res, 'Milestones retrieved', {
      milestones,
      pagination: { total, page, limit, totalPages: Math.ceil(total / limit) },
    });
  } catch (error) {
    return sendError(res, error.message, 500);
  }
};

const getMilestone = async (req, res) => {
  try {
    const milestone = await Milestone.findById(req.params.id).populate(
      'projectId',
      'projectId projectName'
    );

    if (!milestone) return sendError(res, 'Milestone not found', 404);
    return sendSuccess(res, 'Milestone retrieved', { milestone });
  } catch (error) {
    return sendError(res, error.message, 500);
  }
};

const createMilestone = async (req, res) => {
  try {
    const milestone = await Milestone.create(req.body);
    const populated = await Milestone.findById(milestone._id).populate(
      'projectId',
      'projectId projectName'
    );

    return sendSuccess(res, 'Milestone created', { milestone: populated }, 201);
  } catch (error) {
    return sendError(res, error.message, 400);
  }
};

const updateMilestone = async (req, res) => {
  try {
    const milestone = await Milestone.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    }).populate('projectId', 'projectId projectName');

    if (!milestone) return sendError(res, 'Milestone not found', 404);
    return sendSuccess(res, 'Milestone updated', { milestone });
  } catch (error) {
    return sendError(res, error.message, 400);
  }
};

const deleteMilestone = async (req, res) => {
  try {
    const milestone = await Milestone.findByIdAndDelete(req.params.id);
    if (!milestone) return sendError(res, 'Milestone not found', 404);
    return sendSuccess(res, 'Milestone deleted');
  } catch (error) {
    return sendError(res, error.message, 500);
  }
};

module.exports = { getMilestones, getMilestone, createMilestone, updateMilestone, deleteMilestone };

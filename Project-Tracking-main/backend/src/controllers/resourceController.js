const Resource = require('../models/Resource');
const { sendSuccess, sendError } = require('../utils/helpers');

const getResources = async (req, res) => {
  try {
    const query = {};
    if (req.query.resourceType) query.resourceType = req.query.resourceType;
    if (req.query.availability) query.availability = req.query.availability;
    if (req.query.assignedProject) query.assignedProject = req.query.assignedProject;

    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 10;
    const skip = (page - 1) * limit;

    const [resources, total] = await Promise.all([
      Resource.find(query)
        .populate('assignedProject', 'projectId projectName')
        .sort({ resourceName: 1 })
        .skip(skip)
        .limit(limit),
      Resource.countDocuments(query),
    ]);

    return sendSuccess(res, 'Resources retrieved', {
      resources,
      pagination: { total, page, limit, totalPages: Math.ceil(total / limit) },
    });
  } catch (error) {
    return sendError(res, error.message, 500);
  }
};

const getResource = async (req, res) => {
  try {
    const resource = await Resource.findById(req.params.id).populate(
      'assignedProject',
      'projectId projectName'
    );

    if (!resource) return sendError(res, 'Resource not found', 404);
    return sendSuccess(res, 'Resource retrieved', { resource });
  } catch (error) {
    return sendError(res, error.message, 500);
  }
};

const createResource = async (req, res) => {
  try {
    const resource = await Resource.create(req.body);
    const populated = await Resource.findById(resource._id).populate(
      'assignedProject',
      'projectId projectName'
    );

    return sendSuccess(res, 'Resource created', { resource: populated }, 201);
  } catch (error) {
    return sendError(res, error.message, 400);
  }
};

const updateResource = async (req, res) => {
  try {
    const resource = await Resource.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    }).populate('assignedProject', 'projectId projectName');

    if (!resource) return sendError(res, 'Resource not found', 404);
    return sendSuccess(res, 'Resource updated', { resource });
  } catch (error) {
    return sendError(res, error.message, 400);
  }
};

const deleteResource = async (req, res) => {
  try {
    const resource = await Resource.findByIdAndDelete(req.params.id);
    if (!resource) return sendError(res, 'Resource not found', 404);
    return sendSuccess(res, 'Resource deleted');
  } catch (error) {
    return sendError(res, error.message, 500);
  }
};

module.exports = { getResources, getResource, createResource, updateResource, deleteResource };

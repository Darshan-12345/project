const projectService = require('../services/projectService');
const lifecycleService = require('../services/lifecycleService');
const { sendSuccess, sendError } = require('../utils/helpers');

const getProjects = async (req, res) => {
  try {
    const result = await projectService.getAllProjects(req.query);
    return sendSuccess(res, 'Projects retrieved', result);
  } catch (error) {
    return sendError(res, error.message, 500);
  }
};

const getProject = async (req, res) => {
  try {
    const project = await projectService.getProjectById(req.params.id);
    return sendSuccess(res, 'Project retrieved', { project });
  } catch (error) {
    return sendError(res, error.message, 404);
  }
};

const createProject = async (req, res) => {
  try {
    const project = await projectService.createProject(req.body);
    return sendSuccess(res, 'Project created', { project }, 201);
  } catch (error) {
    return sendError(res, error.message, 400);
  }
};

const updateProject = async (req, res) => {
  try {
    const project = await projectService.updateProject(req.params.id, req.body);
    return sendSuccess(res, 'Project updated', { project });
  } catch (error) {
    return sendError(res, error.message, 404);
  }
};

const deleteProject = async (req, res) => {
  try {
    await projectService.deleteProject(req.params.id);
    return sendSuccess(res, 'Project deleted');
  } catch (error) {
    return sendError(res, error.message, 404);
  }
};

const getDashboardSummary = async (_req, res) => {
  try {
    const summary = await projectService.getDashboardSummary();
    return sendSuccess(res, 'Dashboard summary retrieved', summary);
  } catch (error) {
    return sendError(res, error.message, 500);
  }
};

const getLifecycleStatus = async (req, res) => {
  try {
    const status = await lifecycleService.getLifecycleStatus(req.params.id);
    return sendSuccess(res, 'Lifecycle status retrieved', status);
  } catch (error) {
    return sendError(res, error.message, 404);
  }
};

const advanceStage = async (req, res) => {
  try {
    const result = await lifecycleService.advanceStage(req.params.id, req.user.role);
    return sendSuccess(res, `Project advanced to "${result.transition.to}"`, result);
  } catch (error) {
    if (error.blockers) {
      return res.status(error.statusCode || 422).json({
        success: false,
        message: error.message,
        blockers: error.blockers,
      });
    }
    return sendError(res, error.message, 400);
  }
};

const regressStage = async (req, res) => {
  try {
    const { targetStatus, reason } = req.body;
    const result = await lifecycleService.regressStage(
      req.params.id,
      targetStatus,
      reason,
      req.user.role
    );
    return sendSuccess(res, `Project regressed to "${result.transition.to}"`, result);
  } catch (error) {
    return sendError(res, error.message, 400);
  }
};

module.exports = {
  getProjects,
  getProject,
  createProject,
  updateProject,
  deleteProject,
  getDashboardSummary,
  getLifecycleStatus,
  advanceStage,
  regressStage,
};

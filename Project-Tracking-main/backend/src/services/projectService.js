const Project = require('../models/Project');
const Approval = require('../models/Approval');
const { generateProjectId } = require('../utils/helpers');

const getAllProjects = async (filters = {}) => {
  const query = {};

  if (filters.status) query.status = filters.status;
  if (filters.managerId) query.managerId = filters.managerId;
  if (filters.healthStatus) query.healthStatus = filters.healthStatus;
  if (filters.search) {
    query.$or = [
      { projectName: { $regex: filters.search, $options: 'i' } },
      { clientName: { $regex: filters.search, $options: 'i' } },
      { projectId: { $regex: filters.search, $options: 'i' } },
      { location: { $regex: filters.search, $options: 'i' } },
    ];
  }

  const page = parseInt(filters.page, 10) || 1;
  const limit = parseInt(filters.limit, 10) || 10;
  const skip = (page - 1) * limit;

  const [projects, total] = await Promise.all([
    Project.find(query)
      .populate('managerId', 'name email role')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Project.countDocuments(query),
  ]);

  return {
    projects,
    pagination: { total, page, limit, totalPages: Math.ceil(total / limit) },
  };
};

const getProjectById = async (id) => {
  const project = await Project.findById(id).populate('managerId', 'name email role');
  if (!project) throw new Error('Project not found');
  return project;
};

const createProject = async (data) => {
  const projectId = await generateProjectId(Project);
  const project = await Project.create({ ...data, projectId });
  return project;
};

const updateProject = async (id, updates) => {
  const project = await Project.findByIdAndUpdate(id, updates, {
    new: true,
    runValidators: true,
  }).populate('managerId', 'name email role');

  if (!project) throw new Error('Project not found');
  return project;
};

const deleteProject = async (id) => {
  const project = await Project.findByIdAndDelete(id);
  if (!project) throw new Error('Project not found');
  return project;
};

const getDashboardSummary = async () => {
  const projects = await Project.find();
  const pendingApprovals = await Approval.countDocuments({ status: 'Pending' });

  const totalProjects = projects.length;
  const activeProjects = projects.filter((p) => p.status === 'In Progress').length;
  const completedProjects = projects.filter((p) => p.status === 'Completed').length;
  const delayedProjects = projects.filter((p) => p.delayDays > 0 && p.status !== 'Completed').length;
  const installedCapacity = projects
    .filter((p) => p.status === 'Completed')
    .reduce((sum, p) => sum + p.capacityKW, 0);

  const completedWithDates = projects.filter(
    (p) => p.status === 'Completed' && p.startDate && p.actualEndDate
  );
  let avgProjectDuration = 0;
  if (completedWithDates.length > 0) {
    const totalDays = completedWithDates.reduce((sum, p) => {
      const start = new Date(p.startDate);
      const end = new Date(p.actualEndDate);
      return sum + Math.ceil((end - start) / (1000 * 60 * 60 * 24));
    }, 0);
    avgProjectDuration = Math.round(totalDays / completedWithDates.length);
  }

  return {
    totalProjects,
    activeProjects,
    completedProjects,
    delayedProjects,
    installedCapacity,
    pendingApprovals,
    avgProjectDuration,
  };
};

module.exports = {
  getAllProjects,
  getProjectById,
  createProject,
  updateProject,
  deleteProject,
  getDashboardSummary,
};

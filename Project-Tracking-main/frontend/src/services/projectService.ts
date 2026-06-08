import { LIFECYCLE_STAGES } from '@nature-tek/shared';
import { api } from '../lib/api';
import { mockProjects, ProjectDetail, Milestone, Task, Approval, Document, ResourceAllocation } from '../mocks/projectMockData';

const CURRENT_DATE = new Date('2026-05-29T13:00:00Z');
let localProjects: ProjectDetail[] = [...mockProjects];

export interface GetProjectsFilters {
  search?: string;
  status?: string;
  type?: string;
  sortBy?: 'date' | 'progress' | 'capacity' | 'name';
  sortOrder?: 'asc' | 'desc';
  page?: number;
  limit?: number;
}

export interface PaginatedProjects {
  data: ProjectDetail[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

interface BackendPagination {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

interface BackendUser {
  _id: string;
  name: string;
  email: string;
  role: string;
}

interface BackendProject {
  _id: string;
  projectId: string;
  projectName: string;
  clientName: string;
  projectType: 'Residential' | 'Commercial' | 'Industrial';
  capacityKW: number;
  location: string;
  status: 'Planning' | 'In Progress' | 'On Hold' | 'Completed' | 'Maintenance';
  progress?: number;
  managerId?: BackendUser | string;
  startDate: string;
  expectedEndDate: string;
  actualEndDate?: string;
  delayDays?: number;
  budget?: number;
  createdAt?: string;
}

interface BackendTask {
  _id: string;
  taskName: string;
  status: string;
  priority: string;
  deadline?: string;
}

interface BackendMilestone {
  _id: string;
  milestoneName: string;
  status: string;
  dueDate: string;
}

interface BackendApproval {
  _id: string;
  approvalType: string;
  status: string;
  approvedBy?: BackendUser;
  timestamp?: string;
}

interface BackendDocument {
  _id: string;
  documentType: string;
  fileName: string;
  uploadedAt: string;
}

interface BackendResource {
  _id: string;
  resourceName: string;
  resourceType: string;
  availability?: string;
  utilizationPercent?: number;
}

export class ProjectService {
  static calculateProgress(project: ProjectDetail): number {
    if (project.status === 'COMPLETED') return 100;
    const stageIndex = LIFECYCLE_STAGES.indexOf(project.currentStage);
    if (stageIndex < 0) return project.tasks.length ? Math.round(project.tasks.filter((task) => task.status === 'DONE').length / project.tasks.length * 100) : 0;
    const stageProgress = (stageIndex / (LIFECYCLE_STAGES.length - 1)) * 80;
    const completedMilestones = project.milestones.filter((m) => m.status === 'COMPLETED').length;
    const milestoneProgress = project.milestones.length > 0 ? (completedMilestones / project.milestones.length) * 20 : 0;
    return Math.min(100, Math.round(stageProgress + milestoneProgress));
  }

  static calculateDelayDays(project: ProjectDetail): number {
    if (project.status === 'COMPLETED' || project.status === 'ARCHIVED') return 0;
    const targetEnd = new Date(project.targetEnd);
    if (targetEnd < CURRENT_DATE) {
      return Math.ceil(Math.abs(CURRENT_DATE.getTime() - targetEnd.getTime()) / (1000 * 60 * 60 * 24));
    }
    return 0;
  }

  static async getProjects(filters: GetProjectsFilters = {}): Promise<PaginatedProjects> {
    try {
      const query = new URLSearchParams();
      if (filters.search) query.set('search', filters.search);
      if (filters.status && filters.status !== 'ALL') query.set('status', toBackendProjectStatus(filters.status));
      if (filters.page) query.set('page', String(filters.page));
      if (filters.limit) query.set('limit', String(filters.limit));

      const response = await api<{ projects: BackendProject[]; pagination: BackendPagination }>(
        `/projects${query.toString() ? `?${query}` : ''}`
      );
      let data = response.projects.map(mapProject);
      if (filters.type && filters.type !== 'ALL') data = data.filter((p) => p.projectType === filters.type);
      data = sortProjects(data, filters);
      return {
        data,
        total: response.pagination.total,
        page: response.pagination.page,
        limit: response.pagination.limit,
        totalPages: Math.max(1, response.pagination.totalPages),
      };
    } catch {
      return getLocalProjects(filters);
    }
  }

  static async getProjectById(id: string): Promise<ProjectDetail | null> {
    try {
      const [{ project }, tasks, milestones, approvals, resources] = await Promise.all([
        api<{ project: BackendProject }>(`/projects/${id}`),
        api<{ tasks: BackendTask[]; pagination: BackendPagination }>(`/tasks?projectId=${id}&limit=100`).catch(() => ({ tasks: [] })),
        api<{ milestones: BackendMilestone[]; pagination: BackendPagination }>(`/milestones?projectId=${id}&limit=100`).catch(() => ({ milestones: [] })),
        api<{ approvals: BackendApproval[] }>(`/approvals/project/${id}`).catch(() => ({ approvals: [] })),
        api<{ resources: BackendResource[] }>(`/resources?projectId=${id}&limit=100`).catch(() => ({ resources: [] })),
      ]);
      const documents = await api<{ documents: BackendDocument[] }>(`/documents/${id}`).catch(() => ({ documents: [] }));
      return mapProject(project, {
        tasks: tasks.tasks.map(mapProjectTask),
        milestones: milestones.milestones.map(mapProjectMilestone),
        approvals: approvals.approvals.map(mapProjectApproval),
        documents: documents.documents.map(mapProjectDocument),
        resources: resources.resources.map(mapProjectResource),
      });
    } catch {
      const found = localProjects.find((p) => p.id === id);
      return found ? { ...found, delayDays: this.calculateDelayDays(found) } : null;
    }
  }

  static async createProject(
    data: Omit<ProjectDetail, 'id' | 'code' | 'currentStage' | 'status' | 'delayDays' | 'milestones' | 'tasks' | 'approvals' | 'documents' | 'resources'>
  ): Promise<ProjectDetail> {
    try {
      const response = await api<{ project: BackendProject }>('/projects', {
        method: 'POST',
        body: JSON.stringify(toBackendProjectPayload(data)),
      });
      return mapProject(response.project);
    } catch {
      const count = localProjects.length + 1;
      const newProject: ProjectDetail = {
        ...data,
        id: `p-${count}`,
        code: `PRJ-2026-${String(count).padStart(3, '0')}`,
        currentStage: 'PROJECT_CREATED',
        status: 'ACTIVE',
        delayDays: 0,
        milestones: [],
        tasks: [],
        approvals: [],
        documents: [],
        resources: [],
      };
      localProjects.push(newProject);
      return newProject;
    }
  }

  static async updateProject(id: string, updates: Partial<ProjectDetail>): Promise<ProjectDetail | null> {
    try {
      const response = await api<{ project: BackendProject }>(`/projects/${id}`, {
        method: 'PUT',
        body: JSON.stringify(toBackendProjectPayload(updates)),
      });
      return mapProject(response.project);
    } catch {
      const index = localProjects.findIndex((p) => p.id === id);
      if (index < 0) return null;
      localProjects[index] = { ...localProjects[index], ...updates, id: localProjects[index].id, code: localProjects[index].code };
      return localProjects[index];
    }
  }

  static async deleteProject(id: string): Promise<boolean> {
    try {
      await api('/projects/' + id, { method: 'DELETE' });
      return true;
    } catch {
      const before = localProjects.length;
      localProjects = localProjects.filter((p) => p.id !== id);
      return localProjects.length < before;
    }
  }
}

function mapProject(project: BackendProject, related: Partial<Pick<ProjectDetail, 'tasks' | 'milestones' | 'approvals' | 'documents' | 'resources'>> = {}): ProjectDetail {
  const locationParts = (project.location ?? '').split(',').map((part) => part.trim()).filter(Boolean);
  const manager = typeof project.managerId === 'object' ? project.managerId : undefined;
  const status = fromBackendProjectStatus(project.status);
  const targetEnd = toDate(project.expectedEndDate);
  const detail: ProjectDetail = {
    id: project._id,
    code: project.projectId,
    name: project.projectName,
    projectType: project.projectType.toUpperCase() as ProjectDetail['projectType'],
    clientType: project.projectType === 'Residential' ? 'INDIVIDUAL' : 'CORPORATE',
    capacityKw: project.capacityKW,
    clientName: project.clientName,
    clientEmail: '',
    siteAddress: project.location,
    siteCity: locationParts[0] ?? project.location ?? '',
    siteState: locationParts[1] ?? '',
    pmName: manager?.name ?? 'Unassigned',
    pmEmail: manager?.email ?? '',
    currentStage: status === 'COMPLETED' ? 'COMPLETED' : 'PROJECT_CREATED',
    status,
    targetStart: toDate(project.startDate),
    targetEnd,
    actualStart: toDate(project.startDate),
    actualEnd: project.actualEndDate ? toDate(project.actualEndDate) : undefined,
    budget: project.budget ?? 0,
    description: `${project.capacityKW} kW ${project.projectType.toLowerCase()} solar project for ${project.clientName}.`,
    delayDays: project.delayDays ?? 0,
    milestones: related.milestones ?? [],
    tasks: related.tasks ?? [],
    approvals: related.approvals ?? [],
    documents: related.documents ?? [],
    resources: related.resources ?? [],
  };
  return { ...detail, delayDays: detail.delayDays || ProjectService.calculateDelayDays(detail) };
}

function mapProjectTask(task: BackendTask): Task {
  return {
    id: task._id,
    title: task.taskName,
    status: fromBackendTaskStatus(task.status),
    priority: fromBackendPriority(task.priority),
    dueDate: task.deadline ? toDate(task.deadline) : undefined,
  };
}

function mapProjectMilestone(milestone: BackendMilestone): Milestone {
  return {
    name: milestone.milestoneName,
    targetDate: toDate(milestone.dueDate),
    status: fromBackendMilestoneStatus(milestone.status),
  };
}

function mapProjectApproval(approval: BackendApproval): Approval {
  return {
    id: approval._id,
    title: `${approval.approvalType} Approval`,
    type: fromBackendApprovalType(approval.approvalType),
    status: fromBackendApprovalStatus(approval.status),
    requestedBy: approval.approvedBy?.name ?? 'System',
    actedAt: approval.timestamp ? toDate(approval.timestamp) : undefined,
  };
}

function mapProjectDocument(document: BackendDocument): Document {
  return {
    id: document._id,
    title: document.documentType,
    category: 'OTHER',
    fileName: document.fileName,
    sizeKb: 0,
    uploadedAt: toDate(document.uploadedAt),
  };
}

function mapProjectResource(resource: BackendResource): ResourceAllocation {
  const isHuman = ['Engineer', 'Supervisor', 'Installation Team'].includes(resource.resourceType);
  return {
    id: resource._id,
    name: resource.resourceName,
    role: resource.resourceType === 'Vehicle' ? 'VEHICLE' : resource.resourceType === 'Equipment' || resource.resourceType === 'Tool' ? 'EQUIPMENT' : 'SITE_SUPERVISOR',
    type: isHuman ? 'HUMAN' : resource.resourceType === 'Vehicle' ? 'VEHICLE' : 'EQUIPMENT',
    details: `${resource.availability ?? 'Available'}${resource.utilizationPercent !== undefined ? `, ${resource.utilizationPercent}% utilized` : ''}`,
  };
}

function toBackendProjectPayload(data: Partial<ProjectDetail>) {
  return {
    projectName: data.name,
    clientName: data.clientName,
    projectType: data.projectType ? toTitleCase(data.projectType) : undefined,
    capacityKW: data.capacityKw,
    location: [data.siteAddress, data.siteCity, data.siteState].filter(Boolean).join(', '),
    status: data.status ? toBackendProjectStatus(data.status) : undefined,
    startDate: data.targetStart,
    expectedEndDate: data.targetEnd,
    actualEndDate: data.actualEnd,
    budget: data.budget,
  };
}

function getLocalProjects(filters: GetProjectsFilters): PaginatedProjects {
  const { search = '', status = 'ALL', type = 'ALL', page = 1, limit = 10 } = filters;
  let filtered = localProjects.map((p) => ({ ...p, delayDays: ProjectService.calculateDelayDays(p) }));
  if (search.trim()) {
    const query = search.toLowerCase();
    filtered = filtered.filter((p) => [p.code, p.name, p.clientName, p.siteCity].some((value) => value.toLowerCase().includes(query)));
  }
  if (status !== 'ALL') filtered = filtered.filter((p) => p.status === status);
  if (type !== 'ALL') filtered = filtered.filter((p) => p.projectType === type);
  filtered = sortProjects(filtered, filters);
  const total = filtered.length;
  const startIndex = (page - 1) * limit;
  return {
    data: filtered.slice(startIndex, startIndex + limit),
    total,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
}

function sortProjects(projects: ProjectDetail[], filters: GetProjectsFilters) {
  const sortBy = filters.sortBy ?? 'date';
  const sortOrder = filters.sortOrder ?? 'desc';
  return [...projects].sort((a, b) => {
    let comparison = 0;
    if (sortBy === 'date') comparison = new Date(a.targetStart).getTime() - new Date(b.targetStart).getTime();
    if (sortBy === 'progress') comparison = ProjectService.calculateProgress(a) - ProjectService.calculateProgress(b);
    if (sortBy === 'capacity') comparison = a.capacityKw - b.capacityKw;
    if (sortBy === 'name') comparison = a.name.localeCompare(b.name);
    return sortOrder === 'asc' ? comparison : -comparison;
  });
}

function toDate(value?: string) {
  return value ? new Date(value).toISOString().split('T')[0] : '';
}

function toTitleCase(value: string) {
  return value.charAt(0) + value.slice(1).toLowerCase();
}

function toBackendProjectStatus(status: string) {
  return ({ ACTIVE: 'In Progress', ON_HOLD: 'On Hold', COMPLETED: 'Completed', ARCHIVED: 'Maintenance' } as Record<string, string>)[status] ?? status;
}

function fromBackendProjectStatus(status: string): ProjectDetail['status'] {
  return ({ Planning: 'ACTIVE', 'In Progress': 'ACTIVE', 'On Hold': 'ON_HOLD', Completed: 'COMPLETED', Maintenance: 'ARCHIVED' } as Record<string, ProjectDetail['status']>)[status] ?? 'ACTIVE';
}

function fromBackendTaskStatus(status: string): Task['status'] {
  return ({ Pending: 'NOT_STARTED', 'In Progress': 'IN_PROGRESS', Completed: 'DONE', Blocked: 'BLOCKED' } as Record<string, Task['status']>)[status] ?? 'NOT_STARTED';
}

function fromBackendPriority(priority: string): Task['priority'] {
  return ({ Low: 'LOW', Medium: 'MEDIUM', High: 'HIGH', Critical: 'URGENT' } as Record<string, Task['priority']>)[priority] ?? 'MEDIUM';
}

function fromBackendMilestoneStatus(status: string): Milestone['status'] {
  return ({ Pending: 'PENDING', 'In Progress': 'IN_PROGRESS', Completed: 'COMPLETED', Overdue: 'OVERDUE' } as Record<string, Milestone['status']>)[status] ?? 'PENDING';
}

function fromBackendApprovalStatus(status: string): Approval['status'] {
  return ({ Pending: 'PENDING', Approved: 'APPROVED', Rejected: 'REJECTED' } as Record<string, Approval['status']>)[status] ?? 'PENDING';
}

function fromBackendApprovalType(type: string): Approval['type'] {
  if (type.includes('Design')) return 'DESIGN';
  if (type.includes('Procurement')) return 'PROCUREMENT';
  if (type.includes('QA') || type.includes('Quality')) return 'QA';
  if (type.includes('Handover')) return 'HANDOVER';
  if (type.includes('Budget')) return 'BUDGET';
  return 'STAGE_GATE';
}

import { api } from '../lib/api';
import { mockTasks, TaskDetail, TaskCategory, TaskStatus, TaskPriority } from '../mocks/taskMockData';
import { ProjectService } from './projectService';

const CURRENT_DATE = new Date('2026-05-29T13:48:55Z');
let localTasks: TaskDetail[] = [...mockTasks];

export interface GetTasksFilters {
  search?: string;
  projectId?: string;
  status?: string;
  priority?: string;
  category?: string;
  sortBy?: 'dueDate' | 'progress' | 'priority' | 'name';
  sortOrder?: 'asc' | 'desc';
  page?: number;
  limit?: number;
}

export interface PaginatedTasks {
  data: TaskDetail[];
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
  role: string;
}

interface BackendProjectRef {
  _id: string;
  projectId: string;
  projectName: string;
}

interface BackendTask {
  _id: string;
  projectId: BackendProjectRef | string;
  taskName: string;
  description: string;
  assignedTo?: BackendUser | string;
  priority: string;
  status: string;
  deadline: string;
  completedDate?: string;
  createdAt?: string;
  updatedAt?: string;
}

export class TaskService {
  static isOverdue(task: TaskDetail): boolean {
    if (task.status === 'DONE' || task.status === 'CANCELLED') return false;
    return new Date(task.dueDate) < CURRENT_DATE;
  }

  static isDueSoon(task: TaskDetail): boolean {
    if (task.status === 'DONE' || task.status === 'CANCELLED') return false;
    const daysDiff = (new Date(task.dueDate).getTime() - CURRENT_DATE.getTime()) / (1000 * 60 * 60 * 24);
    return daysDiff >= 0 && daysDiff <= 3;
  }

  static calculateDelayDays(task: TaskDetail): number {
    if (task.status === 'DONE' || task.status === 'CANCELLED') return 0;
    const dueDate = new Date(task.dueDate);
    return dueDate < CURRENT_DATE ? Math.ceil(Math.abs(CURRENT_DATE.getTime() - dueDate.getTime()) / (1000 * 60 * 60 * 24)) : 0;
  }

  static async getTasks(filters: GetTasksFilters = {}): Promise<PaginatedTasks> {
    try {
      const query = new URLSearchParams();
      if (filters.projectId && filters.projectId !== 'ALL') query.set('projectId', filters.projectId);
      if (filters.status && filters.status !== 'ALL') query.set('status', toBackendStatus(filters.status));
      if (filters.priority && filters.priority !== 'ALL') query.set('priority', toBackendPriority(filters.priority));
      if (filters.page) query.set('page', String(filters.page));
      if (filters.limit) query.set('limit', String(filters.limit));

      const response = await api<{ tasks: BackendTask[]; pagination: BackendPagination }>(
        `/tasks${query.toString() ? `?${query}` : ''}`
      );
      let data = response.tasks.map(mapTask);
      data = filterAndSortLocal(data, filters);
      return {
        data,
        total: response.pagination.total,
        page: response.pagination.page,
        limit: response.pagination.limit,
        totalPages: Math.max(1, response.pagination.totalPages),
      };
    } catch {
      return getLocalTasks(filters);
    }
  }

  static async getTaskById(id: string): Promise<TaskDetail | null> {
    try {
      const response = await api<{ task: BackendTask }>(`/tasks/${id}`);
      return mapTask(response.task);
    } catch {
      const found = localTasks.find((t) => t.id === id);
      if (!found) return null;
      const project = await ProjectService.getProjectById(found.projectId);
      return {
        ...found,
        projectName: project?.name ?? found.projectName,
        projectStage: project?.currentStage ?? found.projectStage,
      };
    }
  }

  static async createTask(
    data: Omit<TaskDetail, 'id' | 'projectName' | 'projectStage' | 'progress' | 'dependencies' | 'comments' | 'attachments' | 'createdAt' | 'assignedDate' | 'startedDate' | 'completedDate'>
  ): Promise<TaskDetail> {
    try {
      const response = await api<{ task: BackendTask }>('/tasks', {
        method: 'POST',
        body: JSON.stringify(toBackendPayload(data)),
      });
      return mapTask(response.task);
    } catch {
      const project = await ProjectService.getProjectById(data.projectId);
      const newTask: TaskDetail = {
        ...data,
        id: `t-${localTasks.length + 1001}`,
        projectName: project?.name ?? 'Unknown Solar Installation',
        projectStage: project?.currentStage ?? 'PROJECT_CREATED',
        progress: data.status === 'DONE' ? 100 : 0,
        dependencies: [],
        comments: [],
        attachments: [],
        createdAt: new Date().toISOString().split('T')[0],
      };
      localTasks.push(newTask);
      return newTask;
    }
  }

  static async updateTask(id: string, updates: Partial<TaskDetail>): Promise<TaskDetail | null> {
    try {
      const response = await api<{ task: BackendTask }>(`/tasks/${id}`, {
        method: 'PUT',
        body: JSON.stringify(toBackendPayload(updates)),
      });
      return mapTask(response.task);
    } catch {
      const index = localTasks.findIndex((t) => t.id === id);
      if (index < 0) return null;
      localTasks[index] = { ...localTasks[index], ...updates, id: localTasks[index].id, projectId: localTasks[index].projectId };
      return localTasks[index];
    }
  }

  static async deleteTask(id: string): Promise<boolean> {
    try {
      await api(`/tasks/${id}`, { method: 'DELETE' });
      return true;
    } catch {
      const before = localTasks.length;
      localTasks = localTasks.filter((t) => t.id !== id);
      return localTasks.length < before;
    }
  }
}

function mapTask(task: BackendTask): TaskDetail {
  const project = typeof task.projectId === 'object' ? task.projectId : undefined;
  const assignee = typeof task.assignedTo === 'object' ? task.assignedTo : undefined;
  const status = fromBackendStatus(task.status);
  return {
    id: task._id,
    projectId: project?._id ?? String(task.projectId),
    projectName: project?.projectName ?? 'Unknown Solar Project',
    projectStage: 'PROJECT_CREATED',
    title: task.taskName,
    description: task.description ?? '',
    status,
    priority: fromBackendPriority(task.priority),
    category: inferCategory(task.taskName, task.description),
    assigneeName: assignee?.name ?? 'Unassigned',
    assigneeRole: assignee?.role ?? 'Team',
    startDate: toDate(task.createdAt) || toDate(task.deadline),
    dueDate: toDate(task.deadline),
    completedDate: task.completedDate ? toDate(task.completedDate) : undefined,
    estimatedHours: 8,
    progress: status === 'DONE' ? 100 : status === 'IN_PROGRESS' ? 50 : 0,
    dependencies: [],
    comments: [],
    attachments: [],
    createdAt: toDate(task.createdAt) || toDate(task.deadline),
    assignedDate: toDate(task.createdAt),
    startedDate: status === 'IN_PROGRESS' ? toDate(task.updatedAt) : undefined,
  };
}

function toBackendPayload(data: Partial<TaskDetail>) {
  return {
    projectId: data.projectId,
    taskName: data.title,
    description: data.description,
    priority: data.priority ? toBackendPriority(data.priority) : undefined,
    status: data.status ? toBackendStatus(data.status) : undefined,
    deadline: data.dueDate,
  };
}

function getLocalTasks(filters: GetTasksFilters): PaginatedTasks {
  const { page = 1, limit = 10 } = filters;
  const filtered = filterAndSortLocal([...localTasks], filters);
  const startIndex = (page - 1) * limit;
  return {
    data: filtered.slice(startIndex, startIndex + limit),
    total: filtered.length,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(filtered.length / limit)),
  };
}

function filterAndSortLocal(tasks: TaskDetail[], filters: GetTasksFilters) {
  const { search = '', projectId = 'ALL', status = 'ALL', priority = 'ALL', category = 'ALL', sortBy = 'dueDate', sortOrder = 'asc' } = filters;
  let filtered = tasks;
  if (search.trim()) {
    const q = search.toLowerCase();
    filtered = filtered.filter((t) => [t.title, t.description, t.projectName, t.id].some((value) => value.toLowerCase().includes(q)));
  }
  if (projectId !== 'ALL') filtered = filtered.filter((t) => t.projectId === projectId);
  if (status !== 'ALL') filtered = filtered.filter((t) => t.status === status);
  if (priority !== 'ALL') filtered = filtered.filter((t) => t.priority === priority);
  if (category !== 'ALL') filtered = filtered.filter((t) => t.category === category);
  return filtered.sort((a, b) => {
    let comparison = 0;
    if (sortBy === 'dueDate') comparison = new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime();
    if (sortBy === 'progress') comparison = a.progress - b.progress;
    if (sortBy === 'priority') comparison = ({ URGENT: 4, HIGH: 3, MEDIUM: 2, LOW: 1 }[a.priority] - { URGENT: 4, HIGH: 3, MEDIUM: 2, LOW: 1 }[b.priority]);
    if (sortBy === 'name') comparison = a.title.localeCompare(b.title);
    return sortOrder === 'asc' ? comparison : -comparison;
  });
}

function toDate(value?: string) {
  return value ? new Date(value).toISOString().split('T')[0] : '';
}

function toBackendStatus(status: string) {
  return ({ NOT_STARTED: 'Pending', IN_PROGRESS: 'In Progress', BLOCKED: 'Blocked', IN_REVIEW: 'In Progress', DONE: 'Completed', CANCELLED: 'Pending' } as Record<string, string>)[status] ?? status;
}

function fromBackendStatus(status: string): TaskStatus {
  return ({ Pending: 'NOT_STARTED', 'In Progress': 'IN_PROGRESS', Completed: 'DONE', Blocked: 'BLOCKED' } as Record<string, TaskStatus>)[status] ?? 'NOT_STARTED';
}

function toBackendPriority(priority: string) {
  return ({ LOW: 'Low', MEDIUM: 'Medium', HIGH: 'High', URGENT: 'Critical' } as Record<string, string>)[priority] ?? priority;
}

function fromBackendPriority(priority: string): TaskPriority {
  return ({ Low: 'LOW', Medium: 'MEDIUM', High: 'HIGH', Critical: 'URGENT' } as Record<string, TaskPriority>)[priority] ?? 'MEDIUM';
}

function inferCategory(title = '', description = ''): TaskCategory {
  const text = `${title} ${description}`.toLowerCase();
  if (text.includes('survey')) return 'SURVEY';
  if (text.includes('design') || text.includes('diagram') || text.includes('drawing')) return 'DESIGN';
  if (text.includes('procure') || text.includes('material')) return 'PROCUREMENT';
  if (text.includes('wire') || text.includes('cabling') || text.includes('electrical')) return 'ELECTRICAL';
  if (text.includes('test') || text.includes('commission')) return 'TESTING';
  if (text.includes('approval') || text.includes('permit')) return 'APPROVAL';
  if (text.includes('report') || text.includes('document')) return 'DOCUMENTATION';
  return 'INSTALLATION';
}

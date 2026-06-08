import { api } from '../lib/api';
import { mockMilestones, MilestoneDetail, MilestoneCategory, MilestoneStatus } from '../mocks/milestoneMockData';
import { ProjectService } from './projectService';

const CURRENT_DATE = new Date('2026-05-29T14:08:00Z');
let localMilestones: MilestoneDetail[] = [...mockMilestones];

export interface GetMilestonesFilters {
  search?: string;
  projectId?: string;
  status?: string;
  category?: string;
  page?: number;
  limit?: number;
}

export interface PaginatedMilestones {
  data: MilestoneDetail[];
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

interface BackendProjectRef {
  _id: string;
  projectName: string;
}

interface BackendMilestone {
  _id: string;
  projectId: BackendProjectRef | string;
  milestoneName: string;
  description: string;
  dueDate: string;
  completionPercent: number;
  status: string;
  createdAt?: string;
  updatedAt?: string;
}

export class MilestoneService {
  static isMilestoneOverdue(milestone: MilestoneDetail): boolean {
    if (milestone.status === 'COMPLETED') return false;
    return new Date(milestone.targetDate) < CURRENT_DATE;
  }

  static calculateDelayDays(milestone: MilestoneDetail): number {
    if (milestone.status === 'COMPLETED') return 0;
    const targetDate = new Date(milestone.targetDate);
    return targetDate < CURRENT_DATE ? Math.ceil(Math.abs(CURRENT_DATE.getTime() - targetDate.getTime()) / (1000 * 60 * 60 * 24)) : 0;
  }

  static async deriveProjectHealth(projectId: string): Promise<'ON_TRACK' | 'AT_RISK' | 'DELAYED'> {
    const result = await this.getMilestones({ projectId, limit: 100 });
    const hasOverdue = result.data.some((m) => m.status === 'OVERDUE' || this.isMilestoneOverdue(m));
    const hasDueSoon = result.data.some((m) => {
      const daysDiff = (new Date(m.targetDate).getTime() - CURRENT_DATE.getTime()) / (1000 * 60 * 60 * 24);
      return m.status !== 'COMPLETED' && daysDiff >= 0 && daysDiff <= 5;
    });
    if (hasOverdue) return 'DELAYED';
    if (hasDueSoon) return 'AT_RISK';
    return 'ON_TRACK';
  }

  static async getMilestones(filters: GetMilestonesFilters = {}): Promise<PaginatedMilestones> {
    try {
      const query = new URLSearchParams();
      if (filters.projectId && filters.projectId !== 'ALL') query.set('projectId', filters.projectId);
      if (filters.status && filters.status !== 'ALL') query.set('status', toBackendStatus(filters.status));
      if (filters.page) query.set('page', String(filters.page));
      if (filters.limit) query.set('limit', String(filters.limit));
      const response = await api<{ milestones: BackendMilestone[]; pagination: BackendPagination }>(
        `/milestones${query.toString() ? `?${query}` : ''}`
      );
      const data = filterLocal(response.milestones.map(mapMilestone), filters);
      return {
        data,
        total: response.pagination.total,
        page: response.pagination.page,
        limit: response.pagination.limit,
        totalPages: Math.max(1, response.pagination.totalPages),
      };
    } catch {
      return getLocalMilestones(filters);
    }
  }

  static async getMilestoneById(id: string): Promise<MilestoneDetail | null> {
    try {
      const response = await api<{ milestone: BackendMilestone }>(`/milestones/${id}`);
      return mapMilestone(response.milestone);
    } catch {
      const found = localMilestones.find((m) => m.id === id);
      if (!found) return null;
      const project = await ProjectService.getProjectById(found.projectId);
      return { ...found, projectName: project?.name ?? found.projectName };
    }
  }

  static async createMilestone(data: Omit<MilestoneDetail, 'id' | 'projectName' | 'createdAt'>): Promise<MilestoneDetail> {
    try {
      const response = await api<{ milestone: BackendMilestone }>('/milestones', {
        method: 'POST',
        body: JSON.stringify(toBackendPayload(data)),
      });
      return mapMilestone(response.milestone);
    } catch {
      const project = await ProjectService.getProjectById(data.projectId);
      const newMilestone: MilestoneDetail = {
        ...data,
        id: `m-${localMilestones.length + 101}`,
        projectName: project?.name ?? 'Unknown Solar Installation',
        createdAt: new Date().toISOString().split('T')[0],
      };
      localMilestones.push(newMilestone);
      return newMilestone;
    }
  }

  static async updateMilestone(id: string, updates: Partial<MilestoneDetail>): Promise<MilestoneDetail | null> {
    try {
      const response = await api<{ milestone: BackendMilestone }>(`/milestones/${id}`, {
        method: 'PUT',
        body: JSON.stringify(toBackendPayload(updates)),
      });
      return mapMilestone(response.milestone);
    } catch {
      const index = localMilestones.findIndex((m) => m.id === id);
      if (index < 0) return null;
      localMilestones[index] = { ...localMilestones[index], ...updates, id: localMilestones[index].id, projectId: localMilestones[index].projectId };
      return localMilestones[index];
    }
  }

  static async deleteMilestone(id: string): Promise<boolean> {
    try {
      await api(`/milestones/${id}`, { method: 'DELETE' });
      return true;
    } catch {
      const before = localMilestones.length;
      localMilestones = localMilestones.filter((m) => m.id !== id);
      return localMilestones.length < before;
    }
  }
}

function mapMilestone(milestone: BackendMilestone): MilestoneDetail {
  const project = typeof milestone.projectId === 'object' ? milestone.projectId : undefined;
  const status = fromBackendStatus(milestone.status);
  return {
    id: milestone._id,
    projectId: project?._id ?? String(milestone.projectId),
    projectName: project?.projectName ?? 'Unknown Solar Project',
    stage: inferStage(milestone.milestoneName),
    name: milestone.milestoneName,
    description: milestone.description ?? '',
    status: status === 'PENDING' && new Date(milestone.dueDate) < CURRENT_DATE ? 'OVERDUE' : status,
    targetDate: toDate(milestone.dueDate),
    completedAt: milestone.completionPercent >= 100 ? toDate(milestone.updatedAt) : undefined,
    category: inferCategory(milestone.milestoneName, milestone.description),
    createdAt: toDate(milestone.createdAt) || toDate(milestone.dueDate),
  };
}

function toBackendPayload(data: Partial<MilestoneDetail>) {
  return {
    projectId: data.projectId,
    milestoneName: data.name,
    description: data.description,
    dueDate: data.targetDate,
    completionPercent: data.status === 'COMPLETED' ? 100 : data.status === 'IN_PROGRESS' ? 50 : undefined,
    status: data.status ? toBackendStatus(data.status) : undefined,
  };
}

function getLocalMilestones(filters: GetMilestonesFilters): PaginatedMilestones {
  const { page = 1, limit = 10 } = filters;
  const filtered = filterLocal([...localMilestones], filters);
  const startIndex = (page - 1) * limit;
  return {
    data: filtered.slice(startIndex, startIndex + limit),
    total: filtered.length,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(filtered.length / limit)),
  };
}

function filterLocal(milestones: MilestoneDetail[], filters: GetMilestonesFilters) {
  const { search = '', projectId = 'ALL', status = 'ALL', category = 'ALL' } = filters;
  let filtered = milestones;
  if (search.trim()) {
    const q = search.toLowerCase();
    filtered = filtered.filter((m) => [m.name, m.description, m.projectName, m.id].some((value) => value.toLowerCase().includes(q)));
  }
  if (projectId !== 'ALL') filtered = filtered.filter((m) => m.projectId === projectId);
  if (status !== 'ALL') filtered = filtered.filter((m) => m.status === status);
  if (category !== 'ALL') filtered = filtered.filter((m) => m.category === category);
  return filtered.sort((a, b) => new Date(a.targetDate).getTime() - new Date(b.targetDate).getTime());
}

function toDate(value?: string) {
  return value ? new Date(value).toISOString().split('T')[0] : '';
}

function toBackendStatus(status: string) {
  return ({ PENDING: 'Pending', IN_PROGRESS: 'In Progress', COMPLETED: 'Completed', OVERDUE: 'Pending' } as Record<string, string>)[status] ?? status;
}

function fromBackendStatus(status: string): MilestoneStatus {
  return ({ Pending: 'PENDING', 'In Progress': 'IN_PROGRESS', Completed: 'COMPLETED', Overdue: 'OVERDUE' } as Record<string, MilestoneStatus>)[status] ?? 'PENDING';
}

function inferCategory(name = '', description = ''): MilestoneCategory {
  const text = `${name} ${description}`.toLowerCase();
  if (text.includes('survey')) return 'SURVEY';
  if (text.includes('design') || text.includes('drawing')) return 'DESIGN';
  if (text.includes('procure') || text.includes('material')) return 'PROCUREMENT';
  if (text.includes('wire') || text.includes('electrical')) return 'ELECTRICAL';
  if (text.includes('test') || text.includes('commission')) return 'TESTING';
  if (text.includes('approval') || text.includes('permit')) return 'APPROVAL';
  if (text.includes('handover')) return 'HANDOVER';
  if (text.includes('document') || text.includes('report')) return 'DOCUMENTATION';
  return 'INSTALLATION';
}

function inferStage(name = '') {
  const text = name.toLowerCase();
  if (text.includes('survey')) return 'SITE_SURVEY';
  if (text.includes('design')) return 'DESIGN_APPROVAL';
  if (text.includes('procure')) return 'MATERIAL_PROCUREMENT';
  if (text.includes('delivery')) return 'MATERIAL_DELIVERY';
  if (text.includes('panel')) return 'PANEL_MOUNTING';
  if (text.includes('wire') || text.includes('electrical')) return 'ELECTRICAL_WIRING';
  if (text.includes('commission') || text.includes('test')) return 'TESTING_COMMISSIONING';
  if (text.includes('grid') || text.includes('permit')) return 'GRID_APPROVAL';
  if (text.includes('handover')) return 'PROJECT_HANDOVER';
  return 'PROJECT_CREATED';
}

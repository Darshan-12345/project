import { mockAlerts, AlertDetail, AlertCategory, AlertSeverity } from '../mocks/alertMockData';
import { DocumentService } from './documentService';
import { MilestoneService } from './milestoneService';
import { ProjectService } from './projectService';
import { TaskService } from './taskService';

const alertState = new Map<string, Pick<AlertDetail, 'read' | 'archived'>>();

export interface GetAlertsFilters {
  search?: string;
  category?: AlertCategory | 'ALL';
  severity?: AlertSeverity | 'ALL';
  readStatus?: 'ALL' | 'UNREAD' | 'READ';
  archivedStatus?: 'ALL' | 'ACTIVE' | 'ARCHIVED';
  page?: number;
  limit?: number;
}

export interface GetAlertsResponse {
  data: AlertDetail[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export const AlertService = {
  getAlerts: async (filters: GetAlertsFilters = {}): Promise<GetAlertsResponse> => {
    const alerts = await buildAlerts();
    const filtered = filterAlerts(alerts, filters);
    const page = filters.page ?? 1;
    const limit = filters.limit ?? 10;
    const startIdx = (page - 1) * limit;
    return {
      data: filtered.slice(startIdx, startIdx + limit),
      total: filtered.length,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(filtered.length / limit)),
    };
  },

  markAsRead: async (id: string): Promise<AlertDetail | null> => {
    const current = alertState.get(id) ?? { read: false, archived: false };
    alertState.set(id, { ...current, read: true });
    const alerts = await buildAlerts();
    return alerts.find((alert) => alert.id === id) ?? null;
  },

  archiveAlert: async (id: string): Promise<AlertDetail | null> => {
    const current = alertState.get(id) ?? { read: false, archived: false };
    alertState.set(id, { ...current, archived: true });
    const alerts = await buildAlerts();
    return alerts.find((alert) => alert.id === id) ?? null;
  },

  getUnreadCount: async (): Promise<number> => {
    const alerts = await buildAlerts();
    return alerts.filter((alert) => !alert.read && !alert.archived).length;
  },
};

async function buildAlerts(): Promise<AlertDetail[]> {
  try {
    const [projects, tasks, milestones, documents] = await Promise.all([
      ProjectService.getProjects({ limit: 100 }),
      TaskService.getTasks({ limit: 100 }),
      MilestoneService.getMilestones({ limit: 100 }),
      DocumentService.getDocuments({ limit: 100 }),
    ]);

    const generated: AlertDetail[] = [
      ...projects.data.filter((project) => project.delayDays > 0).map((project) => ({
        id: `project-delay-${project.id}`,
        title: 'Project Schedule Shift Detected',
        message: `${project.name} is delayed by ${project.delayDays} days.`,
        category: 'DELAYED_PROJECTS' as AlertCategory,
        severity: project.delayDays > 5 ? 'CRITICAL' as AlertSeverity : 'WARNING' as AlertSeverity,
        projectId: project.id,
        projectName: project.name,
        relatedId: project.id,
        read: false,
        archived: false,
        createdAt: new Date().toISOString(),
      })),
      ...tasks.data.filter(TaskService.isOverdue).map((task) => ({
        id: `task-overdue-${task.id}`,
        title: 'Task Overdue',
        message: `${task.title} is overdue by ${TaskService.calculateDelayDays(task)} days.`,
        category: 'DELAYED_TASKS' as AlertCategory,
        severity: task.priority === 'URGENT' || task.priority === 'HIGH' ? 'CRITICAL' as AlertSeverity : 'WARNING' as AlertSeverity,
        projectId: task.projectId,
        projectName: task.projectName,
        relatedId: task.id,
        read: false,
        archived: false,
        createdAt: new Date().toISOString(),
      })),
      ...milestones.data.filter(MilestoneService.isMilestoneOverdue).map((milestone) => ({
        id: `milestone-overdue-${milestone.id}`,
        title: 'Milestone Past Due',
        message: `${milestone.name} is overdue by ${MilestoneService.calculateDelayDays(milestone)} days.`,
        category: 'OVERDUE_MILESTONES' as AlertCategory,
        severity: 'CRITICAL' as AlertSeverity,
        projectId: milestone.projectId,
        projectName: milestone.projectName,
        relatedId: milestone.id,
        read: false,
        archived: false,
        createdAt: new Date().toISOString(),
      })),
      ...documents.data.filter((document) => document.approvalStatus === 'REJECTED').map((document) => ({
        id: `document-rejected-${document.id}`,
        title: 'Document Rejected',
        message: `${document.name} needs correction before approval.`,
        category: 'DOCUMENT_REJECTIONS' as AlertCategory,
        severity: 'CRITICAL' as AlertSeverity,
        projectId: document.projectId,
        projectName: document.projectName,
        relatedId: document.id,
        read: false,
        archived: false,
        createdAt: new Date().toISOString(),
      })),
    ];

    return applyState(generated.length ? generated : mockAlerts);
  } catch {
    return applyState(mockAlerts);
  }
}

function applyState(alerts: AlertDetail[]) {
  return alerts.map((alert) => {
    const state = alertState.get(alert.id);
    return state ? { ...alert, ...state } : alert;
  });
}

function filterAlerts(alerts: AlertDetail[], filters: GetAlertsFilters) {
  const {
    search = '',
    category = 'ALL',
    severity = 'ALL',
    readStatus = 'ALL',
    archivedStatus = 'ACTIVE',
  } = filters;

  let filtered = [...alerts];
  if (search.trim()) {
    const q = search.toLowerCase();
    filtered = filtered.filter((a) => [a.title, a.message, a.projectName ?? '', a.id].some((value) => value.toLowerCase().includes(q)));
  }
  if (category !== 'ALL') filtered = filtered.filter((a) => a.category === category);
  if (severity !== 'ALL') filtered = filtered.filter((a) => a.severity === severity);
  if (readStatus === 'UNREAD') filtered = filtered.filter((a) => !a.read);
  if (readStatus === 'READ') filtered = filtered.filter((a) => a.read);
  if (archivedStatus === 'ACTIVE') filtered = filtered.filter((a) => !a.archived);
  if (archivedStatus === 'ARCHIVED') filtered = filtered.filter((a) => a.archived);
  return filtered.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

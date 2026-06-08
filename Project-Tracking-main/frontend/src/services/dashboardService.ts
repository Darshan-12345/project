import { api } from '../lib/api';
import {
  mockMonthlyCompletions,
  mockAlerts,
  Project,
  MonthlyCompletion,
  DashboardAlert,
} from '../mocks/dashboardMockData';
import { ProjectService } from './projectService';

export interface DashboardStats {
  totalProjects: number;
  totalProjectsTrend: { value: string; type: 'up' | 'down' | 'neutral' };
  activeProjects: number;
  activeProjectsTrend: { value: string; type: 'up' | 'down' | 'neutral' };
  completedProjects: number;
  completedProjectsTrend: { value: string; type: 'up' | 'down' | 'neutral' };
  delayedProjects: number;
  delayedProjectsTrend: { value: string; type: 'up' | 'down' | 'neutral' };
}

interface BackendSummary {
  totalProjects: number;
  activeProjects: number;
  completedProjects: number;
  delayedProjects: number;
}

export class DashboardService {
  static async getStats(projectType?: string): Promise<DashboardStats> {
    try {
      const summary = await api<BackendSummary>('/projects/dashboard-summary');
      return {
        totalProjects: summary.totalProjects,
        totalProjectsTrend: { value: 'Live portfolio', type: 'neutral' },
        activeProjects: summary.activeProjects,
        activeProjectsTrend: { value: 'From backend', type: 'neutral' },
        completedProjects: summary.completedProjects,
        completedProjectsTrend: { value: 'Closed projects', type: 'up' },
        delayedProjects: summary.delayedProjects,
        delayedProjectsTrend: {
          value: summary.delayedProjects > 0 ? `${summary.delayedProjects} need attention` : '0 issues',
          type: summary.delayedProjects > 0 ? 'down' : 'neutral',
        },
      };
    } catch {
      const projects = await this.getRecentProjects(projectType, 100);
      const total = projects.length;
      const active = projects.filter((p) => p.status === 'ACTIVE').length;
      const completed = projects.filter((p) => p.status === 'COMPLETED').length;
      const delayed = projects.filter((p) => p.delayDays > 0).length;
      return {
        totalProjects: total,
        totalProjectsTrend: { value: 'Local fallback', type: 'neutral' },
        activeProjects: active,
        activeProjectsTrend: { value: 'Local fallback', type: 'neutral' },
        completedProjects: completed,
        completedProjectsTrend: { value: 'Local fallback', type: 'neutral' },
        delayedProjects: delayed,
        delayedProjectsTrend: { value: delayed ? `${delayed} need attention` : '0 issues', type: delayed ? 'down' : 'neutral' },
      };
    }
  }

  static async getRecentProjects(projectType?: string, limit = 6): Promise<Project[]> {
    const result = await ProjectService.getProjects({
      type: projectType,
      page: 1,
      limit,
      sortBy: 'date',
      sortOrder: 'desc',
    });
    return result.data.map((project) => ({
      id: project.id,
      code: project.code,
      name: project.name,
      projectType: project.projectType,
      status: project.status,
      currentStage: project.currentStage,
      targetStart: project.targetStart,
      targetEnd: project.targetEnd,
      clientName: project.clientName,
      capacityKw: project.capacityKw,
      delayDays: project.delayDays,
    }));
  }

  static async getMonthlyCompletions(): Promise<MonthlyCompletion[]> {
    return mockMonthlyCompletions;
  }

  static async getAlerts(projectType?: string): Promise<DashboardAlert[]> {
    const projects = await this.getRecentProjects(projectType, 100);
    const delayedProjects = projects
      .filter((project) => project.delayDays > 0)
      .slice(0, 6)
      .map((project) => ({
        id: `project-delay-${project.id}`,
        title: 'Project Schedule Shift Detected',
        message: `${project.name} is delayed by ${project.delayDays} days.`,
        severity: project.delayDays > 5 ? 'CRITICAL' : 'WARNING',
        projectId: project.id,
        projectName: project.name,
        createdAt: new Date().toISOString(),
      } as DashboardAlert));
    return delayedProjects.length ? delayedProjects : mockAlerts.slice(0, 6);
  }

  static async getStatusDistribution(projectType?: string) {
    const projects = await this.getRecentProjects(projectType, 100);
    const planning = projects.filter((p) => p.status === 'ACTIVE' && p.currentStage === 'PROJECT_CREATED').length;
    const inProgress = projects.filter((p) => p.status === 'ACTIVE' && p.currentStage !== 'PROJECT_CREATED').length;
    const delayed = projects.filter((p) => p.delayDays > 0).length;
    const completed = projects.filter((p) => p.status === 'COMPLETED').length;
    return [
      { name: 'Planning', value: planning, color: '#f59e0b' },
      { name: 'In Progress', value: inProgress, color: '#6366f1' },
      { name: 'Delayed', value: delayed, color: '#ef4444' },
      { name: 'Completed', value: completed, color: '#16a34a' },
    ];
  }
}

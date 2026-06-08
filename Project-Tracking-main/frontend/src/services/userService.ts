import { api } from '../lib/api';
import { mockUsers, UserDetail, UserRole } from '../mocks/userMockData';

let localUsers: UserDetail[] = [...mockUsers];

export interface GetUsersFilters {
  search?: string;
  role?: string;
  status?: string;
  page?: number;
  limit?: number;
}

export interface PaginatedUsers {
  data: UserDetail[];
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
  department?: string;
  status: string;
  createdAt?: string;
}

export class UserService {
  static async getUsers(filters: GetUsersFilters = {}): Promise<PaginatedUsers> {
    try {
      const query = new URLSearchParams();
      if (filters.search) query.set('search', filters.search);
      if (filters.role && filters.role !== 'ALL') query.set('role', toBackendRole(filters.role));
      if (filters.status && filters.status !== 'ALL') query.set('status', toBackendStatus(filters.status));
      if (filters.page) query.set('page', String(filters.page));
      if (filters.limit) query.set('limit', String(filters.limit));
      const response = await api<{ users: BackendUser[]; pagination: BackendPagination }>(
        `/users${query.toString() ? `?${query}` : ''}`
      );
      return {
        data: response.users.map(mapUser),
        total: response.pagination.total,
        page: response.pagination.page,
        limit: response.pagination.limit,
        totalPages: Math.max(1, response.pagination.totalPages),
      };
    } catch {
      return getLocalUsers(filters);
    }
  }

  static async getUserById(id: string): Promise<UserDetail | null> {
    try {
      const response = await api<{ user: BackendUser }>(`/users/${id}`);
      return mapUser(response.user);
    } catch {
      const found = localUsers.find((u) => u.id === id);
      return found ? { ...found } : null;
    }
  }

  static async createUser(data: Omit<UserDetail, 'id' | 'lastActivity' | 'performance'>): Promise<UserDetail> {
    try {
      const response = await api<{ user: BackendUser }>('/users', {
        method: 'POST',
        body: JSON.stringify({
          name: data.name,
          email: data.email,
          role: toBackendRole(data.role),
          status: toBackendStatus(data.status),
          password: 'ChangeMe123',
        }),
      });
      return mapUser(response.user);
    } catch {
      const newUser: UserDetail = {
        ...data,
        id: `u-${localUsers.length + 101}`,
        lastActivity: new Date().toISOString().replace('T', ' ').substring(0, 19),
        performance: { assignedTasks: 0, completedTasks: 0, overdueTasks: 0, completionRate: 0 },
      };
      localUsers.push(newUser);
      return newUser;
    }
  }

  static async updateUser(id: string, updates: Partial<UserDetail>): Promise<UserDetail | null> {
    try {
      const response = await api<{ user: BackendUser }>(`/users/${id}`, {
        method: 'PUT',
        body: JSON.stringify({
          name: updates.name,
          email: updates.email,
          role: updates.role ? toBackendRole(updates.role) : undefined,
          status: updates.status ? toBackendStatus(updates.status) : undefined,
        }),
      });
      return mapUser(response.user);
    } catch {
      const index = localUsers.findIndex((u) => u.id === id);
      if (index < 0) return null;
      localUsers[index] = { ...localUsers[index], ...updates, id: localUsers[index].id };
      return localUsers[index];
    }
  }

  static async deleteUser(id: string): Promise<boolean> {
    try {
      await api(`/users/${id}`, { method: 'DELETE' });
      return true;
    } catch {
      const before = localUsers.length;
      localUsers = localUsers.filter((u) => u.id !== id);
      return localUsers.length < before;
    }
  }
}

function mapUser(user: BackendUser): UserDetail {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    role: fromBackendRole(user.role),
    status: user.status === 'Suspended' || user.status === 'Inactive' ? 'SUSPENDED' : 'ACTIVE',
    assignedProjects: [],
    lastActivity: user.createdAt ? user.createdAt.replace('T', ' ').substring(0, 19) : new Date().toISOString().replace('T', ' ').substring(0, 19),
    performance: { assignedTasks: 0, completedTasks: 0, overdueTasks: 0, completionRate: 0 },
  };
}

function getLocalUsers(filters: GetUsersFilters): PaginatedUsers {
  const { search = '', role = 'ALL', status = 'ALL', page = 1, limit = 10 } = filters;
  let filtered = [...localUsers];
  if (search.trim()) {
    const q = search.toLowerCase();
    filtered = filtered.filter((u) => [u.name, u.email, u.id].some((value) => value.toLowerCase().includes(q)));
  }
  if (role !== 'ALL') filtered = filtered.filter((u) => u.role === role);
  if (status !== 'ALL') filtered = filtered.filter((u) => u.status === status);
  const startIndex = (page - 1) * limit;
  return {
    data: filtered.slice(startIndex, startIndex + limit),
    total: filtered.length,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(filtered.length / limit)),
  };
}

function toBackendRole(role: string) {
  return ({
    ADMIN: 'Super Admin',
    PROJECT_MANAGER: 'Project Manager',
    SITE_SUPERVISOR: 'Site Engineer',
    ENGINEER: 'Site Engineer',
    TEAM_MEMBER: 'Technician',
  } as Record<string, string>)[role] ?? role;
}

function fromBackendRole(role: string): UserRole {
  return ({
    'Super Admin': 'ADMIN',
    'Project Manager': 'PROJECT_MANAGER',
    'Site Engineer': 'ENGINEER',
    Technician: 'TEAM_MEMBER',
    'Inventory Manager': 'TEAM_MEMBER',
    Client: 'TEAM_MEMBER',
  } as Record<string, UserRole>)[role] ?? 'TEAM_MEMBER';
}

function toBackendStatus(status: string) {
  return ({ ACTIVE: 'Active', SUSPENDED: 'Suspended' } as Record<string, string>)[status] ?? status;
}

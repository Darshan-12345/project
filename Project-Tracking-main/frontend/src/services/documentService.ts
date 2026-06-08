import { api } from '../lib/api';
import { mockDocuments, DocumentDetail, DocCategory, DocApprovalStatus } from '../mocks/documentMockData';
import { ProjectService } from './projectService';

let localDocuments: DocumentDetail[] = [...mockDocuments];

export interface GetDocumentsFilters {
  search?: string;
  category?: string;
  status?: string;
  projectId?: string;
  page?: number;
  limit?: number;
}

export interface PaginatedDocuments {
  data: DocumentDetail[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

interface BackendUser {
  name: string;
  email: string;
}

interface BackendDocument {
  _id: string;
  projectId?: string;
  documentType: string;
  uploadedBy?: BackendUser | string;
  fileName: string;
  filePath: string;
  uploadedAt: string;
}

export class DocumentService {
  static async getApprovalStats() {
    const result = await this.getDocuments({ limit: 500 });
    const pending = result.data.filter((d) => d.approvalStatus === 'PENDING').length;
    const approved = result.data.filter((d) => d.approvalStatus === 'APPROVED').length;
    const rejected = result.data.filter((d) => d.approvalStatus === 'REJECTED').length;
    const approvedWithTime = result.data.filter((d) => d.approvalStatus === 'APPROVED' && d.approvalTimeMinutes);
    const totalMinutes = approvedWithTime.reduce((sum, d) => sum + (d.approvalTimeMinutes ?? 0), 0);
    return {
      pending,
      approved,
      rejected,
      averageTimeMinutes: approvedWithTime.length > 0 ? Math.round(totalMinutes / approvedWithTime.length) : 0,
    };
  }

  static async getDocuments(filters: GetDocumentsFilters = {}): Promise<PaginatedDocuments> {
    try {
      let docs: DocumentDetail[] = [];
      if (filters.projectId && filters.projectId !== 'ALL') {
        docs = await getProjectDocuments(filters.projectId);
      } else {
        const projects = await ProjectService.getProjects({ limit: 100 });
        const batches = await Promise.all(projects.data.map((project) => getProjectDocuments(project.id, project.name)));
        docs = batches.flat();
      }
      const filtered = filterDocuments(docs.length ? docs : localDocuments, filters);
      return paginate(filtered, filters);
    } catch {
      return paginate(filterDocuments(localDocuments, filters), filters);
    }
  }

  static async getDocumentById(id: string): Promise<DocumentDetail | null> {
    const result = await this.getDocuments({ limit: 500 });
    return result.data.find((document) => document.id === id) ?? null;
  }

  static async createDocument(
    data: Omit<DocumentDetail, 'id' | 'projectName' | 'uploadedAt' | 'version' | 'versionHistory' | 'filePath'>
  ): Promise<DocumentDetail> {
    const project = await ProjectService.getProjectById(data.projectId);
    const newDoc: DocumentDetail = {
      ...data,
      id: `d-${localDocuments.length + 101}`,
      projectName: project?.name ?? 'Unknown Solar Project',
      version: 'v1.0.0',
      filePath: `/uploads/${data.name}`,
      uploadedAt: new Date().toISOString().split('T')[0],
      versionHistory: [{
        version: 'v1.0.0',
        updatedBy: data.uploadedBy,
        updatedAt: new Date().toISOString().split('T')[0],
        comments: 'Initial upload metadata created in the document register.',
      }],
    };
    localDocuments.push(newDoc);
    return newDoc;
  }

  static async updateDocument(id: string, updates: Partial<DocumentDetail>): Promise<DocumentDetail | null> {
    const index = localDocuments.findIndex((d) => d.id === id);
    if (index < 0) {
      const existing = await this.getDocumentById(id);
      if (!existing) return null;
      localDocuments.push({ ...existing, ...updates, id: existing.id, projectId: existing.projectId });
      return localDocuments[localDocuments.length - 1];
    }
    localDocuments[index] = { ...localDocuments[index], ...updates, id: localDocuments[index].id, projectId: localDocuments[index].projectId };
    return localDocuments[index];
  }

  static async addVersion(id: string, newVersion: { version: string; updatedBy: string; comments: string }) {
    const current = await this.updateDocument(id, {});
    if (!current) return null;
    const updated: DocumentDetail = {
      ...current,
      version: newVersion.version,
      versionHistory: [{
        ...newVersion,
        updatedAt: new Date().toISOString().split('T')[0],
      }, ...current.versionHistory],
    };
    return this.updateDocument(id, updated);
  }

  static async deleteDocument(id: string): Promise<boolean> {
    try {
      await api(`/documents/${id}`, { method: 'DELETE' });
    } catch {
      // Metadata-only local documents are deleted from the local register below.
    }
    const before = localDocuments.length;
    localDocuments = localDocuments.filter((d) => d.id !== id);
    return localDocuments.length < before || true;
  }
}

async function getProjectDocuments(projectId: string, projectName?: string) {
  const response = await api<{ documents: BackendDocument[] }>(`/documents/${projectId}`);
  return response.documents.map((document) => mapDocument(document, projectId, projectName));
}

function mapDocument(document: BackendDocument, projectId: string, projectName?: string): DocumentDetail {
  const uploadedBy = typeof document.uploadedBy === 'object' ? document.uploadedBy.name : 'System';
  return {
    id: document._id,
    name: document.fileName,
    category: fromBackendDocumentType(document.documentType),
    projectId,
    projectName: projectName ?? 'Solar Project',
    stage: inferStage(document.documentType),
    approvalStatus: 'APPROVED',
    size: 'Uploaded file',
    version: 'v1.0.0',
    versionHistory: [{
      version: 'v1.0.0',
      updatedBy: uploadedBy,
      updatedAt: toDate(document.uploadedAt),
      comments: 'Uploaded through backend document storage.',
    }],
    filePath: document.filePath,
    uploadedBy,
    uploadedAt: toDate(document.uploadedAt),
  };
}

function filterDocuments(documents: DocumentDetail[], filters: GetDocumentsFilters) {
  const { search = '', category = 'ALL', status = 'ALL', projectId = 'ALL' } = filters;
  let filtered = documents;
  if (search.trim()) {
    const q = search.toLowerCase();
    filtered = filtered.filter((d) => [d.name, d.projectName, d.uploadedBy, d.id].some((value) => value.toLowerCase().includes(q)));
  }
  if (category !== 'ALL') filtered = filtered.filter((d) => d.category === category);
  if (status !== 'ALL') filtered = filtered.filter((d) => d.approvalStatus === status as DocApprovalStatus);
  if (projectId !== 'ALL') filtered = filtered.filter((d) => d.projectId === projectId);
  return filtered.sort((a, b) => new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime());
}

function paginate(data: DocumentDetail[], filters: GetDocumentsFilters): PaginatedDocuments {
  const page = filters.page ?? 1;
  const limit = filters.limit ?? 10;
  const startIndex = (page - 1) * limit;
  return {
    data: data.slice(startIndex, startIndex + limit),
    total: data.length,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(data.length / limit)),
  };
}

function fromBackendDocumentType(type: string): DocCategory {
  return ({
    'Site Survey Report': 'SURVEY_REPORTS',
    'Design Drawing': 'DESIGN_DRAWINGS',
    'Customer Agreement': 'CUSTOMER_AGREEMENTS',
    'Government Approval': 'GOVERNMENT_APPROVALS',
    'Installation Report': 'INSTALLATION_REPORTS',
    'Completion Certificate': 'COMPLETION_CERTIFICATES',
  } as Record<string, DocCategory>)[type] ?? 'INSTALLATION_REPORTS';
}

function inferStage(type: string) {
  if (type.includes('Survey')) return 'SITE_SURVEY';
  if (type.includes('Design')) return 'DESIGN_APPROVAL';
  if (type.includes('Government')) return 'GRID_APPROVAL';
  if (type.includes('Completion')) return 'COMPLETED';
  return 'PROJECT_CREATED';
}

function toDate(value?: string) {
  return value ? new Date(value).toISOString().split('T')[0] : '';
}

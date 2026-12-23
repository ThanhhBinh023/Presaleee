import { apiFetchBlob, apiRequest, apiRequestWithMeta } from './apiClient';
import type { ListMeta } from '../types/auth';
import type { AdminPlatformAnalytics, DashboardActivity, DashboardLead, DashboardOverview } from '../types/dashboard';

const PREFIX = '/api/v1/dashboard';

export const dashboardService = {
  getOverview: (leadLimit?: number) => {
    const query = leadLimit !== undefined ? `?leadLimit=${encodeURIComponent(String(leadLimit))}` : '';
    return apiRequest<DashboardOverview>(`${PREFIX}/overview${query}`);
  },

  getAdminAnalytics: (period?: string) => {
    const query = period ? `?period=${encodeURIComponent(period)}` : '';
    return apiRequest<AdminPlatformAnalytics>(`${PREFIX}/admin-analytics${query}`);
  },

  listLeads: async (limit?: number): Promise<{ leads: DashboardLead[]; meta: ListMeta | null }> => {
    const query = limit !== undefined ? `?limit=${encodeURIComponent(String(limit))}` : '';
    const result = await apiRequestWithMeta<DashboardLead[]>(`${PREFIX}/leads${query}`);
    return { leads: result.data ?? [], meta: result.meta };
  },

  listActivity: async (limit?: number): Promise<{ activity: DashboardActivity[]; meta: ListMeta | null }> => {
    const query = limit !== undefined ? `?limit=${encodeURIComponent(String(limit))}` : '';
    const result = await apiRequestWithMeta<DashboardActivity[]>(`${PREFIX}/activity${query}`);
    return { activity: result.data ?? [], meta: result.meta };
  },

  exportExcel: async (period?: string): Promise<Blob> => {
    const query = period ? `?period=${encodeURIComponent(period)}` : '';
    return apiFetchBlob(`${PREFIX}/admin/export-excel${query}`);
  },

  exportPdf: async (period?: string): Promise<Blob> => {
    const query = period ? `?period=${encodeURIComponent(period)}` : '';
    return apiFetchBlob(`${PREFIX}/admin/export-pdf${query}`);
  },

  revokePortalSession: (sessionId: string) => {
    return apiRequest<void>(`/api/v1/portal/sessions/${encodeURIComponent(sessionId)}`, {
      method: 'DELETE'
    });
  }
};

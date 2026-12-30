import { apiRequest, apiRequestWithMeta } from './apiClient';
import type { ListMeta, UserRole } from '../types/auth';
import type {
  AnalyzeLeadResult,
  LeadExtractedMetadata,
  LeadListItem,
  LeadMeeting,
  LeadQualification,
  LeadRecord,
  LeadSource,
  LeadStatus,
  MeetingAttendee
} from '../types/lead';

const LEADS_PREFIX = '/api/v1/leads';
const AI_TIMEOUT_MS = 120_000;

/** Both `/qualify` and `/qualifications` run the same use case and answer with this envelope. */
export interface QualifyResult {
  qualification: LeadQualification;
  lead: LeadItem;
}

export interface ExtractedMetadata {
  projectName?: string | null;
  clientIndustry?: string | null;
  businessGoal?: string | null;
  timelineWeeks?: number | null;
  budgetUsd?: number | null;
  targetPlatforms?: string[];
  coreFunctionalModules?: string[];
  integrationsRequired?: string[];
  complianceAndSecurity?: string[];
  techStack?: string[] | string;
  complianceStandards?: string[] | string;
  priorityLevel?: string | null;
  missing_information?: string[];
  target_sla?: string;
  peak_workload?: string;
  qualification?: LeadQualification;
  assignedRoles?: string[];
  assigned_roles?: string[];
}

export interface ProjectMember {
  id?: string;
  userId: string;
  email: string;
  fullName: string;
  avatarUrl?: string | null;
  projectRole: UserRole;
  systemRole?: string;
  createdAt?: string;
}

export interface LeadItem {
  id: string;
  organizationId?: string;
  clientId?: string | null;
  createdBy?: string | null;
  assignedTo?: string | null;
  title: string;
  source: string;
  status: string;
  rawRfpContent?: string;
  extractedMetadata?: ExtractedMetadata;
  bantScore?: number | null;
  bantDetails?: Record<string, unknown> | null;
  myRoleInProject?: UserRole;
  projectMembers?: ProjectMember[];
  createdAt?: string;
  updatedAt?: string;
}

export async function fetchLeads(): Promise<LeadItem[]> {
  try {
    const list = await apiRequest<LeadItem[]>(LEADS_PREFIX);
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export async function analyzeAndSaveLead(
  rawRfpContent: string, 
  source = 'INBOUND_EMAIL', 
  persist = true
): Promise<AnalyzeLeadResult> {
  return await apiRequest<AnalyzeLeadResult>(`${LEADS_PREFIX}/intake/analyze`, {
    method: 'POST',
    body: { rawRfpContent, source, persist },
    timeoutMs: AI_TIMEOUT_MS
  });
}

/** Scores from the stored RFP only — the body used to carry `inquiryText`, which no handler reads anymore. */
export async function qualifyLead(leadId: string): Promise<QualifyResult> {
  return await apiRequest<QualifyResult>(`${LEADS_PREFIX}/${encodeURIComponent(leadId)}/qualify`, {
    method: 'POST',
    timeoutMs: AI_TIMEOUT_MS
  });
}

export async function getLeadById(leadId: string): Promise<LeadItem | null> {
  try {
    return await apiRequest<LeadItem>(`${LEADS_PREFIX}/${encodeURIComponent(leadId)}`);
  } catch {
    return null;
  }
}

/** Status is excluded on purpose: PATCH /leads/:id rejects it, transitions go through PATCH /leads/:id/status. */
export type LeadFieldUpdate = Partial<
  Pick<LeadItem, 'title' | 'source' | 'rawRfpContent' | 'extractedMetadata' | 'clientId' | 'assignedTo'>
>;

export async function updateLead(leadId: string, updates: LeadFieldUpdate): Promise<LeadItem> {
  return await apiRequest<LeadItem>(`${LEADS_PREFIX}/${encodeURIComponent(leadId)}`, {
    method: 'PATCH',
    body: updates
  });
}

export async function updateLeadStatus(leadId: string, status: string): Promise<LeadItem> {
  return await apiRequest<LeadItem>(`${LEADS_PREFIX}/${encodeURIComponent(leadId)}/status`, {
    method: 'PATCH',
    body: { status }
  });
}

export async function deleteLead(leadId: string): Promise<void> {
  await apiRequest<void>(`${LEADS_PREFIX}/${encodeURIComponent(leadId)}`, {
    method: 'DELETE'
  });
}

export async function fetchProjectMembers(leadId: string): Promise<ProjectMember[]> {
  return apiRequest<ProjectMember[]>(`${LEADS_PREFIX}/${encodeURIComponent(leadId)}/members`);
}

export async function addProjectMember(leadId: string, email: string, projectRole: UserRole): Promise<ProjectMember> {
  return apiRequest<ProjectMember>(`${LEADS_PREFIX}/${encodeURIComponent(leadId)}/members`, {
    method: 'POST',
    body: { email, projectRole }
  });
}

export async function updateProjectMemberRole(leadId: string, userId: string, projectRole: UserRole): Promise<ProjectMember> {
  return apiRequest<ProjectMember>(`${LEADS_PREFIX}/${encodeURIComponent(leadId)}/members/${encodeURIComponent(userId)}`, {
    method: 'PATCH',
    body: { projectRole }
  });
}

export async function removeProjectMember(leadId: string, userId: string): Promise<void> {
  return apiRequest<void>(`${LEADS_PREFIX}/${encodeURIComponent(leadId)}/members/${encodeURIComponent(userId)}`, {
    method: 'DELETE'
  });
}

export interface LeadListQuery {
  page?: number;
  limit?: number;
  status?: LeadStatus;
  source?: LeadSource;
  search?: string;
  assignedTo?: string;
  clientId?: string;
}

export interface CreateLeadInput {
  title: string;
  source?: LeadSource;
  rawRfpContent: string;
  extractedMetadata?: LeadExtractedMetadata;
  clientId?: string | null;
  assignedTo?: string | null;
}

export type UpdateLeadInput = Partial<CreateLeadInput>;

function toQueryString(query: LeadListQuery): string {
  const params = new URLSearchParams();
  if (query.page !== undefined) params.set('page', String(query.page));
  if (query.limit !== undefined) params.set('limit', String(query.limit));
  if (query.status) params.set('status', query.status);
  if (query.source) params.set('source', query.source);
  if (query.search) params.set('search', query.search);
  if (query.assignedTo) params.set('assignedTo', query.assignedTo);
  if (query.clientId) params.set('clientId', query.clientId);
  const serialized = params.toString();
  return serialized ? `?${serialized}` : '';
}

export interface ParseIntakeFileResult {
  fileName: string;
  text: string;
  sheetCount: number;
  sheetNames: string[];
  originalLength: number;
  truncated: boolean;
}

export const leadService = {
  parseIntakeFile: (fileName: string, contentBase64: string) =>
    apiRequest<ParseIntakeFileResult>(`${LEADS_PREFIX}/intake/parse-file`, {
      method: 'POST',
      body: { fileName, contentBase64 },
      timeoutMs: 30_000
    }),

  analyzeIntake: (rawRfpContent: string, source?: LeadSource) =>
    apiRequest<AnalyzeLeadResult>(`${LEADS_PREFIX}/intake/analyze`, {
      method: 'POST',
      body: { rawRfpContent, source, persist: false },
      timeoutMs: AI_TIMEOUT_MS
    }),

  listLeads: async (query: LeadListQuery = {}): Promise<{ leads: LeadListItem[]; meta: ListMeta | null }> => {
    const result = await apiRequestWithMeta<LeadListItem[]>(`${LEADS_PREFIX}${toQueryString(query)}`);
    return { leads: result.data ?? [], meta: result.meta };
  },

  getLead: (id: string) => apiRequest<LeadRecord>(`${LEADS_PREFIX}/${encodeURIComponent(id)}`),

  createLead: (input: CreateLeadInput) => apiRequest<LeadRecord>(LEADS_PREFIX, { method: 'POST', body: input }),

  updateLead: (id: string, patch: UpdateLeadInput) =>
    apiRequest<LeadRecord>(`${LEADS_PREFIX}/${encodeURIComponent(id)}`, { method: 'PATCH', body: patch }),

  updateStatus: (id: string, status: LeadStatus) =>
    apiRequest<LeadRecord>(`${LEADS_PREFIX}/${encodeURIComponent(id)}/status`, { method: 'PATCH', body: { status } }),

  deleteLead: (id: string) =>
    apiRequest<void>(`${LEADS_PREFIX}/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  qualify: async (id: string): Promise<LeadQualification> => {
    const result = await apiRequest<QualifyResult>(`${LEADS_PREFIX}/${encodeURIComponent(id)}/qualifications`, {
      method: 'POST',
      timeoutMs: AI_TIMEOUT_MS
    });
    return result.qualification;
  },

  getLatestQualification: (id: string) =>
    apiRequest<LeadQualification>(`${LEADS_PREFIX}/${encodeURIComponent(id)}/qualifications/latest`),

  listMeetings: (leadId: string) =>
    apiRequest<LeadMeeting[]>(`${LEADS_PREFIX}/${encodeURIComponent(leadId)}/meetings`),

  createMeeting: (leadId: string, input: { title: string; meetingDate?: string; attendees?: MeetingAttendee[] }) =>
    apiRequest<LeadMeeting>(`${LEADS_PREFIX}/${encodeURIComponent(leadId)}/meetings`, { method: 'POST', body: input }),

  createProposal: (leadId: string, title?: string) =>
    apiRequest<{ id: string; title: string; status: string; totalCost: number | null; currency: string }>(
      `${LEADS_PREFIX}/${encodeURIComponent(leadId)}/proposals`,
      { method: 'POST', body: title ? { title } : {} }
    )
};

import request from '@/utils/request';

const base = '/api/v1/ticket-routing';

export interface RoutingDepartment {
  code: string;
  name: string;
  enabled: boolean;
  topics: string;
  region: string;
  guidance: string;
  systemDeptId?: string;
  systemDeptActive?: boolean;
  externalDepartmentCode?: string;
}

export interface SystemRoutingDepartment {
  id: string;
  parentId: string;
  name: string;
}

export interface RoutingPolicy {
  templateId: string;
  enabled: boolean;
  topicField: string;
  regionField: string;
  categoryField?: string;
  categoryValues?: string[];
  autoDispatchEnabled?: boolean;
  /** 问题描述/来电原因 → call_reason */
  reasonField?: string;
  /** 户号 → account_no */
  accountField?: string;
  /** 联系电话 → caller_number */
  phoneField?: string;
}

export type RoutingState = 'RECOMMENDED' | 'PENDING' | 'MANUAL_REQUIRED' | 'NOT_ELIGIBLE' | 'NO_MATCH' | 'SEARCH_FAILED' | 'INDEX_NOT_READY' | 'NO_CONTENT';

export interface RoutingResult {
  state?: RoutingState;
  recommendedCode?: string;
  candidates: { code: string; name: string; score: number; reason: string; sampleSimilarity?: number; sampleSourceKey?: string }[];
  reason: string;
  confirmedCode?: string;
  confirmedName?: string;
  canConfirm: boolean;
  canRefresh: boolean;
  canTestSample?: boolean;
  searchInputs?: { templateId: string; category: string; topic: string; region: string; regionValue?: string };
  autoDispatchState?: 'SENDING' | 'SENT' | 'VERIFY_REQUIRED' | 'REJECTED';
  departments: { code: string; name: string }[];
  samplePreviews?: Record<string, { content: string; currentVersionOnly: boolean }>;
}

export interface TicketSampleIndexStatus {
  enabled: boolean;
  eligible: number;
  indexed: number;
  lastError?: string;
  requiresApproval: boolean;
  classification?: { categoryField: string; topicField: string };
}

export interface RoutingTrialRequest {
  templateId: string;
  category: string;
  topic: string;
  region: string;
  text: string;
  dataReviewed: boolean;
}

export interface RoutingTrialRecommendation {
  code?: string;
  candidates: RoutingResult['candidates'];
  reason: string;
}

export interface RoutingTrialResult {
  rules: RoutingTrialRecommendation;
  combined: RoutingTrialRecommendation;
  searchStatus: string;
  samples: { sampleId: string; sourceKey: string; region: string; departmentId?: string; similarity: number }[];
}

export const listRoutingDepartments = () => request<RoutingDepartment[]>({ url: base + '/departments', method: 'get' });
export const listRoutingSystemDepartments = () => request<SystemRoutingDepartment[]>({ url: base + '/system-departments', method: 'get' });
export const saveRoutingDepartment = (data: RoutingDepartment) => request({ url: base + '/departments', method: 'put', data });
export const listRoutingPolicies = () => request<RoutingPolicy[]>({ url: base + '/policies', method: 'get' });
export const saveRoutingPolicy = (data: RoutingPolicy) => request({ url: base + '/policies/' + data.templateId, method: 'put', data });
export const getTicketSampleIndex = (templateId: string) =>
  request<TicketSampleIndexStatus>({ url: base + '/sample-index/' + templateId, method: 'get' });
export const configureTicketSampleIndex = (templateId: string, enabled: boolean, dataReviewed: boolean) =>
  request({ url: base + '/sample-index/' + templateId, method: 'put', data: { enabled, dataReviewed } });
export const configureDraftSampleClassification = (
  templateId: string,
  data: { enabled: boolean; categoryField: string; topicField: string; dataReviewed: boolean }
) => request({ url: base + '/sample-index/' + templateId + '/classification', method: 'put', data });
export const trialTicketRouting = (data: RoutingTrialRequest) => request<RoutingTrialResult>({ url: base + '/trial', method: 'post', data });

export interface RoutingPreviewRequest {
  templateId: string | number;
  category?: string;
  topic?: string;
  region?: string;
  text?: string;
}

export interface RoutingPreviewResult {
  recommendedCode?: string;
  systemDeptId?: string;
  deptName?: string;
  reason?: string;
  candidates?: RoutingResult['candidates'];
}

export const previewTicketRouting = (data: RoutingPreviewRequest) =>
  request<RoutingPreviewResult>({ url: base + '/preview', method: 'post', data, headers: { repeatSubmit: false }, skipErrorNotify: true } as any);
export const getRoutingResult = (id: string | number) => request<RoutingResult | null>({ url: base + '/tickets/' + id, method: 'get' });
export const refreshRoutingResult = (id: string | number) => request<RoutingResult>({ url: base + '/tickets/' + id + '/refresh', method: 'post' });
export const confirmRoutingDepartment = (id: string | number, departmentCode: string) =>
  request({ url: base + '/tickets/' + id + '/confirmation', method: 'put', data: { departmentCode } });
export const testRoutingSample = (id: string | number, departmentCode: string) =>
  request<string>({ url: base + '/tickets/' + id + '/sample-test', method: 'post', data: { departmentCode } });

import request from '@/utils/request';
import type { DynamicFieldFilter } from '@/api/callcenter/form-template/types';

export interface CreateTicketForm {
  customerId?: string | number;
  callerNumber?: string;
  sourceCallId?: string;
  templateId?: string | number;
  urgencyLevelId?: string | number;
  /** formal | simple | feedback */
  ticketKind?: string;
  /** NONE | MANUAL | AI；咨询/简易开启回访传 AI */
  visitMode?: 'NONE' | 'MANUAL' | 'AI' | string;
  bizCategory?: string;
  bizTopic?: string;
  district?: string;
  accountNo?: string;
  assignDeptCode?: string;
  assignDeptName?: string;
  outageHit?: boolean;
  callSource?: string;
  sourceRefNo?: string;
  callReason?: string;
  formData: Record<string, unknown>;
}

export interface TicketUrgencyLevelVO {
  id: string | number;
  levelCode: string;
  levelName: string;
  priorityWeight: number;
  tagColor: string;
  isDefault: boolean;
  enabled: boolean;
  sortOrder: number;
  remark?: string;
  version?: number;
  createTime?: string;
}

export type TicketUrgencyLevelForm = Omit<TicketUrgencyLevelVO, 'id' | 'createTime'>;

export interface UpdateTicketDeadlineForm {
  enabled: boolean;
  dueAt?: string;
  remindBeforeMinutes?: number;
}

export type TicketStatus = 'OPEN' | 'PROCESSING' | 'RESOLVED' | 'CLOSED';
export type TicketDeadlineStatus = 'NORMAL' | 'DUE_SOON' | 'OVERDUE' | 'COMPLETED' | 'COMPLETED_OVERDUE' | 'CANCELLED';

export interface TicketVO {
  id: string | number;
  ticketNo: string;
  ticketStatus: TicketStatus;
  urgencyLevelId?: string | number;
  urgencyCode?: string;
  urgencyName?: string;
  urgencyWeight?: number;
  urgencyColor?: string;
  customerId?: string | number;
  callerNumber?: string;
  sourceCallId?: string;
  templateId?: string | number;
  ticketKind?: string;
  bizCategory?: string;
  bizTopic?: string;
  district?: string;
  accountNo?: string;
  assignDeptCode?: string;
  assignDeptName?: string;
  externalTicketNo?: string;
  /** 二级办理环节：待签收→…→办结 / 终止 */
  dispatchStatus?: string;
  suggestedDeptName?: string;
  bizCategoryLabel?: string;
  bizTopicLabel?: string;
  outageHit?: boolean;
  callSource?: string;
  sourceRefNo?: string;
  callReason?: string;
  auditStatus?: string;
  returnStatus?: string;
  returnChannel?: string;
  returnRefNo?: string;
  returnContent?: string;
  mediaChecked?: number;
  mediaCheckNote?: string;
  visitMode?: string;
  aiSatisfaction?: string;
  aiCustomerOpinion?: string;
  workflowCode?: string;
  processStatus?: string;
  flowInstanceId?: string | number;
  currentNodeCode?: string;
  currentNodeName?: string;
  submittedAt?: string;
  resolvedAt?: string;
  closedAt?: string;
  resolutionLimitMinutes?: number;
  dueAt?: string;
  remindAt?: string;
  deadlineStatus?: TicketDeadlineStatus;
  remainingSeconds?: number;
  createTime: string;
  formData?: Record<string, unknown>;
}

export type TicketKind = 'formal' | 'simple' | 'feedback' | 'ALL';

export interface TicketQuery extends PageQuery {
  ticketNo?: string;
  callerNumber?: string;
  ticketStatus?: TicketStatus;
  deadlineStatus?: TicketDeadlineStatus;
  urgencyCode?: string;
  templateId?: string | number;
  /** formal=正式交办, simple=简易, feedback=信息反馈, ALL/空=全部 */
  ticketKind?: TicketKind | string;
  dynamicFilters?: DynamicFieldFilter[];
}

export const listTickets = (params: TicketQuery) => request({ url: '/api/v1/tickets', method: 'get', params });

export const searchTickets = (data: TicketQuery) => request({ url: '/api/v1/tickets/search', method: 'post', data });

export const exportTickets = (data: TicketQuery) =>
  request<Blob>({ url: '/api/v1/tickets/export', method: 'post', data, responseType: 'blob' });

export const getTicket = (id: string | number) => request<TicketVO>({ url: `/api/v1/tickets/${id}`, method: 'get' });

export const createTicket = (data: CreateTicketForm) => request({ url: '/api/v1/tickets', method: 'post', data });

export const submitTicket = (id: string | number) => request({ url: `/api/v1/tickets/${id}/submit`, method: 'post' });

/** 办结表单（对齐二级办结字段，本地落库并写过程记录） */
export interface TicketCloseForm {
  workHours?: number;
  satisfaction?: string;
  responsibility?: string;
  userOpinion?: string;
  arrivalOnTime?: string;
  overtime?: string;
  qualified?: string;
  resent?: string;
  terminated?: string;
  misjudged?: string;
  remark?: string;
}

export const resolveTicketDirectly = (id: string | number, data?: TicketCloseForm) =>
  request({ url: `/api/v1/tickets/${id}/resolve`, method: 'post', data: data || {} });

/** 咨询/简易工单开启回访后：登记号码并入智能体自动回访 */
export const armSimpleTicketCallback = (id: string | number) =>
  request({ url: `/api/v1/tickets/${id}/callbacks/arm-simple`, method: 'post' });

export const closeTicket = (id: string | number) => request({ url: `/api/v1/tickets/${id}/close`, method: 'post' });

export const updateTicketDeadline = (id: string | number, data: UpdateTicketDeadlineForm) =>
  request({ url: `/api/v1/tickets/${id}/deadline`, method: 'put', data });

export const updateTicketUrgency = (id: string | number, urgencyLevelId: string | number) =>
  request({ url: `/api/v1/tickets/${id}/urgency`, method: 'put', data: { urgencyLevelId } });

export type TicketProcessAction =
  | 'URGE'
  | 'RESEND'
  | 'TERMINATE'
  | 'FOLLOW'
  | 'AUDIT'
  | 'RETURN'
  | 'MEDIA_CHECK'
  | 'VISIT'
  | 'SATISFACTION'
  | 'EDIT';

export interface TicketProcessActionForm {
  action: TicketProcessAction;
  content?: string;
  auditLevel?: 'SECTION' | 'DIRECTOR';
  returnChannel?: string;
  returnRefNo?: string;
  returnContent?: string;
  mediaChecked?: boolean;
  mediaCheckNote?: string;
  visitMode?: 'NONE' | 'MANUAL' | 'AI';
  satisfaction?: string;
  customerOpinion?: string;
  bizCategory?: string;
  bizTopic?: string;
  callReason?: string;
  /** 再次来电号码 */
  callerNumber?: string;
  /** 片区（跟进新诉求） */
  district?: string;
  /** 重发改派：建议处置单位编码 */
  suggestedDeptCode?: string;
  /** 重发改派：建议处置单位名称 */
  suggestedDeptName?: string;
}

export interface TicketProcessEventVO {
  id: string | number;
  ticketId: string | number;
  ticketNo?: string;
  eventType: string;
  title?: string;
  content?: string;
  extraJson?: string;
  operatorId?: string | number;
  operatorName?: string;
  createTime?: string;
}

export const listTicketEvents = (id: string | number) =>
  request<TicketProcessEventVO[]>({ url: `/api/v1/tickets/${id}/events`, method: 'get' });

export const applyTicketProcess = (id: string | number, data: TicketProcessActionForm) =>
  request<TicketVO>({ url: `/api/v1/tickets/${id}/process`, method: 'post', data });

export const extractTicketOpinion = (id: string | number, sourceText?: string) =>
  request<TicketVO>({ url: `/api/v1/tickets/${id}/extract-opinion`, method: 'post', data: { sourceText } });

export const listTicketUrgencyLevels = (includeDisabled = false) =>
  request<TicketUrgencyLevelVO[]>({ url: '/api/v1/ticket-urgency-levels', method: 'get', params: { includeDisabled } });

export const createTicketUrgencyLevel = (data: TicketUrgencyLevelForm) =>
  request<string | number>({ url: '/api/v1/ticket-urgency-levels', method: 'post', data });

export const updateTicketUrgencyLevel = (id: string | number, data: TicketUrgencyLevelForm) =>
  request({ url: `/api/v1/ticket-urgency-levels/${id}`, method: 'put', data });

export const deleteTicketUrgencyLevel = (id: string | number) =>
  request({ url: `/api/v1/ticket-urgency-levels/${id}`, method: 'delete' });

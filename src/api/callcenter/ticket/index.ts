import request from '@/utils/request';
import type { DynamicFieldFilter } from '@/api/callcenter/form-template/types';

export interface CreateTicketForm {
  customerId?: string | number;
  callerNumber?: string;
  sourceCallId?: string;
  templateId?: string | number;
  urgencyLevelId?: string | number;
  /** formal | simple（信息反馈走 simple；历史可为 feedback） */
  ticketKind?: string;
  /** NONE | MANUAL | AI；咨询/简易开启回访传 AI */
  visitMode?: 'NONE' | 'MANUAL' | 'AI' | string;
  bizCategory?: string;
  bizTopic?: string;
  district?: string;
  accountNo?: string;
  assignDeptCode?: string;
  assignDeptName?: string;
  /** SECONDARY | INTERNAL；空则后端按管网管理部自动判定 */
  handlePath?: string;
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
  /** 工单标题（可来自 AI 草稿标题） */
  title?: string;
  ticketStatus: TicketStatus;
  urgencyLevelId?: string | number;
  urgencyCode?: string;
  urgencyName?: string;
  urgencyWeight?: number;
  urgencyColor?: string;
  customerId?: string | number;
  callerNumber?: string;
  sourceCallId?: string;
  /** AI_AUTO / AI_GUIDED / AI_REVIEW / AI_WORKFLOW 等 */
  sourceType?: string;
  sourceDraftId?: string | number;
  aiAgentId?: string | number;
  templateId?: string | number;
  ticketKind?: string;
  bizCategory?: string;
  bizTopic?: string;
  district?: string;
  accountNo?: string;
  assignDeptCode?: string;
  assignDeptName?: string;
  createBy?: string | number;
  createDept?: string | number;
  /** SECONDARY | INTERNAL */
  handlePath?: string;
  externalTicketNo?: string;
  /** 二级办理环节 / 内部节点名称 */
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
  /** NONE|PENDING|IN_PROGRESS|DONE|FAILED */
  visitStatus?: string;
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
  /** 认领人用户ID */
  claimUserId?: string | number;
  /** 认领人姓名 */
  claimUserName?: string;
  /** 认领时间 */
  claimAt?: string;
  /** 当前用户是否为认领人 */
  claimedByMe?: boolean;
  /** 内部派工操作人用户ID */
  internalHandlerId?: string | number;
  /** 内部派工操作人姓名 */
  internalHandlerName?: string;
  /** 内部处理情况 */
  handleResult?: string;
  /** 内部处理附件 OSS ID（逗号分隔） */
  handleAttachments?: string;
  processAt?: string;
  processPerson?: string;
  processPhone?: string;
  completeAt?: string;
  completePerson?: string;
  completePhone?: string;
  completeNote?: string;
  completeAttachments?: string;
  /** 内部进场时间 */
  arrivalAt?: string;
  /** 内部进场情况 */
  arrivalNote?: string;
  /** 内部进场附件 OSS ID（逗号分隔） */
  arrivalAttachments?: string;
  arrivePerson?: string;
  arrivePhone?: string;
  signPerson?: string;
  signPhone?: string;
  signTime?: string;
  assignTime?: string;
  responsiblePhone?: string;
  expectedArrivalAt?: string;
  expectedArrivalSystemAt?: string;
  actualArrivalSystemAt?: string;
  eventCause?: string;
  handleMeasure?: string;
  reportTime?: string;
  reporterName?: string;
  reportPhone?: string;
  reportSummary?: string;
  /** 内部：无需进场 */
  skipArrival?: boolean;
  arrivalOnTime?: string;
  overtimeFlag?: string;
  qualifiedFlag?: string;
  resentFlag?: string;
  terminatedFlag?: string;
  urgedFlag?: string;
  misjudgedFlag?: string;
  workHours?: number;
  closeSatisfaction?: string;
  closeResponsibility?: string;
  closeUserOpinion?: string;
  closeRemark?: string;
  closerName?: string;
  closerPhone?: string;
  dispatchPerson?: string;
  dispatchPhone?: string;
  dispatchAt?: string;
  internalFollowUps?: Array<{
    content?: string;
    operatedAt?: string;
    operatorName?: string;
    deptName?: string;
    attachments?: string;
  }>;
  formData?: Record<string, unknown>;
  /** 模板 fieldCode → 系统投影列（转派策略） */
  fieldMapping?: {
    categoryField?: string;
    topicField?: string;
    regionField?: string;
    reasonField?: string;
    accountField?: string;
    phoneField?: string;
  };
}

export type TicketKind = 'formal' | 'simple' | 'feedback' | 'ALL';

export interface TicketQuery extends PageQuery {
  ticketNo?: string;
  callerNumber?: string;
  /** 来源业务通话号：一通通话可对应多张工单 */
  sourceCallId?: string;
  ticketStatus?: TicketStatus;
  deadlineStatus?: TicketDeadlineStatus;
  urgencyCode?: string;
  templateId?: string | number;
  /** formal=正式交办, simple=简易(含历史 feedback), ALL/空=全部 */
  ticketKind?: TicketKind | string;
  visitMode?: string;
  visitStatus?: string;
  /** true=回访列表：仅看需回访/已回访 */
  visitOnly?: boolean;
  /** 创建时间起（含）yyyy-MM-dd HH:mm:ss */
  createTimeBegin?: string;
  /** 创建时间止（含）yyyy-MM-dd HH:mm:ss */
  createTimeEnd?: string;
  /** 业务类别（报表下钻） */
  bizCategory?: string;
  /** 业务主题（报表下钻） */
  bizTopic?: string;
  /** 片区 / 城区（报表下钻与列表筛选） */
  district?: string;
  /** 标题、诉求、来电号码或表单内容关键字 */
  keyword?: string;
  /** TERMINATED=已终止，RESENT=已重发 */
  handleState?: string;
  /** 转办部门名称（报表下钻） */
  assignDeptName?: string;
  /** SECONDARY | INTERNAL */
  handlePath?: string;
  /** 来电来源：USER | GOV_12345 | MEDIA | DEPT | 自定义文案；GOV=政府类汇总 */
  callSource?: string;
  /** true=仅智能体生成工单 */
  aiSource?: boolean | string;
  /**
   * 二级当前节点：未推送|待签收|…|上报|办结|终止；
   * READY_CLOSE_VISIT=上报及以后（可办结/回访）
   */
  dispatchStatus?: string;
  dynamicFilters?: DynamicFieldFilter[];
}

export const listTickets = (params: TicketQuery) => request({ url: '/api/v1/tickets', method: 'get', params });

export const searchTickets = (data: TicketQuery) =>
  request({ url: '/api/v1/tickets/search', method: 'post', data, headers: { repeatSubmit: false } });

export const exportTickets = (data: TicketQuery) =>
  request<Blob>({
    url: '/api/v1/tickets/export',
    method: 'post',
    data,
    responseType: 'blob',
    headers: { repeatSubmit: false }
  });

export const getTicket = (id: string | number) => request<TicketVO>({ url: `/api/v1/tickets/${id}`, method: 'get' });

/** 进处理页自动认领：无人则占用；已被他人认领则返回占用信息 */
export const claimTicket = (id: string | number) =>
  request<TicketVO>({ url: `/api/v1/tickets/${id}/claim`, method: 'post', skipErrorNotify: true } as any);

/** 工单详情 PDF 导出（预留能力） */
export const exportTicketPdf = (id: string | number) =>
  request({
    url: `/api/v1/tickets/${id}/export-pdf`,
    method: 'get',
    responseType: 'blob',
    headers: { repeatSubmit: false }
  });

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

/** 工单处理页：智能体回访自动取号入队 */
export const armTicketAiCallback = (id: string | number) =>
  request({ url: `/api/v1/tickets/${id}/callbacks/arm`, method: 'post' });

export const closeTicket = (id: string | number) => request({ url: `/api/v1/tickets/${id}/close`, method: 'post' });

export const updateTicketDeadline = (id: string | number, data: UpdateTicketDeadlineForm) =>
  request({ url: `/api/v1/tickets/${id}/deadline`, method: 'put', data });

export const updateTicketUrgency = (id: string | number, urgencyLevelId: string | number) =>
  request({ url: `/api/v1/tickets/${id}/urgency`, method: 'put', data: { urgencyLevelId } });

export type TicketProcessAction =
  | 'URGE'
  | 'RESEND'
  | 'TERMINATE'
  | 'REDISPATCH'
  | 'FOLLOW'
  | 'VISIT'
  | 'SATISFACTION'
  | 'EDIT';

export interface TicketProcessActionForm {
  action: TicketProcessAction;
  content?: string;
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
  /** 重发改派：建议处置单位名称；内部催办时表示催进部门 */
  suggestedDeptName?: string;
  /** 催办/跟进附件 OSS ID，逗号分隔 */
  attachments?: string;
  accountNo?: string;
  contactName?: string;
  contactPhone?: string;
  address?: string;
  communityName?: string;
  callSource?: string;
  urgencyLevelId?: string | number;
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

export type TicketInternalNodeAction =
  | 'SIGN'
  | 'ACCEPT'
  | 'DISPATCH'
  | 'ARRIVE'
  | 'PROCESS'
  | 'COMPLETE'
  | 'REPORT'
  | 'CLOSE'
  | 'FOLLOW';

export interface TicketInternalNodeForm {
  action: TicketInternalNodeAction;
  content?: string;
  /** DISPATCH: 指定操作人/责任人 */
  handlerUserId?: string | number;
  handlerUserName?: string;
  responsiblePhone?: string;
  expectedArrivalAt?: string;
  /** ARRIVE: 实际进场时间 */
  arrivalAt?: string;
  arrivalNote?: string;
  arrivalAttachments?: string;
  /** 无需进场 */
  skipArrival?: boolean;
  /** REPORT: 事件原因 / 处理措施 / 处理结果 */
  eventCause?: string;
  handleMeasure?: string;
  handleResult?: string;
  handleAttachments?: string;
  completeNote?: string;
  completeAttachments?: string;
  reportSummary?: string;
  /** FOLLOW: 跟进附件 */
  followAttachments?: string;
  /** CLOSE 判定项 */
  workHours?: number;
  satisfaction?: string;
  responsibility?: string;
  userOpinion?: string;
  arrivalOnTime?: string;
  overtime?: string;
  qualified?: string;
  resent?: string;
  terminated?: string;
  urged?: string;
  misjudged?: string;
  remark?: string;
}

/** 内部工单固定节点推进 */
export const advanceTicketInternalNode = (id: string | number, data: TicketInternalNodeForm) =>
  request<TicketVO>({ url: `/api/v1/tickets/${id}/internal-node`, method: 'post', data });

export const listTicketUrgencyLevels = (includeDisabled = false) =>
  request<TicketUrgencyLevelVO[]>({ url: '/api/v1/ticket-urgency-levels', method: 'get', params: { includeDisabled } });

export const createTicketUrgencyLevel = (data: TicketUrgencyLevelForm) =>
  request<string | number>({ url: '/api/v1/ticket-urgency-levels', method: 'post', data });

export const updateTicketUrgencyLevel = (id: string | number, data: TicketUrgencyLevelForm) =>
  request({ url: `/api/v1/ticket-urgency-levels/${id}`, method: 'put', data });

export const deleteTicketUrgencyLevel = (id: string | number) =>
  request({ url: `/api/v1/ticket-urgency-levels/${id}`, method: 'delete' });

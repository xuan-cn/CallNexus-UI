/** 供水对接类型 */

export type WaterIntegrationMode = 'MOCK' | 'REAL';

export type WaterApiKey =
  | 'accountByPhone'
  | 'billing'
  | 'outage'
  | 'outageMap'
  | 'accountProfile'
  | 'departments'
  | 'departmentSuggest'
  | 'ticketPush'
  | 'ticketUrge'
  | 'ticketResend'
  | 'ticketTerminate'
  | 'ticketFollow'
  | 'ticketCallback'
  | 'ticketStatus';

export interface WaterEndpointConfig {
  key: WaterApiKey;
  name: string;
  enabled: boolean;
  path: string;
  /** 数据方向说明 */
  direction: string;
}

export type WaterCallSource = 'USER' | 'GOV_12345' | 'MEDIA' | 'DEPT';

export interface WaterForceHumanRule {
  enabled?: boolean;
  /** CALLER | CALLED | ANY */
  matchField?: string;
  pattern: string;
  callSource: WaterCallSource | string;
  label?: string;
  hint?: string;
}

export interface WaterCallHandoffContext {
  businessCallId?: string;
  callerNumber?: string;
  calledNumber?: string;
  callSource?: WaterCallSource | string;
  callSourceLabel?: string;
  forceHuman?: boolean;
  forceHumanHint?: string;
  transferReason?: string;
  summary?: string;
  sourceRefNo?: string;
  suggestedBizCategory?: string;
  suggestedBizTopic?: string;
  suggestedDeptCode?: string;
  suggestedDeptName?: string;
  suggestedUrgency?: string;
  accountNo?: string;
  fromAiTransfer?: boolean;
  hasAiConversation?: boolean;
  conversationTurns?: number;
  draftId?: string | number;
  draftTitle?: string;
}

export interface WaterIntegrationConfig {
  mode: WaterIntegrationMode;
  baseUrl: string;
  timeoutMs: number;
  authType: 'NONE' | 'BEARER' | 'API_KEY';
  /** 正式鉴权密钥（页面脱敏展示） */
  authSecret: string;
  /** 客户回调我方时的验签密钥 */
  callbackSecret: string;
  endpoints: WaterEndpointConfig[];
  forceHumanRules?: WaterForceHumanRule[];
  updatedAt?: string;
}

export interface WaterAccountByPhoneResult {
  phone: string;
  accountNo?: string;
}

export interface WaterBillingResult {
  accountNo: string;
  accountName?: string;
  address?: string;
  businessOffice?: string;
  accountStatus?: string;
  balance?: string;
  currentAmountDue?: string;
  billingPeriod?: string;
  paymentDueDate?: string;
  arrearsPeriods?: number;
  arrearsTotal?: string;
  recentPayments?: Array<{ period: string; amount: string; paidAt?: string; status: string }>;
  responseCode: '成功' | '户号不存在' | '暂无账单数据' | '系统繁忙';
}

export interface WaterOutageResult {
  accountNo: string;
  hasOutage: boolean;
  outageType?: string;
  reason?: string;
  startTime?: string;
  expectedRestoreTime?: string;
  impactScope?: string;
  emergencyWaterPoints?: string;
  sourceUnit?: string;
  visibility?: 'INTERNAL' | 'EXTERNAL' | string;
  announceBody?: string;
  warmTips?: string[];
  published?: boolean;
}

export interface WaterAccountProfile {
  accountNo: string;
  accountName: string;
  address: string;
  region: string;
  reservedPhone: string;
}

/** 底部查阅：用户信息检索（对齐二级系统电话/户名/户号/地址查询） */
export interface WaterAccountSearchQuery {
  phone?: string;
  accountName?: string;
  accountNo?: string;
  address?: string;
}

export interface WaterAccountSearchRow {
  accountNo: string;
  accountName?: string;
  balance?: string;
  arrearsTotal?: string;
  reservedPhone?: string;
  address?: string;
  region?: string;
  accountStatus?: string;
}

export interface WaterDepartmentNode {
  deptCode: string;
  deptName: string;
  parentDeptCode?: string;
}

/** 平台传业务参数 → 客户回推荐转办部门 */
export interface WaterDepartmentSuggestRequest {
  bizCategory?: string;
  bizTopic?: string;
  address?: string;
  district?: string;
  accountNo?: string;
  urgency?: string;
  issueDescription?: string;
  summary?: string;
}

export interface WaterDepartmentSuggestResult {
  deptCode: string;
  deptName: string;
  reason?: string;
  /** 可选：备选部门 */
  alternatives?: Array<{ deptCode: string; deptName: string }>;
}

export interface WaterTicketPushRequest {
  ticketNo: string;
  callerNumber: string;
  accountNo?: string;
  address?: string;
  contactName?: string;
  /** 一级业务类别 */
  bizCategory?: string;
  /** 二级业务主题 */
  bizTopic?: string;
  issueDescription: string;
  urgency: string;
  suggestedDeptCode?: string;
  suggestedDeptName?: string;
  recordingUrl?: string;
  pushedAt: string;
}

export interface WaterTicketPushResult {
  accepted: boolean;
  externalTicketNo: string;
  message?: string;
}

export type WaterDispatchStatus =
  | '待签收'
  | '已签收'
  | '派工'
  | '进场'
  | '处理中'
  | '上报'
  | '办结'
  | '终止';

/** 正式交办二级办理主路径（不含终止） */
export const WATER_DISPATCH_STEPS: Exclude<WaterDispatchStatus, '终止'>[] = [
  '待签收',
  '已签收',
  '派工',
  '进场',
  '处理中',
  '上报',
  '办结'
];

export interface WaterTicketDispatchStatus {
  externalTicketNo: string;
  ticketNo: string;
  status: WaterDispatchStatus;
  signDept?: string;
  signPerson?: string;
  signTime?: string;
  assignTime?: string;
  responsiblePerson?: string;
  responsiblePhone?: string;
  expectedArrivalTime?: string;
  expectedArrivalNote?: string;
  actualArrivalTime?: string;
  actualArrivalSystemTime?: string;
  eventCause?: string;
  handleMeasure?: string;
  handleResult?: string;
  /** 办理附件：逗号/分号分隔 URL，或 JSON 字符串数组 / {url} 数组 */
  attachments?: string;
  reportTime?: string;
  reporter?: string;
  arrivalOnTime?: '及时' | '未及时';
  overtime?: '未超时' | '超时';
  qualified?: '合格' | '不合格';
  resent?: '否' | '是';
  terminated?: '否' | '是';
  urged?: '否' | '是';
  misjudged?: '没有误判' | '有误判';
  closeTime?: string;
  closer?: string;
  workHours?: number;
  satisfaction?: '未评价' | '满意' | '不满意';
  responsibility?: '我方' | '用户方';
  userOpinion?: string;
  remark?: string;
  updatedAt?: string;
}

export interface WaterProbeResult {
  ok: boolean;
  mode: WaterIntegrationMode;
  apiKey: WaterApiKey;
  elapsedMs: number;
  message: string;
  request?: unknown;
  sample?: unknown;
}

export const DEFAULT_WATER_ENDPOINTS: WaterEndpointConfig[] = [
  { key: 'accountByPhone', name: '手机号查户号', enabled: true, path: '/account-by-phone', direction: '平台→客户' },
  { key: 'billing', name: '水费查询', enabled: true, path: '/billing', direction: '平台→客户' },
  { key: 'outage', name: '停水信息', enabled: true, path: '/outage', direction: '平台→客户' },
  { key: 'outageMap', name: '计划停水地图', enabled: true, path: '', direction: '二级天地图入口' },
  { key: 'accountProfile', name: '用户基础信息', enabled: true, path: '/account-profile', direction: '平台→客户' },
  { key: 'departments', name: '转办部门树', enabled: true, path: '/departments', direction: '平台→客户' },
  { key: 'departmentSuggest', name: '转办部门建议', enabled: true, path: '/departments/suggest', direction: '平台→客户' },
  { key: 'ticketPush', name: '二级工单推送', enabled: true, path: '/tickets/push', direction: '平台→客户' },
  { key: 'ticketUrge', name: '工单催办', enabled: true, path: '/tickets/urge', direction: '平台→客户' },
  { key: 'ticketResend', name: '工单重发补充', enabled: true, path: '/tickets/resend', direction: '平台→客户' },
  { key: 'ticketTerminate', name: '工单终止', enabled: true, path: '/tickets/terminate', direction: '平台→客户' },
  { key: 'ticketFollow', name: '工单跟进/新诉求', enabled: true, path: '/tickets/follow', direction: '平台→客户' },
  { key: 'ticketCallback', name: '工单状态回调', enabled: true, path: '/tickets/callback', direction: '客户→平台' },
  { key: 'ticketStatus', name: '工单状态查询（兜底）', enabled: true, path: '/tickets/status', direction: '平台→客户' }
];

export const DEFAULT_FORCE_HUMAN_RULES: WaterForceHumanRule[] = [
  {
    enabled: true,
    matchField: 'ANY',
    pattern: '12345',
    callSource: 'GOV_12345',
    label: '12345转办',
    hint: '12345 来电应直达人工坐席，不走智能问答；请在呼入路由将该号码指到人工队列。'
  },
  {
    enabled: true,
    matchField: 'ANY',
    pattern: 'regex:(媒体|记者|报社|电台|电视台)',
    callSource: 'MEDIA',
    label: '媒体来电',
    hint: '媒体来电应直达人工坐席；请配置对应 DID/主叫识别并路由到人工队列。'
  }
];

export const createDefaultWaterConfig = (): WaterIntegrationConfig => ({
  mode: 'REAL',
  baseUrl: 'https://water-customer.example.com/api',
  timeoutMs: 8000,
  authType: 'BEARER',
  authSecret: '',
  callbackSecret: '',
  endpoints: DEFAULT_WATER_ENDPOINTS.map((item) => ({ ...item })),
  forceHumanRules: DEFAULT_FORCE_HUMAN_RULES.map((item) => ({ ...item })),
  updatedAt: undefined
});

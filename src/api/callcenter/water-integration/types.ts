/** 供水对接类型 */

export type WaterIntegrationMode = 'MOCK' | 'REAL';

export type WaterApiKey =
  | 'accountByPhone'
  | 'billing'
  | 'pay'
  | 'waterBill'
  | 'outage'
  | 'outageMap'
  | 'affectedUsersGis'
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

export type WaterAuthType = 'NONE' | 'BEARER' | 'API_KEY' | 'BASIC' | 'PASSWORD_LOGIN';

/** 多平台连接器：三平台可同时启用，鉴权各自配置 */
export interface WaterPlatformConfig {
  code: string;
  name: string;
  enabled: boolean;
  baseUrl: string;
  timeoutMs?: number;
  authType: WaterAuthType;
  /** Token / API Key；页面脱敏 */
  authSecret?: string;
  username?: string;
  /** 账号密码登录；页面脱敏 */
  password?: string;
  /** 换票地址（PASSWORD_LOGIN 用，后续自动登录） */
  tokenUrl?: string;
  remark?: string;
}

export interface WaterEndpointConfig {
  key: WaterApiKey;
  name: string;
  enabled: boolean;
  path: string;
  /** 数据方向说明 */
  direction: string;
  /** 独占绑定到某个平台；空=未配置平台（走全局兼容字段） */
  platformCode?: string;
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
  /** @deprecated 兼容旧单网关；新配置请用 platforms */
  baseUrl: string;
  timeoutMs: number;
  /** @deprecated 兼容旧单网关鉴权 */
  authType: WaterAuthType;
  /** 正式鉴权密钥（页面脱敏展示） */
  authSecret: string;
  /** 客户回调我方时的验签密钥 */
  callbackSecret: string;
  /** 多平台连接（建议 3 个） */
  platforms?: WaterPlatformConfig[];
  endpoints: WaterEndpointConfig[];
  forceHumanRules?: WaterForceHumanRule[];
  updatedAt?: string;
}

export const DEFAULT_WATER_PLATFORMS: WaterPlatformConfig[] = [
  {
    code: 'P1',
    name: '营收系统',
    enabled: true,
    baseUrl: 'http://192.168.0.6:15687/revenue/api',
    timeoutMs: 8000,
    authType: 'PASSWORD_LOGIN',
    authSecret: '',
    username: 'test',
    password: 'test',
    tokenUrl: '/login',
    remark: 'POST /login 换票；meterInfo/userInfo/pay/bill/waterBill'
  },
  {
    code: 'PIPE',
    name: '管网二级',
    enabled: true,
    baseUrl: '',
    timeoutMs: 15000,
    authType: 'BEARER',
    authSecret: '',
    username: '',
    password: '',
    tokenUrl: '',
    remark:
      '{"adapter":"customize","processId":"","creatorId":"","creatorName":"智能客服"}'
  },
  {
    code: 'P2',
    name: '平台二',
    enabled: true,
    baseUrl: '',
    timeoutMs: 8000,
    authType: 'API_KEY',
    authSecret: '',
    username: '',
    password: '',
    tokenUrl: '',
    remark: ''
  },
  {
    code: 'P3',
    name: '平台三',
    enabled: true,
    baseUrl: '',
    timeoutMs: 8000,
    authType: 'BEARER',
    authSecret: '',
    username: '',
    password: '',
    tokenUrl: '',
    remark: ''
  },
  {
    code: 'GIS',
    name: '威派格GIS',
    enabled: true,
    baseUrl: 'http://198.40.1.2:8877',
    timeoutMs: 15000,
    authType: 'PASSWORD_LOGIN',
    /** OAuth Basic appKey（Base64 of webgis:city1234） */
    authSecret: 'd2ViZ2lzOmNpdHkxMjM0',
    username: 'xnzhkf',
    /** 对接密码仅后端/配置落库使用；前端默认留空，避免写进源码仓库明文时可在供水对接页填写 */
    password: '',
    tokenUrl: '/main/auth/oauth/token',
    remark: '{"publicKeyPath":"/main/auth/token/issuePublicKey","hashRoute":"/queryAffectedUsers"}'
  }
];

export interface WaterAccountByPhoneResult {
  phone: string;
  accountNo?: string;
  accountNos?: string[];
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
  restored?: boolean;
  restoredAt?: string;
  restoreAnnounceBody?: string;
  upcoming?: boolean;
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
  /** 区域 → 二级 QY/EventAreaTxt */
  district?: string;
  contactName?: string;
  /** 来源 → 二级 LY */
  callSource?: string;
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

export interface WaterDispatchFollowUp {
  content?: string;
  operatedAt?: string;
  operatorName?: string;
  deptName?: string;
  attachments?: string;
}

export interface WaterTicketDispatchStatus {
  externalTicketNo: string;
  ticketNo: string;
  status: WaterDispatchStatus;
  /** 未签收部门 */
  pendingSignDept?: string;
  signDept?: string;
  signPerson?: string;
  signTime?: string;
  /** 派工部门 */
  assignDept?: string;
  assignTime?: string;
  responsiblePerson?: string;
  responsiblePhone?: string;
  expectedArrivalTime?: string;
  expectedArrivalNote?: string;
  /** 预计进场系统时间 */
  expectedArrivalSystemTime?: string;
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
  /** 二级跟进列表（对齐客户 PDF） */
  followUps?: WaterDispatchFollowUp[];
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
  { key: 'accountByPhone', name: '手机号查户号', enabled: true, path: '/meterInfo', direction: '营收获取用户水表信息', platformCode: 'P1' },
  { key: 'accountProfile', name: '用户基础信息', enabled: true, path: '/userInfo', direction: '平台→客户', platformCode: 'P1' },
  { key: 'billing', name: '余额查询', enabled: true, path: '/bill', direction: '平台→客户', platformCode: 'P1' },
  { key: 'pay', name: '缴费记录', enabled: true, path: '/pay', direction: '平台→客户', platformCode: 'P1' },
  { key: 'waterBill', name: '用水信息', enabled: true, path: '/waterBill', direction: '平台→客户', platformCode: 'P1' },
  { key: 'outage', name: '停水信息', enabled: true, path: '/outage', direction: '平台→客户', platformCode: '' },
  { key: 'outageMap', name: '计划停水地图', enabled: true, path: '', direction: '二级天地图入口（兜底）', platformCode: '' },
  {
    key: 'affectedUsersGis',
    name: '受影响用户GIS',
    enabled: true,
    path: '/webgis/iframe.html',
    direction: '威派格圈选回填户号',
    platformCode: 'GIS'
  },
  { key: 'departments', name: '转办部门树', enabled: true, path: '/departments', direction: '平台→客户', platformCode: '' },
  { key: 'departmentSuggest', name: '转办部门建议', enabled: true, path: '/departments/suggest', direction: '平台→客户', platformCode: '' },
  {
    key: 'ticketPush',
    name: '二级工单创建',
    enabled: true,
    path: '/bpm/customize-api/{processId}/create-order/',
    direction: '平台→客户',
    platformCode: 'PIPE'
  },
  { key: 'ticketUrge', name: '工单催办', enabled: false, path: '/tickets/urge', direction: '平台→客户', platformCode: '' },
  { key: 'ticketResend', name: '工单重发补充', enabled: false, path: '/tickets/resend', direction: '平台→客户', platformCode: '' },
  { key: 'ticketTerminate', name: '工单终止', enabled: true, path: '/bpm/customize-api/{ticketNo}/end', direction: '平台→客户', platformCode: 'PIPE' },
  { key: 'ticketFollow', name: '工单跟进/新诉求', enabled: false, path: '/tickets/follow', direction: '平台→客户', platformCode: '' },
  {
    key: 'ticketCallback',
    name: '工单状态回调(SynOrderState)',
    enabled: true,
    path: '/callback/home/SynOrderState',
    direction: '客户→平台',
    platformCode: ''
  },
  { key: 'ticketStatus', name: '工单详情/历史', enabled: true, path: '/bpm/customize-api/instance/history/{ticketNo}', direction: '平台→客户', platformCode: 'PIPE' }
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
  platforms: DEFAULT_WATER_PLATFORMS.map((item) => ({ ...item })),
  endpoints: DEFAULT_WATER_ENDPOINTS.map((item) => ({ ...item })),
  forceHumanRules: DEFAULT_FORCE_HUMAN_RULES.map((item) => ({ ...item })),
  updatedAt: undefined
});

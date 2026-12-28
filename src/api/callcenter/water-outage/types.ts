export type WaterOutageTemplate = 'PLANNED' | 'TEMPORARY' | 'ARREARS';
export type WaterOutageSubTemplate = 'REPAIR_VALVE' | 'BOOSTER_CLEAN';
export type WaterOutageStatus = 'DRAFT' | 'PENDING' | 'ACTIVE' | 'EXPIRED' | 'RESTORED' | 'ARCHIVED' | 'VOID';
export type WaterOutagePublishStatus = 'NONE' | 'UNPUBLISHED' | 'PUBLISHED';
export type WaterOutageVisibility = 'INTERNAL' | 'EXTERNAL';

export interface WaterOutageAccountItem {
  accountNo: string;
  accountName?: string;
  /** 水表编号 */
  meterNo?: string;
  address?: string;
  /** 联系电话 */
  phone?: string;
  /** 欠费月数 */
  arrearsMonths?: number;
  /** 欠费周期，如 202606-202608 */
  arrearsPeriod?: string;
  /** 欠费合计 */
  arrearsAmount?: number | string;
  remark?: string;
}

export interface WaterOutageNotice {
  id: number | string;
  noticeNo?: string;
  templateCode: WaterOutageTemplate | string;
  templateLabel?: string;
  subTemplate?: WaterOutageSubTemplate | string;
  title: string;
  reason?: string;
  sourceUnit?: string;
  startTime?: string;
  endTime?: string;
  expectedHours?: number;
  impactScope?: string;
  geomJson?: string;
  emergencyPoints?: string[];
  announceBody?: string;
  warmTips?: string[];
  publishStatus?: WaterOutagePublishStatus | string;
  publishStatusLabel?: string;
  publishedAt?: string;
  visibility?: WaterOutageVisibility | string;
  visibilityLabel?: string;
  canPublish?: boolean;
  status: WaterOutageStatus | string;
  statusLabel?: string;
  pending?: boolean;
  expired?: boolean;
  restoredAt?: string;
  restoreMode?: 'MANUAL' | 'AUTO' | string;
  restoreModeLabel?: string;
  restoreAnnounceBody?: string;
  restorePublishStatus?: string;
  restorePublishedAt?: string;
  accountsIncomplete?: boolean;
  extra?: Record<string, any>;
  accountCount?: number;
  accounts?: WaterOutageAccountItem[];
  createTime?: string;
  updateTime?: string;
}

export interface WaterOutageRestoreRequest {
  restoredAt?: string;
  impactScope?: string;
  restoreAnnounceBody?: string;
}

export interface WaterOutagePostponeRequest {
  endTime: string;
  reason?: string;
}

export interface WaterOutageReoutageRequest {
  title?: string;
  reason: string;
  startTime: string;
  endTime: string;
}

export interface WaterOutageSaveRequest {
  templateCode: WaterOutageTemplate | string;
  subTemplate?: string;
  title?: string;
  reason?: string;
  sourceUnit?: string;
  startTime?: string;
  endTime?: string;
  expectedHours?: number | null;
  impactScope?: string;
  geomJson?: string;
  emergencyPoints?: string[];
  announceBody?: string;
  warmTips?: string[];
  extra?: Record<string, any>;
  accounts?: WaterOutageAccountItem[];
  status?: 'DRAFT' | 'ACTIVE';
}

export interface WaterOutageQuery {
  templateCode?: string;
  status?: string;
  keyword?: string;
  publishStatus?: string;
  pageNum?: number;
  pageSize?: number;
}

export interface WaterOutageImportResult {
  totalCount: number;
  validCount: number;
  skippedCount: number;
  accounts: WaterOutageAccountItem[];
}

export interface WaterOutageMapUrl {
  mapUrl?: string;
  configured?: boolean;
  /** GIS=威派格受影响用户；LEGACY=二级天地图静态入口 */
  source?: 'GIS' | 'LEGACY' | string;
  /** 已配置但换票/连通失败时的说明（如内网不可达） */
  message?: string;
}

/** 停水通知可新建类型（欠费停水已独立名单台账） */
export const OUTAGE_TEMPLATE_OPTIONS = [
  { value: 'PLANNED', label: '计划停水' },
  { value: 'TEMPORARY', label: '临时停水' }
] as const;

/** 停水管理原因筛选：欠费走台账面板，计划/临时走通知列表 */
export const OUTAGE_TYPE_FILTER_OPTIONS = [
  { value: 'ARREARS', label: '欠费停水' },
  { value: 'PLANNED', label: '计划停水' },
  { value: 'TEMPORARY', label: '临时停水' }
] as const;

export const OUTAGE_STATUS_OPTIONS = [
  { value: 'DRAFT', label: '草稿' },
  { value: 'PENDING', label: '待开始' },
  { value: 'ACTIVE', label: '生效中' },
  { value: 'EXPIRED', label: '待复水' },
  { value: 'RESTORED', label: '已复水' },
  { value: 'ARCHIVED', label: '已归档' },
  { value: 'VOID', label: '已作废' }
] as const;

export const TEMPORARY_SUB_OPTIONS = [
  { value: 'REPAIR_VALVE', label: '维修关阀' },
  { value: 'BOOSTER_CLEAN', label: '加压站清洗' }
] as const;

/** 计划停水默认温馨提示（对齐线下公告） */
export const DEFAULT_WARM_TIPS = [
  '停水区域内用户请提前储水，备足生活用水。',
  '公告时间为公司启闭主管阀门时间；有二次加压设施的楼宇实际通停水时间可能有所不同。',
  '停水期间请关闭各类水龙头及用水设施，以免通水后跑冒滴漏。',
  '市政、绿化等单位请停止使用市政消火栓取水，最大限度减少对用户影响。',
  '如有疑问请拨打服务热线 0971-8112112。',
  '为保障基本生活需求，公司将设置固定应急取水点。'
];

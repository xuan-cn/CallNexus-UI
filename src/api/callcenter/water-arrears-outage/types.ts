export type ArrearsOutageStatus = 'ACTIVE' | 'RESTORED' | 'VOID';

export interface WaterArrearsOutage {
  id: number | string;
  accountNo: string;
  accountName?: string;
  meterNo?: string;
  arrearsMonths?: number;
  arrearsPeriod?: string;
  arrearsAmount?: number | string;
  address?: string;
  phone?: string;
  remark?: string;
  startTime?: string;
  endTime?: string;
  status?: ArrearsOutageStatus;
  statusLabel?: string;
  createTime?: string;
  updateTime?: string;
}

export interface WaterArrearsOutageQuery {
  keyword?: string;
  status?: string;
  accountNo?: string;
  pageNum?: number;
  pageSize?: number;
}

export interface WaterArrearsOutageSaveRequest {
  accountNo: string;
  accountName: string;
  meterNo: string;
  arrearsMonths: number;
  arrearsPeriod: string;
  arrearsAmount: number | string;
  address: string;
  phone: string;
  remark?: string;
  /** 可选留痕，一般不传 */
  startTime?: string;
  endTime?: string;
  status?: ArrearsOutageStatus;
}

export interface WaterArrearsOutageImportResult {
  totalCount: number;
  validCount: number;
  skippedCount: number;
  rows: WaterArrearsOutageSaveRequest[];
}

export const ARREARS_OUTAGE_STATUS_OPTIONS = [
  { value: '', label: '全部' },
  { value: 'ACTIVE', label: '生效中' },
  { value: 'RESTORED', label: '已通水' },
  { value: 'VOID', label: '已作废' }
];

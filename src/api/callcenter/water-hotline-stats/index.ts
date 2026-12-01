import request from '@/utils/request';
import type { AxiosPromise } from 'axios';

export interface WaterHotlineDashboardVO {
  day?: string;
  source?: 'live' | 'mock';
  topKpis?: Array<Record<string, any>>;
  bizCategoryMix?: Array<Record<string, any>>;
  dailyTraffic?: Record<string, any>;
  aiBrief?: Array<Record<string, any>>;
  aiSummary?: string;
  intentRank?: Array<Record<string, any>>;
  districts?: Array<Record<string, any>>;
  ticketFlow?: Array<Record<string, any>>;
  ticketList?: Array<Record<string, any>>;
  deptAssign?: Array<Record<string, any>>;
  ticketException?: Array<Record<string, any>>;
  govItems?: Array<Record<string, any>>;
  satSummary?: Record<string, any>;
}

export interface WaterHotlineReportVO {
  reportId?: string;
  beginDate?: string;
  endDate?: string;
  source?: 'live' | 'mock';
  kpis?: Array<Record<string, any>>;
  sheet?: {
    title?: string;
    note?: string;
    columns?: Array<{ prop: string; label: string; width?: number }>;
    rows?: Array<Record<string, any>>;
  };
  /** AI智能体总结（与大屏同口径） */
  aiSummary?: string;
  /** 兼容旧字段名 */
  agentSummary?: string;
  trend?: Array<Record<string, any>>;
}

export const getWaterHotlineDashboard = (day?: string): AxiosPromise<WaterHotlineDashboardVO> =>
  request({
    url: '/api/v1/water/hotline-stats/dashboard',
    method: 'get',
    params: day ? { day } : undefined
  });

export const getWaterHotlineReport = (
  reportId: string,
  params?: { beginDate?: string; endDate?: string }
): AxiosPromise<WaterHotlineReportVO> =>
  request({
    url: `/api/v1/water/hotline-stats/reports/${reportId}`,
    method: 'get',
    params
  });

export const exportWaterHotlineReport = (
  reportId: string,
  params?: { beginDate?: string; endDate?: string }
): Promise<Blob> =>
  request({
    url: `/api/v1/water/hotline-stats/reports/${reportId}/export`,
    method: 'get',
    params,
    responseType: 'blob'
  });

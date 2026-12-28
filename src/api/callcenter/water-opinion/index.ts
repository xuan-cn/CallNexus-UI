import request from '@/utils/request';
import type { AxiosPromise } from 'axios';

export interface WaterOpinionRuleVO {
  id?: string | number;
  ruleName?: string;
  metricCode?: string;
  windowType?: string;
  groupBy?: string;
  watchThreshold?: number;
  warnThreshold?: number;
  urgentThreshold?: number;
  riseRate?: number;
  minBaseline?: number;
  enabled?: boolean;
  remark?: string;
}

export interface WaterOpinionAlertVO {
  id?: string | number;
  ruleName?: string;
  metricCode?: string;
  windowType?: string;
  windowStart?: string;
  windowEnd?: string;
  district?: string;
  bizCategory?: string;
  bizTopic?: string;
  currentValue?: number;
  baselineValue?: number;
  changeRate?: number;
  alertLevel?: string;
  status?: string;
  ticketCount?: number;
  ticketIds?: string;
  ticketNos?: string;
  summary?: string;
  triggeredAt?: string;
  transferredTo?: string;
  handleRemark?: string;
}

export const getWaterOpinionOverview = (): AxiosPromise<Record<string, any>> =>
  request({ url: '/api/v1/water/opinion-alerts/overview', method: 'get' });

export const getWaterOpinionBriefing = (day?: string): AxiosPromise<Record<string, any>> =>
  request({ url: '/api/v1/water/opinion-alerts/briefing', method: 'get', params: day ? { day } : undefined });

export const listWaterOpinionRules = (): AxiosPromise<WaterOpinionRuleVO[]> => request({ url: '/api/v1/water/opinion-alerts/rules', method: 'get' });

export const saveWaterOpinionRule = (data: WaterOpinionRuleVO) => request({ url: '/api/v1/water/opinion-alerts/rules', method: 'post', data });

export const pageWaterOpinionAlerts = (params: Record<string, any>) => request({ url: '/api/v1/water/opinion-alerts', method: 'get', params });

export const scanWaterOpinionAlerts = () => request({ url: '/api/v1/water/opinion-alerts/scan', method: 'post' });

export const handleWaterOpinionAlert = (id: string | number, data: Record<string, any>) =>
  request({ url: `/api/v1/water/opinion-alerts/${id}/handle`, method: 'post', data });

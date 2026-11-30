import request from '@/utils/request';

export interface VisitConditionItem {
  id?: string;
  text: string;
}

export interface WaterVisitPolicy {
  aiEnabled: boolean;
  conditions: VisitConditionItem[];
  /** REPORT=上报后建议分流；RESOLVED=办结后 */
  triggerStage: 'REPORT' | 'RESOLVED' | string;
  simpleDefaultCallback: boolean;
  requireVisitBeforeClose: boolean;
  /** 字典 water_visit_sample_condition */
  sampleConditions?: string[];
}

export type WaterVisitPolicyInput = WaterVisitPolicy;

export const getWaterVisitPolicy = () =>
  request<WaterVisitPolicy>({ url: '/api/v1/water/visit-policy', method: 'get' });

export const saveWaterVisitPolicy = (data: WaterVisitPolicyInput) =>
  request<WaterVisitPolicy>({ url: '/api/v1/water/visit-policy', method: 'put', data });

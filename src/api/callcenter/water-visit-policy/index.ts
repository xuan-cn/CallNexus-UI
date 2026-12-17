import request from '@/utils/request';

export interface VisitConditionItem {
  id?: string;
  text: string;
  /** 添加人用户 ID */
  createdBy?: number | string;
  /** 添加人展示名 */
  createdByName?: string;
  /** 添加时间 ISO-8601 */
  createdAt?: string;
}

export interface WaterVisitPolicy {
  aiEnabled: boolean;
  /** 分流判定用智能体 */
  aiAgentId?: string | number;
  conditions: VisitConditionItem[];
  /** @deprecated 兼容旧字段 REPORT|RESOLVED */
  triggerStage?: 'REPORT' | 'RESOLVED' | string;
  /** 二级触发分流节点，如：上报 */
  triggerStatus?: string;
  /** 可选触发节点 */
  triggerStatusOptions?: string[];
  /** @deprecated 兼容旧单字段 */
  judgeField?: string;
  /** 分流判定主依据字段（可多选） */
  judgeFields?: string[];
  /** 可选判定字段 */
  judgeFieldOptions?: Array<{ value: string; label: string }>;
  simpleDefaultCallback: boolean;
  requireVisitBeforeClose: boolean;
  /** 正式单可走智能体回访的紧急程度编码（多选） */
  formalUrgencyCodes?: string[];
  /** 可选紧急程度 */
  formalUrgencyOptions?: Array<{ value: string; label: string; color?: string }>;
  /** 字典 water_visit_sample_condition */
  sampleConditions?: string[];
  /** 来电业务受理默认工单模板（租户统一） */
  intakeTemplateId?: string | number;
  /** 简易纠偏：仅自动办结近 N 天创建的未办结单 */
  simpleReconcileDays?: number;
}

/** 回访分流保存：conditions 省略时后端保留原条件池 */
export type WaterVisitPolicyInput = Omit<WaterVisitPolicy, 'conditions'> & {
  conditions?: VisitConditionItem[];
};

export type WaterVisitConditionsInput = {
  conditions: VisitConditionItem[];
};

export const getWaterVisitPolicy = () =>
  request<WaterVisitPolicy>({ url: '/api/v1/water/visit-policy', method: 'get' });

export const saveWaterVisitPolicy = (data: WaterVisitPolicyInput) =>
  request<WaterVisitPolicy>({ url: '/api/v1/water/visit-policy', method: 'put', data });

/** 分流条件页：只保存总开关 + 共用条件池 */
export const saveWaterVisitConditions = (data: WaterVisitConditionsInput) =>
  request<WaterVisitPolicy>({ url: '/api/v1/water/visit-policy/conditions', method: 'put', data });

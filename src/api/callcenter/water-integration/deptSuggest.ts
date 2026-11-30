import type { WaterDepartmentNode, WaterDepartmentSuggestRequest } from './types';

/** 转办部门本地建议规则 */

export interface WaterDeptSuggestion {
  deptCode: string;
  deptName: string;
  reason: string;
}

export const buildDepartmentSuggestRequest = (formData: Record<string, unknown> = {}): WaterDepartmentSuggestRequest => {
  const pick = (...keys: string[]) => {
    for (const key of keys) {
      const value = formData[key];
      if (value == null) continue;
      const text = String(Array.isArray(value) ? value.join(' ') : value).trim();
      if (text) return text;
    }
    return undefined;
  };
  return {
    bizCategory: pick('bizCategory', 'level1', '业务类别', '一级类型'),
    bizTopic: pick('bizTopic', 'level2', '二级主题', '业务主题', '主题'),
    address: pick('address', '地址'),
    district: pick('district', 'region', '片区'),
    accountNo: pick('accountNo', '户号'),
    urgency: pick('urgency', 'urgencyName', '紧急程度'),
    issueDescription: pick('issueDescription', 'callReason', '来电原因', '问题描述', '受理内容', 'description'),
    summary: pick('summary', 'callReason', '来电原因', '小结', 'title', '标题')
  };
};

/** 二级主题 → 部门名（与 Mock 部门树名称一致） */
const TOPIC_DEPT: Record<string, string> = {
  '无水/水压小': '生产管理部',
  无水: '生产管理部',
  水压不足: '生产管理部',
  '无水、水压小': '生产管理部',
  无水投诉: '生产管理部',
  管道故障: '管网管理部',
  给水井故障: '管网管理部',
  表井故障: '管网管理部',
  井盖井室问题: '管网管理部',
  非给水井故障: '管网管理部',
  协助停水: '管网管理部',
  管线指位: '管网管理部',
  路面恢复: '管网管理部',
  户表问题: '管网管理部',
  表具故障: '管网管理部',
  其他报修: '管网管理部',
  水质问题: '水质检测中心',
  水质异常: '水质检测中心',
  水质咨询: '水质检测中心',
  抄表收费: '营销管理部',
  水表计量: '营销管理部',
  缴费信息查询: '营销管理部',
  水费查询: '营销管理部',
  停水咨询: '生产管理部',
  服务态度: '客服中心',
  处理时效: '客服中心',
  反复报修: '客服中心',
  工程质量: '规划建设部',
  欠费停水: '营销管理部',
  停水信息: '生产管理部',
  办事指引: '客服中心',
  政策咨询: '客服中心',
  政策传达: '客服中心',
  施工告知: '管网管理部',
  临时通知: '客服中心'
};

const CATEGORY_DEFAULT: Record<string, string> = {
  业务报修: '管网管理部',
  业务投诉: '客服中心',
  投诉: '客服中心',
  建议: '客服中心',
  表扬: '客服中心',
  信息反馈: '客服中心',
  业务咨询: '客服中心'
};

const KEYWORD_RULES: Array<{ pattern: RegExp; dept: string; reason: string }> = [
  { pattern: /无水|水压\s*小|停水(?!信息)/, dept: '生产管理部', reason: '无水/水压类优先派生产管理部核实' },
  { pattern: /冒水|漏水|管道|管网|井盖|表井|给水井/, dept: '管网管理部', reason: '管网/井室类归管网管理部' },
  { pattern: /水质|发黄|发蓝|泥沙|异味|浑浊/, dept: '水质检测中心', reason: '水质异常归水质检测中心' },
  { pattern: /抄表|水量异常|水费纠纷|欠费/, dept: '营销管理部', reason: '抄表收费类归营销管理部' },
  { pattern: /二次供水|加压/, dept: '二次供水管理部', reason: '二次加压相关归二次供水管理部' },
  { pattern: /服务态度|坐席|客服/, dept: '客服中心', reason: '服务态度类归客服中心' },
  { pattern: /路面恢复|开挖|回填/, dept: '管网管理部', reason: '路面恢复归管网管理部' }
];

const pickText = (formData: Record<string, unknown>, keys: string[]) => {
  for (const key of keys) {
    const value = formData[key];
    if (value == null) continue;
    const text = String(Array.isArray(value) ? value.join(' ') : value).trim();
    if (text) return text;
  }
  return '';
};

const resolveDept = (deptName: string, departments: WaterDepartmentNode[]): WaterDepartmentNode | undefined => {
  const exact = departments.find((item) => item.deptName === deptName);
  if (exact) return exact;
  return departments.find((item) => item.deptName.includes(deptName) || deptName.includes(item.deptName));
};

/**
 * 根据 智能体填单字段 / 主题 / 描述，给出建议转办部门。
 * 优先：表单里已有转办部门 → 二级主题映射 → 关键词 → 一级类别默认。
 */
export const suggestWaterDepartment = (
  formData: Record<string, unknown> = {},
  departments: WaterDepartmentNode[] = []
): WaterDeptSuggestion | null => {
  if (!departments.length) return null;

  const existingName = pickText(formData, ['suggestedDeptName', '转办部门', 'assignDeptName', '处置单位', '建议处置单位']);
  const existingCode = pickText(formData, ['suggestedDeptCode', 'assignDeptCode', '转办部门编码']);
  if (existingCode) {
    const byCode = departments.find((item) => item.deptCode === existingCode);
    if (byCode) {
      return { deptCode: byCode.deptCode, deptName: byCode.deptName, reason: '来自 智能体填单字段' };
    }
  }
  if (existingName) {
    const byName = resolveDept(existingName, departments);
    if (byName) {
      return { deptCode: byName.deptCode, deptName: byName.deptName, reason: '来自 智能体填单字段' };
    }
  }

  const level2 = pickText(formData, ['bizTopic', 'level2', '二级主题', '业务主题', '主题']);
  if (level2 && TOPIC_DEPT[level2]) {
    const byName = resolveDept(TOPIC_DEPT[level2], departments);
    if (byName) {
      return { deptCode: byName.deptCode, deptName: byName.deptName, reason: `按二级主题「${level2}」建议` };
    }
  }

  const blob = [
    level2,
    pickText(formData, ['bizCategory', 'level1', '业务类别', '一级类型', '类型']),
    pickText(formData, ['issueDescription', '问题描述', '受理内容', 'description', 'title', '标题', 'summary', '小结'])
  ]
    .filter(Boolean)
    .join(' ');

  for (const rule of KEYWORD_RULES) {
    if (rule.pattern.test(blob)) {
      const byName = resolveDept(rule.dept, departments);
      if (byName) {
        return { deptCode: byName.deptCode, deptName: byName.deptName, reason: rule.reason };
      }
    }
  }

  const level1 = pickText(formData, ['bizCategory', 'level1', '业务类别', '一级类型']);
  if (level1 && CATEGORY_DEFAULT[level1]) {
    const byName = resolveDept(CATEGORY_DEFAULT[level1], departments);
    if (byName) {
      return { deptCode: byName.deptCode, deptName: byName.deptName, reason: `按一级类别「${level1}」默认建议` };
    }
  }

  return null;
};

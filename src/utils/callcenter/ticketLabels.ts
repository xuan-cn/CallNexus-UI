/** 工单展示用中文标签（界面不直接暴露英文码） */

export const ticketStatusLabel = (status?: string) =>
  ({ OPEN: '待处理', PROCESSING: '处理中', RESOLVED: '已解决', CLOSED: '已关闭' })[String(status || '').toUpperCase()] ||
  status ||
  '-';

/** 片区码 / 简称 → 中文（表单存 westDistrict 等时展示用） */
const DISTRICT_LABELS: Record<string, string> = {
  eastDistrict: '城东区',
  east_district: '城东区',
  east: '城东区',
  westDistrict: '城西区',
  west_district: '城西区',
  west: '城西区',
  northDistrict: '城北区',
  north_district: '城北区',
  north: '城北区',
  southDistrict: '城南新区',
  south_district: '城南新区',
  southNewDistrict: '城南新区',
  south_new_district: '城南新区',
  south: '城南新区',
  haihuNewDistrict: '海湖新区',
  haihu_new_district: '海湖新区',
  economicDevelopmentZone: '经开区',
  economic_development_zone: '经开区',
  biotechPark: '生物园区',
  biotech_park: '生物园区',
  equipmentPark: '装备园区',
  equipment_park: '装备园区',
  duoba: '多巴',
  other: '其他',
  东区: '城东区',
  西区: '城西区',
  北区: '城北区',
  南区: '城南新区'
};

export const districtLabel = (district?: string) => {
  const raw = String(district || '').trim();
  if (!raw || raw === '-') return '-';
  if (DISTRICT_LABELS[raw]) return DISTRICT_LABELS[raw];
  const camel = raw.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());
  if (DISTRICT_LABELS[camel]) return DISTRICT_LABELS[camel];
  const lower = raw.toLowerCase();
  const hit = Object.entries(DISTRICT_LABELS).find(([k]) => k.toLowerCase() === lower);
  return hit?.[1] || raw;
};

/** 工单节点/流程状态展示（英文码转中文；已是中文则原样返回） */
export const ticketNodeLabel = (node?: string) => {
  const raw = String(node || '').trim();
  if (!raw) return '-';
  const key = raw.toUpperCase().replace(/[\s-]+/g, '_');
  return (
    ({
      DRAFT: '草稿',
      OPEN: '待处理',
      PROCESSING: '处理中',
      RESOLVED: '已解决',
      CLOSED: '已关闭',
      PENDING: '待处理',
      SUBMITTED: '已提交',
      RUNNING: '进行中',
      COMPLETED: '已完成',
      CANCELLED: '已取消',
      CANCELED: '已取消',
      REJECTED: '已驳回',
      TERMINATED: '已终止'
    })[key] || raw
  );
};

export const ticketKindLabel = (kind?: string) => {
  const key = String(kind || '').toLowerCase();
  if (key === 'simple') return '简易工单';
  // 历史 feedback 已并入简易工单
  if (key === 'feedback') return '简易工单';
  if (key === 'formal' || !key) return '正式工单';
  return kind || '正式工单';
};

export const callSourceLabel = (source?: string) => {
  const raw = String(source || '').trim();
  if (!raw) return '-';
  // camelCase / snake / 纯大写统一后再查表；模板自定义中文文案原样展示
  const key = raw
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .replace(/[\s-]+/g, '_')
    .toUpperCase();
  return (
    ({
      USER: '用户来电',
      GOV_12345: '12345转办',
      GOV: '政府工单',
      MEDIA: '媒体来电',
      DEPT: '部门反馈',
      INTERNAL_STAFF: '内部人员',
      OTHER: '其他'
    })[key] || raw
  );
};

export const visitModeLabel = (mode?: string) =>
  ({ NONE: '暂不回访', MANUAL: '人工回访', AI: '智能体回访' })[String(mode || '').toUpperCase()] || mode || '-';

export const visitStatusLabel = (status?: string) =>
  ({
    NONE: '暂不回访',
    PENDING: '待回访',
    IN_PROGRESS: '回访中',
    DONE: '已回访',
    FAILED: '回访失败',
    INCOMPLETE: '回访未完成'
  })[String(status || '').toUpperCase()] || status || '-';

/** 已回访时后缀满意度，如「已回访(满意)」 */
export const visitStatusWithSatisfaction = (status?: string, satisfaction?: string) => {
  const label = visitStatusLabel(status);
  const key = String(status || '').toUpperCase();
  const sat = String(satisfaction || '').trim();
  if (key !== 'DONE' || !sat || sat === '未评价' || sat === '-') {
    return label;
  }
  return `${label}(${sat})`;
};

export const visitStatusTagType = (status?: string): 'info' | 'warning' | 'primary' | 'success' | 'danger' => {
  const key = String(status || '').toUpperCase();
  if (key === 'DONE') return 'success';
  if (key === 'IN_PROGRESS') return 'primary';
  if (key === 'PENDING' || key === 'INCOMPLETE') return 'warning';
  if (key === 'FAILED') return 'danger';
  return 'info';
};

/** 失败或未完成：可继续回访/补登记 */
export const visitNeedsFollowUp = (status?: string) => {
  const key = String(status || '').toUpperCase();
  return key === 'FAILED' || key === 'INCOMPLETE';
};

/** 智能体/人工回访结果码（过程记录、回调历史共用） */
export const visitResultLabel = (code?: string) =>
  ({
    TICKET_SATISFIED: '已解决、满意',
    TICKET_ACCEPTABLE: '已解决、基本满意',
    TICKET_DISSATISFIED: '已解决、不满意',
    TICKET_UNRESOLVED: '未解决',
    TICKET_UNCLEAR: '待确认',
    TICKET_DECLINED: '拒绝评价',
    NO_ANSWER: '未接通',
    BUSY: '忙线',
    DO_NOT_CALL: '拒绝联系',
    CONNECTED: '已接通，未记录评价',
    FAILED: '呼叫失败',
    OTHER: '其他结果',
    NO_INPUT: '无回答',
    ASR_UNRECOGNIZED: '未识别',
    PENDING_REVIEW: '待确认',
    WORKFLOW_FAILED: '流程失败'
  })[String(code || '').toUpperCase()] ||
  code ||
  '-';

export const auditStatusLabel = (status?: string) =>
  ({
    NONE: '无需审核',
    PENDING: '待审核',
    SECTION_PASS: '科室已审',
    DIRECTOR_PASS: '科长已审',
    RETURNED: '已退回'
  })[String(status || '').toUpperCase()] || status || '-';

export const returnStatusLabel = (status?: string) =>
  ({ NONE: '未回传', PENDING: '待回传', DONE: '已回传' })[String(status || '').toUpperCase()] || status || '-';

export const auditLevelLabel = (level?: string) =>
  ({ SECTION: '科室审核', DIRECTOR: '科长审核' })[String(level || '').toUpperCase()] || level || '-';

export const processEventTypeLabel = (type?: string) =>
  ({
    VISIT: '回访分流',
    SATISFACTION: '满意度',
    URGE: '催办',
    RESEND: '重发',
    TERMINATE: '终止',
    REDISPATCH: '重新派发',
    FOLLOW: '跟进',
    INTERNAL_FOLLOW: '跟进',
    AUDIT: '审核',
    RETURN: '回传来源',
    MEDIA_CHECK: '媒体核对',
    EDIT: '修改工单'
  })[String(type || '').toUpperCase()] || type || '过程记录';

const FIELD_LABELS: Record<string, string> = {
  bizCategory: '业务类别',
  bizTopic: '二级主题',
  callReason: '问题描述',
  visitMode: '回访方式',
  auditLevel: '审核级别',
  auditStatus: '审核状态',
  returnChannel: '回传渠道',
  returnRefNo: '回传编号',
  satisfaction: '满意度',
  customerOpinion: '客户意见',
  callerNumber: '来电号码',
  accountNo: '户号',
  district: '所属区域',
  contactName: '联系人',
  contactPhone: '联系电话',
  address: '联系地址',
  communityName: '小区名称',
  callSource: '工单来源',
  urgencyLevelId: '紧急程度',
  urgencyName: '紧急程度'
};

/** 策略自动分流：客户侧只保留「状态 + 建议」，去掉模型推理/字段名/乱码 */
const sanitizeAutoVisitContent = (text: string) => {
  const suggest = text.match(/对接状态「[^」]*」触发建议：(?:智能回访|人工回访|暂不回访|智能体回访)/);
  if (suggest) return suggest[0].replace('智能体回访', '智能回访');

  // 含技术字段或替换符乱码时，截到结论句
  if (/primaryFacts|handleResult|conditions包含|dispatch\.status|\uFFFD/.test(text)) {
    const cut = text.split(/[。.]/)[0] || '';
    if (/触发建议：/.test(cut)) return cut.replace('智能体回访', '智能回访');
    return '';
  }
  return text;
};

/** 将历史过程记录中的英文码转成中文，兼容旧数据 */
export const formatProcessEventContent = (content?: string) => {
  let text = String(content || '').trim();
  if (!text) return '';

  if (/对接状态「/.test(text) || /触发建议：/.test(text)) {
    text = sanitizeAutoVisitContent(text);
    if (!text) return '';
  }

  text = text
    // 坐席侧不展示通话 UUID（兼容「通话ID:」「通话 ID：」及末尾 UUID）
    .replace(/[，,；;]?\s*(?:业务)?通话\s*ID\s*[=：:]\s*[A-Za-z0-9_-]+/gi, '')
    .replace(/[，,；;]?\s*(?:业务)?通话\s*编号\s*[=：:]\s*[A-Za-z0-9_-]+/gi, '')
    .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, '')
    .replace(/自动外呼任务/g, '自动回访任务')
    .replace(/跟进人：自动外呼/g, '跟进人：自动回访')
    // 话务运维细节 → 业务可懂结论（兼容历史跟进，不暴露密码/节点配置）
    .replace(
      /话务服务(?:\s*ESL)?\s*(?:命令执行失败|认证失败)[^。；;]*/gi,
      '话务服务暂时不可用，请稍后重试或联系管理员'
    )
    .replace(/连接话务服务(?:\s*ESL)?\s*失败/gi, '话务服务暂时不可用，请稍后重试或联系管理员')
    .replace(/请检查话务节点密码配置/g, '请稍后重试或联系管理员')
    .replace(/[，,；;]?\s*命令\s*[=：:]\s*auth\s*\*+/gi, '')
    .replace(/[，,；;]?\s*响应\s*[=：:]\s*-?ERR\s+\w+/gi, '')
    .replace(/\b-ERR\s+invalid\b/gi, '')
    .replace(/\bESL\b/g, '')
    .replace(/回访方式\s*[=：:]\s*NONE\b/gi, '回访方式：暂不回访')
    .replace(/回访方式\s*[=：:]\s*AI\b/gi, '回访方式：智能体回访')
    .replace(/回访方式\s*[=：:]\s*MANUAL\b/gi, '回访方式：人工回访')
    .replace(/满意度\s*[=]/g, '满意度：')
    .replace(/意见\s*[=：]/g, '意见：')
    .replace(/修改字段\s*[:：]\s*/g, '修改字段：')
    .replace(/\bbizCategory\b/g, '业务类别')
    .replace(/\bbizTopic\b/g, '二级主题')
    .replace(/\bcallReason\b/g, '问题描述')
    .replace(/\bSECTION_PASS\b/gi, '科室已审')
    .replace(/\bDIRECTOR_PASS\b/gi, '科长已审')
    .replace(/\bSECTION\b/gi, '科室审核')
    .replace(/\bDIRECTOR\b/gi, '科长审核')
    .replace(/\bGOV_12345\b/gi, '12345转办')
    .replace(/\bMEDIA\b/gi, '媒体来电')
    .replace(/\bUSER\b/gi, '用户来电')
    .replace(/\bDEPT\b/gi, '部门反馈')
    .replace(/回访方式\s*[=：:]\s*暂无/g, '回访方式：暂不回访')
    .replace(/回传状态\s*[=：:]\s*NONE\b/gi, '回传状态：未回传')
    .replace(/审核状态\s*[=：:]\s*NONE\b/gi, '审核状态：无需审核')
    // 回访结果码（如「结果：CONNECTED」）
    .replace(/\bTICKET_SATISFIED\b/gi, '已解决、满意')
    .replace(/\bTICKET_ACCEPTABLE\b/gi, '已解决、基本满意')
    .replace(/\bTICKET_DISSATISFIED\b/gi, '已解决、不满意')
    .replace(/\bTICKET_UNRESOLVED\b/gi, '未解决')
    .replace(/\bTICKET_UNCLEAR\b/gi, '待确认')
    .replace(/\bTICKET_DECLINED\b/gi, '拒绝评价')
    .replace(/\bNO_ANSWER\b/gi, '未接通')
    .replace(/\bDO_NOT_CALL\b/gi, '拒绝联系')
    .replace(/\bCONNECTED\b/gi, '已接通，未记录评价')
    .replace(/\bWORKFLOW_FAILED\b/gi, '流程失败')
    .replace(/\bASR_UNRECOGNIZED\b/gi, '未识别')
    .replace(/\bPENDING_REVIEW\b/gi, '待确认')
    .replace(/\bNO_INPUT\b/gi, '无回答')
    .replace(/\bBUSY\b/gi, '忙线')
    .replace(/\bFAILED\b/gi, '呼叫失败')
    .replace(/\bOTHER\b/gi, '其他结果')
    .replace(/\bMANUAL\b/gi, '人工回访')
    .replace(/\bAUTO\b/gi, '自动')
    .replace(/\bOFF\b/gi, '关闭')
    .replace(/[，,；;]\s*$/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

  return text;
};

/** 过程记录标题：历史「已接通却标失败」的文案纠正为未完成 */
export const formatProcessEventTitle = (title?: string, content?: string) => {
  const normalizedTitle = formatProcessEventContent(title);
  if (!normalizedTitle) return '';
  const normalizedContent = formatProcessEventContent(content);
  if (/智能体回访失败/.test(normalizedTitle) && /已接通/.test(normalizedContent)) {
    return '智能体回访未完成';
  }
  return normalizedTitle;
};

export type ProcessEventField = { label: string; value: string };

/** 跟进时间线办结摘要：只保留主信息，质控细项不铺开 */
const CLOSE_EXTRA_LABELS: Record<string, string> = {
  workHours: '工时',
  satisfaction: '满意度',
  responsibility: '责任方',
  userOpinion: '用户意见',
  remark: '备注'
};

const CLOSE_CONTENT_PREFIXES = ['用户意见', '备注', '工时', '满意度', '责任方'];

const parseEditExtraJson = (extraJson?: string): ProcessEventField[] => {
  if (!extraJson?.trim()) return [];
  try {
    const raw = JSON.parse(extraJson) as Record<string, unknown>;
    const fields: ProcessEventField[] = [];
    const skip = new Set(['urgencyLevelId']);
    for (const [key, value] of Object.entries(raw)) {
      if (skip.has(key) || value == null || value === '') continue;
      const label = FIELD_LABELS[key];
      if (!label) continue;
      const text = String(value).trim();
      if (!text) continue;
      fields.push({ label, value: text });
    }
    return fields;
  } catch {
    return [];
  }
};

const parseUrgeExtraJson = (extraJson?: string): ProcessEventField[] => {
  if (!extraJson?.trim()) return [];
  try {
    const raw = JSON.parse(extraJson) as Record<string, unknown>;
    const fields: ProcessEventField[] = [];
    const dept = String(raw.urgedDeptName || '').trim();
    if (dept) fields.push({ label: '催进部门', value: dept });
    const phone = String(raw.callerNumber || '').trim();
    if (phone) fields.push({ label: '来电号码', value: phone });
    return fields;
  } catch {
    return [];
  }
};

const parseCloseExtraJson = (extraJson?: string): ProcessEventField[] => {
  if (!extraJson?.trim()) return [];
  try {
    const raw = JSON.parse(extraJson) as Record<string, unknown>;
    const fields: ProcessEventField[] = [];
    for (const [key, label] of Object.entries(CLOSE_EXTRA_LABELS)) {
      const value = raw[key];
      if (value == null || value === '') continue;
      const text = key === 'workHours' ? `${value}小时` : String(value).trim();
      if (!text) continue;
      fields.push({ label, value: text });
    }
    return fields;
  } catch {
    return [];
  }
};

/** 解析「工时1小时；满意度不满意；…」类办结摘要 */
const parseCloseContentFields = (content?: string): ProcessEventField[] => {
  const text = formatProcessEventContent(content);
  if (!text || !/[；;]/.test(text)) return [];
  const parts = text.split(/[；;]/).map((part) => part.trim()).filter(Boolean);
  if (parts.length < 2) return [];
  const fields: ProcessEventField[] = [];
  for (const part of parts) {
    const colon = part.match(/^([^：:]{1,8})\s*[：:]\s*(.+)$/);
    if (colon) {
      fields.push({ label: colon[1].trim(), value: colon[2].trim() });
      continue;
    }
    const prefix = CLOSE_CONTENT_PREFIXES.find((item) => part.startsWith(item));
    if (!prefix) continue;
    const value = part.slice(prefix.length).trim();
    if (!value) continue;
    fields.push({ label: prefix, value });
  }
  return fields.length >= 2 ? fields : [];
};

/** 过程记录结构化字段：优先 extraJson，其次解析办结摘要文本 */
export const parseProcessEventFields = (item?: {
  content?: string;
  extraJson?: string;
  eventType?: string;
  title?: string;
}): ProcessEventField[] => {
  if (!item) return [];
  const fromExtra = parseCloseExtraJson(item.extraJson);
  if (fromExtra.length) return fromExtra;
  const urgeFields = parseUrgeExtraJson(item.extraJson);
  if (urgeFields.length) return urgeFields;
  const type = String(item.eventType || '').toUpperCase();
  const title = String(item.title || '');
  if (type === 'EDIT' || title.includes('修改工单')) {
    return parseEditExtraJson(item.extraJson);
  }
  if (type === 'CLOSE' || title.includes('办结')) {
    return parseCloseContentFields(item.content);
  }
  return [];
};

export const fieldCodeLabel = (code?: string) => FIELD_LABELS[String(code || '')] || code || '-';

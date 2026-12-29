/** Report catalog: legacy customer sheets + Table-7 plan reports */

export const metricDefs = {
  inbound: { name: '呼入量', unit: '通' },
  outbound: { name: '呼出量', unit: '通' },
  leaveMsg: { name: '留言', unit: '条' },
  validCnt: { name: '有效话务', unit: '通' },
  invalidCnt: { name: '无效话务', unit: '通' },
  connectRate: { name: '接通率', unit: '%' },
  abandonRate: { name: '放弃率', unit: '%' },
  avgTalkSec: { name: '平均通话时长', unit: '秒' },
  consultCnt: { name: '业务咨询', unit: '通' },
  repairCnt: { name: '业务报修', unit: '通' },
  feedbackCnt: { name: '信息反馈', unit: '通' },
  complainCnt: { name: '业务投诉', unit: '通' },
  assignCnt: { name: '交办事项', unit: '件' },
  ontimeEntry: { name: '及时入场', unit: '件' },
  ontimeRate: { name: '及时率', unit: '%' },
  overtimeCnt: { name: '超时事项', unit: '件' },
  overtimeRate: { name: '超时率', unit: '%' },
  finishCnt: { name: '办结事项', unit: '件' },
  finishRate: { name: '办结率', unit: '%' },
  unsatCnt: { name: '不满意', unit: '件' },
  satRate: { name: '满意率', unit: '%' },
  noSatCnt: { name: '未做满意度', unit: '件' },
  badTicket: { name: '不合格工单', unit: '件' },
  passRate: { name: '工单合格率', unit: '%' },
  misjudgeCnt: { name: '误判事项', unit: '件' },
  accuracyRate: { name: '准确率', unit: '%' },
  urgeCnt: { name: '催办', unit: '件' },
  resendCnt: { name: '重发/二次流转', unit: '件' },
  stopCnt: { name: '终止', unit: '件' },
  lateEntry: { name: '未及时进场', unit: '件' },
  aiRecv: { name: '智能客服接待量', unit: '通' },
  aiFinish: { name: '智能客服直接办结', unit: '通' },
  toAgentRate: { name: '转人工率', unit: '%' },
  selfServeRate: { name: '自助解决率', unit: '%' },
  waterFeeCnt: { name: '水费咨询', unit: '通' },
  outageCnt: { name: '停水咨询', unit: '通' },
  outagePeak: { name: '停水进线峰值', unit: '通' },
  topTopicCnt: { name: '高频问题TOP量', unit: '通' },
  visitCnt: { name: '回访量', unit: '件' },
  visitDoneRate: { name: '回访成功率', unit: '%' },
  consultTicketCnt: { name: '咨询工单量', unit: '件' },
  flowTicketCnt: { name: '流转工单量', unit: '件' },
  rejudgeRate: { name: '人工改判率', unit: '%' },
  pushOkRate: { name: '推送成功率', unit: '%' },
  callbackRate: { name: '回调及时率', unit: '%' },
  answerCnt: { name: '接听量', unit: '通' },
  judgeCnt: { name: '判定处理量', unit: '件' },
  avgHandleSec: { name: '平均处理时长', unit: '秒' },
  repairRate: { name: '抢修率', unit: '%' },
  wsTotal: { name: '工单总量', unit: '件' },
  wsConsult: { name: '咨询类工单', unit: '件' },
  wsOther: { name: '非咨询类工单', unit: '件' },
  wsHandled: { name: '部门处理量', unit: '件' },
  wsOntimeRate: { name: '及时率', unit: '%' },
  wsSatRate: { name: '满意率', unit: '%' },
  wsFinishRate: { name: '办结率', unit: '%' },
  wsRepairRate: { name: '抢修率', unit: '%' }
}

/** 现网客户导出习惯四表 */
export const legacyReports = [
  {
    id: 'traffic',
    name: '话务量一览',
    group: 'legacy',
    category: '客服业务',
    dims: ['业务类别', '业务主题', '片区', '月份'],
    metrics: ['inbound', 'consultCnt', 'repairCnt', 'feedbackCnt', 'complainCnt', 'validCnt'],
    users: '客服中心',
    icon: '01',
    color: '#2563eb'
  },
  {
    id: 'detail',
    name: '办理事项详单',
    group: 'legacy',
    category: '客服业务',
    dims: ['交办部门', '工作内容', '片区'],
    metrics: ['assignCnt', 'repairCnt', 'complainCnt'],
    users: '客服中心、各交办部门',
    icon: '02',
    color: '#0f766e'
  },
  {
    id: 'ticket',
    name: '交办事项一览',
    group: 'legacy',
    category: '客服业务',
    dims: ['交办部门', '月份'],
    metrics: [
      'assignCnt',
      'ontimeEntry',
      'ontimeRate',
      'overtimeCnt',
      'overtimeRate',
      'finishCnt',
      'finishRate',
      'satRate',
      'repairRate',
      'passRate',
      'accuracyRate'
    ],
    users: '客服中心、各交办部门',
    icon: '03',
    color: '#0891b2'
  },
  {
    id: 'daily',
    name: '客服日报',
    group: 'legacy',
    category: '客服业务',
    dims: ['日期', '话务类型', '工单'],
    metrics: ['inbound', 'outbound', 'leaveMsg', 'validCnt', 'invalidCnt', 'resendCnt', 'stopCnt', 'lateEntry', 'badTicket'],
    users: '客服中心',
    icon: '04',
    color: '#d97706'
  }
]

/** 《新解决方案》表7 六张 */
export const planReports = [
  {
    id: 'ops',
    name: '话务运营',
    group: 'plan',
    category: '运营分析',
    dims: ['日期', '线路'],
    metrics: ['inbound', 'connectRate', 'abandonRate', 'avgTalkSec', 'toAgentRate', 'aiRecv'],
    users: '客服中心',
    icon: '05',
    color: '#1d4ed8',
    note: '表7·话务运营日报/月报；排队时长待通话字段补齐'
  },
  {
    id: 'ai',
    name: 'AI效能分析',
    group: 'plan',
    category: '运营分析',
    dims: ['日期', '业务类别'],
    metrics: ['aiRecv', 'aiFinish', 'selfServeRate', 'toAgentRate'],
    users: '客服中心、信息中心',
    icon: '06',
    color: '#7c3aed',
    note: '表7·AI效能；知识命中/模型兜底等后续按会话日志补'
  },
  {
    id: 'flow',
    name: '工单分类与流转',
    group: 'plan',
    category: '运营分析',
    dims: ['工单类型', '处置单位'],
    metrics: ['consultTicketCnt', 'flowTicketCnt', 'rejudgeRate', 'pushOkRate', 'callbackRate'],
    users: '客服中心、运维单位',
    icon: '07',
    color: '#b45309',
    note: '表7·工单分类与流转'
  },
  {
    id: 'sla',
    name: '处置时效与回访',
    group: 'plan',
    category: '运营分析',
    dims: ['处置单位', '工单类别'],
    metrics: ['assignCnt', 'ontimeRate', 'overtimeCnt', 'visitCnt', 'visitDoneRate', 'satRate', 'finishRate', 'repairRate', 'resendCnt'],
    users: '维修单位、服务质量部',
    icon: '08',
    color: '#c2410c',
    note: '表7·处置时效与回访'
  },
  {
    id: 'topic',
    name: '业务专题',
    group: 'plan',
    category: '运营分析',
    dims: ['片区', '营业所', '时间'],
    metrics: ['waterFeeCnt', 'outageCnt', 'outagePeak', 'repairCnt', 'complainCnt', 'topTopicCnt'],
    users: '营业所、生产调度',
    icon: '09',
    color: '#0e7490',
    note: '表7·业务专题（含水费/停水）'
  },
  {
    id: 'agent',
    name: '坐席绩效',
    group: 'plan',
    category: '运营分析',
    dims: ['坐席', '班组', '月份'],
    metrics: ['answerCnt', 'judgeCnt', 'visitCnt', 'visitDoneRate', 'satRate', 'avgHandleSec'],
    users: '客服管理与考核',
    icon: '10',
    color: '#be185d',
    note: '表7·坐席绩效'
  }
]

export const opinionReport = {
  id: 'opinion',
  name: '舆情分析前置预警',
  group: 'opinion',
  category: '前置预警',
  dims: ['片区', '类别', '主题', '窗口'],
  metrics: ['complainCnt', 'repairCnt', 'outageCnt', 'consultCnt'],
  users: '客服中心、生产调度',
  icon: '11',
  color: '#b91c1c',
  note: '按工单统计识别诉求聚集和办理恶化，形成当日值班简报'
}

export const reportGroups = [
  {
    id: 'legacy',
    name: '客服业务报表',
    desc: '话务量、办理/交办事项与客服日报',
    items: legacyReports
  },
  {
    id: 'plan',
    name: '运营分析报表',
    desc: '话务运营、AI效能、流转、时效、专题与坐席绩效',
    items: planReports
  },
  {
    id: 'opinion',
    name: '舆情前置预警',
    desc: '工单统计异常识别、预警台账与当日简报',
    items: [opinionReport]
  }
]

export const workStatsReport = {
  id: 'workstats',
  name: '工单统计分析',
  group: 'plan',
  category: '工单统计',
  dims: ['工单类别', '工单主题', '区域', '部门'],
  metrics: ['wsTotal', 'wsConsult', 'wsOther', 'wsHandled', 'wsOntimeRate', 'wsSatRate', 'wsFinishRate', 'wsRepairRate'],
  users: '客服中心、各部门',
  icon: '00',
  color: '#0f766e'
}

export const reportCatalog = [workStatsReport, ...legacyReports, ...planReports, opinionReport]

export const REPORT_PATH = {
  traffic: '/water-report/legacy/traffic',
  detail: '/water-report/legacy/detail',
  ticket: '/water-report/legacy/ticket',
  daily: '/water-report/legacy/daily',
  ops: '/water-report/plan/ops',
  ai: '/water-report/plan/ai',
  flow: '/water-report/plan/flow',
  sla: '/water-report/plan/sla',
  topic: '/water-report/plan/topic',
  agent: '/water-report/plan/agent',
  opinion: '/water-report/opinion'
}

export function reportPath(id) {
  return REPORT_PATH[id] || `/water-report/${id}`
}

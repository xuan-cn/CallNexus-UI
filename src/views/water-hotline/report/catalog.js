/** 报表清单与指标 */

export const metricDefs = {
  inbound: { name: '呼入量', unit: '通' },
  outbound: { name: '呼出量', unit: '通' },
  leaveMsg: { name: '留言', unit: '条' },
  validCnt: { name: '有效话务', unit: '通' },
  invalidCnt: { name: '无效话务', unit: '通' },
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
  resendCnt: { name: '重发', unit: '件' },
  stopCnt: { name: '终止', unit: '件' },
  lateEntry: { name: '未及时进场', unit: '件' },
  aiRecv: { name: '智能客服接待量', unit: '通' },
  aiFinish: { name: '智能客服直接办结', unit: '通' },
  toAgentRate: { name: '转人工率', unit: '%' }
}

export const reportCatalog = [
  {
    id: 'traffic',
    name: '话务量一览',
    category: '话务',
    dims: ['业务类别', '业务主题', '片区', '月份'],
    metrics: ['inbound', 'consultCnt', 'repairCnt', 'feedbackCnt', 'complainCnt', 'validCnt'],
    users: '客服中心',
    icon: '01',
    color: '#2563eb'
  },
  {
    id: 'detail',
    name: '办理事项详单',
    category: '详单',
    dims: ['交办部门', '工作内容', '片区'],
    metrics: ['assignCnt', 'repairCnt', 'complainCnt'],
    users: '客服中心、各交办部门',
    icon: '02',
    color: '#0f766e'
  },
  {
    id: 'ticket',
    name: '交办事项一览',
    category: '交办',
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
    category: '日报',
    dims: ['日期', '话务类型', '工单'],
    metrics: ['inbound', 'outbound', 'leaveMsg', 'validCnt', 'invalidCnt', 'resendCnt', 'stopCnt', 'lateEntry', 'badTicket'],
    users: '客服中心',
    icon: '04',
    color: '#d97706'
  },
  {
    id: 'ai',
    name: '智能客服概况',
    category: '智能客服',
    dims: ['日期', '业务类别'],
    metrics: ['aiRecv', 'aiFinish', 'toAgentRate'],
    users: '客服中心',
    icon: '05',
    color: '#7c3aed',
    note: '含 AI智能体总结'
  }
]

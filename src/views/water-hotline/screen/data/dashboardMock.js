/** 热线大屏本地演示数据：口径与后端 dashboard 接口一致，便于先看展示效果 */

const DISTRICTS = [
  { id: 'd0', name: '城东区', lat: 36.584, lng: 101.832, inbound: 34, tickets: 6, consult: 14, repair: 10, feedback: 6, complain: 4, open: 2, finished: 4, overtime: 1, late: 0 },
  { id: 'd1', name: '城中区', lat: 36.621, lng: 101.785, inbound: 29, tickets: 5, consult: 13, repair: 8, feedback: 5, complain: 3, open: 2, finished: 3, overtime: 0, late: 0 },
  { id: 'd2', name: '城西区', lat: 36.632, lng: 101.724, inbound: 36, tickets: 7, consult: 15, repair: 11, feedback: 6, complain: 4, open: 3, finished: 5, overtime: 1, late: 1 },
  { id: 'd3', name: '城北区', lat: 36.678, lng: 101.766, inbound: 27, tickets: 4, consult: 12, repair: 7, feedback: 5, complain: 3, open: 1, finished: 3, overtime: 0, late: 0 },
  { id: 'd4', name: '湟中区', lat: 36.5, lng: 101.57, inbound: 8, tickets: 2, consult: 3, repair: 3, feedback: 1, complain: 1, open: 1, finished: 1, overtime: 1, late: 0 },
  { id: 'd5', name: '城南新区', lat: 36.528, lng: 101.732, inbound: 17, tickets: 3, consult: 7, repair: 5, feedback: 3, complain: 2, open: 1, finished: 2, overtime: 0, late: 1 },
  { id: 'd6', name: '经开区', lat: 36.546, lng: 101.868, inbound: 12, tickets: 2, consult: 5, repair: 4, feedback: 2, complain: 1, open: 1, finished: 1, overtime: 0, late: 0 },
  { id: 'd7', name: '海湖新区', lat: 36.652, lng: 101.682, inbound: 11, tickets: 1, consult: 5, repair: 3, feedback: 2, complain: 1, open: 0, finished: 1, overtime: 0, late: 0 },
  { id: 'd8', name: '生物园区', lat: 36.724, lng: 101.792, inbound: 4, tickets: 0, consult: 2, repair: 1, feedback: 1, complain: 0, open: 0, finished: 0, overtime: 0, late: 0 },
  { id: 'd9', name: '装备园区', lat: 36.498, lng: 101.668, inbound: 3, tickets: 0, consult: 1, repair: 1, feedback: 1, complain: 0, open: 0, finished: 0, overtime: 0, late: 0 },
  { id: 'd10', name: '多巴', lat: 36.662, lng: 101.522, inbound: 2, tickets: 0, consult: 1, repair: 0, feedback: 1, complain: 0, open: 0, finished: 0, overtime: 0, late: 0 },
  { id: 'd11', name: '其他', lat: 36.708, lng: 101.548, inbound: 3, tickets: 1, consult: 0, repair: 1, feedback: 1, complain: 1, open: 1, finished: 0, overtime: 0, late: 0 }
]

function round2(n) {
  return Math.round(Number(n || 0) * 100) / 100
}

function scaleInt(n, factor) {
  return Math.max(0, Math.round(Number(n || 0) * factor))
}

function dayFactor(day, today) {
  if (!day || day === today) return 1
  const [y, m, d] = String(day).split('-').map(Number)
  const seed = (y * 13 + m * 7 + d * 3) % 17
  return 1.22 + seed / 80
}

function scaleRow(row, factor, keys) {
  const next = { ...row }
  keys.forEach((key) => {
    next[key] = scaleInt(row[key], factor)
  })
  return next
}

function categoryMix(consult, repair, feedback, complain) {
  const total = Math.max(consult + repair + feedback + complain, 1)
  return [
    { name: '业务咨询', value: round2((consult * 100) / total), color: '#3ec8ff' },
    { name: '业务报修', value: round2((repair * 100) / total), color: '#5eead4' },
    { name: '信息反馈', value: round2((feedback * 100) / total), color: '#60a5fa' },
    { name: '业务投诉', value: round2((complain * 100) / total), color: '#f0b429' }
  ]
}

export function buildLocalCallStatus(tick = 0) {
  const wave = tick % 4
  const talking = 4 + (wave === 1 || wave === 2 ? 1 : 0)
  const idle = 6 - (wave === 1 || wave === 2 ? 1 : 0)
  const waiting = wave === 3 ? 3 : 2
  const ringing = wave === 0 ? 2 : 1
  return {
    total: 16,
    online: 13,
    idle,
    talking,
    wrap: 3,
    away: 3,
    waiting,
    ringing,
    entered: 42,
    answered: 39,
    abandoned: 3,
    timeout: 1,
    answerRate: 93,
    abandonRate: 7,
    avgWaitSeconds: 18 + wave,
    longestWaitSeconds: 47,
    inbound: 186,
    valid: 171,
    invalid: 15,
    outbound: 24,
    connectRate: 92
  }
}

export function buildLocalDashboard(day, today) {
  const factor = dayFactor(day, today)
  const viewingToday = !day || day === today
  const inbound = scaleInt(186, factor)
  const valid = scaleInt(171, factor)
  const invalid = Math.max(0, inbound - valid)
  const outbound = scaleInt(24, factor)
  const leaveMsg = scaleInt(3, factor)
  const pending = scaleInt(6, factor)
  const consult = scaleInt(78, factor)
  const repair = scaleInt(52, factor)
  const feedback = scaleInt(36, factor)
  const complain = Math.max(0, inbound - consult - repair - feedback)
  const aiRecv = scaleInt(112, factor)
  const aiFinish = scaleInt(79, factor)
  const aiHand = Math.max(0, aiRecv - aiFinish)
  const queryLogCount = scaleInt(146, factor)
  const ticketTotal = scaleInt(47, factor)
  const assign = scaleInt(31, factor)
  const open = scaleInt(12, factor)
  const finished = scaleInt(28, factor)
  const overtime = scaleInt(3, factor)
  const satRate = viewingToday ? 96.4 : 95.8
  const inboundLabel = viewingToday ? '今日呼入' : '当日呼入'
  const ticketLabel = viewingToday ? '今日工单' : '当日工单'
  const selfRate = aiRecv ? round2((aiFinish / aiRecv) * 100) : 0
  const handRate = aiRecv ? round2((aiHand / aiRecv) * 100) : 0

  const districts = DISTRICTS.map((row) =>
    scaleRow(row, factor, ['inbound', 'tickets', 'consult', 'repair', 'feedback', 'complain', 'open', 'finished', 'overtime', 'late'])
  )
  if (districts[2]) districts[2].tickets = Math.max(districts[2].tickets, ...districts.map((d) => d.tickets))

  return {
    day,
    source: 'mock',
    topKpis: [
      { id: 'inbound', label: inboundLabel, value: String(inbound), unit: '通', tone: 'cyan', delta: `有效 ${valid} · 无效 ${invalid}` },
      { id: 'ai', label: '智能体接待', value: String(aiRecv), unit: '通', tone: 'ok', delta: `自助办结 ${aiFinish} · 转人工 ${aiHand}` },
      { id: 'ticket', label: ticketLabel, value: String(ticketTotal), unit: '件', tone: 'warn', delta: `交办 ${assign} · 办结 ${finished}` },
      { id: 'open', label: '在办工单', value: String(open), unit: '件', tone: 'warn', delta: `超时 ${overtime}` },
      { id: 'repair', label: '业务报修', value: String(repair), unit: '通', tone: 'cyan', delta: `占比 ${round2((repair / Math.max(inbound, 1)) * 100)}%` },
      { id: 'sat', label: '满意率', value: satRate.toFixed(1), unit: '%', tone: 'ok', delta: '不满意 1 · 未做 8' }
    ],
    ticketSummary: { total: ticketTotal, assign, open, finished, overtime },
    bizCategoryMix: categoryMix(consult, repair, feedback, complain),
    dailyTraffic: { inbound, outbound, leaveMsg, valid, invalid, pending, consult, repair, feedback, complain },
    aiBrief: [
      { label: '智能客服接待量', value: String(aiRecv), unit: '通' },
      { label: '直接办结', value: String(aiFinish), unit: '通' },
      { label: '转人工', value: String(aiHand), unit: '通' },
      { label: '自助解决率', value: String(selfRate), unit: '%' },
      { label: '转人工率', value: String(handRate), unit: '%' }
    ],
    aiSummary: `${day}：呼入 ${inbound} 通（有效 ${valid} / 无效 ${invalid}），留言 ${leaveMsg} 条；智能客服接待 ${aiRecv} 通，直接办结 ${aiFinish} 通，正式交办 ${assign} 件（转人工率 ${handRate}%）；相关工单 ${ticketTotal} 件。热点诉求：水压偏低(18)、二次供水维修(11)、水费查询(9)。`,
    districts,
    callStatus: buildLocalCallStatus(0),
    ticketFlow: [
      { stage: '待签收', count: scaleInt(2, factor) },
      { stage: '已签收', count: scaleInt(3, factor) },
      { stage: '派工', count: scaleInt(4, factor) },
      { stage: '进场', count: scaleInt(3, factor) },
      { stage: '处理中', count: scaleInt(6, factor) },
      { stage: '处理完毕', count: scaleInt(2, factor) },
      { stage: '上报', count: scaleInt(2, factor) },
      { stage: '办结', count: scaleInt(11, factor) }
    ],
    ticketList: [
      { id: 'WH20261226018', type: '二次供水维修', title: '海湖新区香格里拉小区加压泵异响，住户报修', unit: '二次供水科', urgent: 'very', status: '处理中', from: '电话' },
      { id: 'WH20261226015', type: '水压偏低', title: '城西区西关大街夜间水压不足，申请排查', unit: '管网管理部', urgent: 'very', status: '进场', from: '12345' },
      { id: 'WH20261226012', type: '管道漏水', title: '城东区互助路人行道冒水，疑似主管渗漏', unit: '管网管理部', urgent: 'priority', status: '派工', from: '电话' },
      { id: 'WH20261226009', type: '水费查询', title: '城北区用户核对 12 月账单读数差异', unit: '客户服务部', urgent: 'normal', status: '已签收', from: '智能体' },
      { id: 'WH20261226006', type: '水质异味', title: '城南新区反映自来水有轻微氯味', unit: '水质检测中心', urgent: 'normal', status: '待签收', from: '电话' },
      { id: 'WH20261226003', type: '停水咨询', title: '经开区计划停水范围确认', unit: '城东营业所', urgent: 'normal', status: '办结', from: '智能体' }
    ],
    deptAssign: [
      { name: '管网管理部', assign: scaleInt(11, factor), ontime: scaleInt(9, factor), overtime: scaleInt(2, factor), finish: scaleInt(6, factor), sat: 96.2 },
      { name: '城东营业所', assign: scaleInt(6, factor), ontime: scaleInt(5, factor), overtime: 0, finish: scaleInt(4, factor), sat: 97.5 },
      { name: '城西营业所', assign: scaleInt(5, factor), ontime: scaleInt(5, factor), overtime: 0, finish: scaleInt(3, factor), sat: 98.1 },
      { name: '水质检测中心', assign: scaleInt(4, factor), ontime: scaleInt(3, factor), overtime: scaleInt(1, factor), finish: scaleInt(2, factor), sat: 94.0 },
      { name: '二次供水科', assign: scaleInt(3, factor), ontime: scaleInt(3, factor), overtime: 0, finish: scaleInt(2, factor), sat: 95.6 },
      { name: '客户服务部', assign: scaleInt(2, factor), ontime: scaleInt(2, factor), overtime: 0, finish: scaleInt(1, factor), sat: 100 }
    ],
    ticketException: [
      { label: '催办', value: scaleInt(4, factor) },
      { label: '重发', value: scaleInt(2, factor) },
      { label: '终止', value: scaleInt(1, factor) },
      { label: '未及时进场', value: scaleInt(2, factor) },
      { label: '超时', value: overtime },
      { label: '不合格', value: scaleInt(1, factor) },
      { label: '不满意', value: 1 },
      { label: '未做满意度', value: scaleInt(8, factor) },
      { label: '误判', value: scaleInt(1, factor) }
    ],
    govItems: [
      { id: 'g1', dept: '管网管理部', type: '业务报修', theme: '12345 转办：西关大街水压问题', ticketNo: 'WH20261226015', progress: '进场', remark: '12345' },
      { id: 'g2', dept: '水质检测中心', type: '信息反馈', theme: '市政府督办：城南新区水质异味核查', ticketNo: 'WH20261226006', progress: '待签收', remark: '市政府' }
    ],
    satSummary: { rate: satRate, unsat: 1, noSat: 8 },
    queryLogCount
  }
}

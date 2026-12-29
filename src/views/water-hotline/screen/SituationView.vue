<script setup>
import { computed, nextTick, onMounted, onBeforeUnmount, ref } from 'vue'
import '@/views/water-hotline/screen/styles/global.css'
import AppHeader from '@/views/water-hotline/screen/components/AppHeader.vue'
import PanelCard from '@/views/water-hotline/screen/components/PanelCard.vue'
import DistrictScene from '@/views/water-hotline/screen/components/DistrictScene.vue'
import { getWaterHotlineCallStatus, getWaterHotlineDashboard } from '@/api/callcenter/water-hotline-stats'

const emptyTraffic = () => ({ inbound: 0, valid: 0, invalid: 0, pending: 0, outbound: 0, leaveMsg: 0 })
const emptyCallStatus = () => ({
  total: 0,
  online: 0,
  idle: 0,
  talking: 0,
  wrap: 0,
  away: 0,
  waiting: 0,
  ringing: 0,
  entered: 0,
  answered: 0,
  abandoned: 0,
  timeout: 0,
  answerRate: 0,
  abandonRate: 0,
  avgWaitSeconds: 0,
  longestWaitSeconds: 0,
  inbound: 0,
  valid: 0,
  invalid: 0,
  outbound: 0,
  connectRate: 0
})
const emptyDistrict = () => ({
  name: '-',
  inbound: 0,
  tickets: 0,
  consult: 0,
  repair: 0,
  feedback: 0,
  complain: 0,
  open: 0,
  finished: 0,
  overtime: 0,
  late: 0
})

const loading = ref(false)
const topKpis = ref([])
const bizCategoryMix = ref([])
const dailyTraffic = ref(emptyTraffic())
const aiBrief = ref([])
const callStatus = ref(emptyCallStatus())
const districts = ref([])
const ticketFlow = ref([])
const ticketList = ref([])
const deptAssign = ref([])
const ticketException = ref([])
const govItems = ref([])
const aiSummary = ref('')
const queryLogCount = ref(0)
const ticketSummary = ref({ total: 0, assign: 0, open: 0, finished: 0, overtime: 0 })

function formatDay(d) {
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${day}`
}
const selectedDay = ref(formatDay(new Date()))
const viewingToday = computed(() => selectedDay.value === formatDay(new Date()))
const dayWord = computed(() => (viewingToday.value ? '今日' : '当日'))

const activeDistrict = ref(emptyDistrict())
const pinnedDistrict = ref(false)
const hoverDistrict = ref(null)
const sceneHovering = ref(false)
const shownDistrict = computed(() => hoverDistrict.value || activeDistrict.value)
const popupDistrict = computed(() => hoverDistrict.value || (pinnedDistrict.value ? activeDistrict.value : null))
const hubStage = ref(null)
const districtCard = ref(null)
const districtAnchor = ref({ x: 24, y: 24 })
const cardPoint = ref({ x: 24, y: 24 })
const districtPaused = computed(() => sceneHovering.value)
function districtFinishRate(d) {
  const tickets = Number(d?.tickets) || 0
  const finished = Number(d?.finished) || 0
  if (!tickets) return '0%'
  return `${Math.round((finished / tickets) * 100)}%`
}
const districtFacts = computed(() => {
  const d = popupDistrict.value || shownDistrict.value || emptyDistrict()
  return [
    { label: '诉求', value: d.inbound },
    { label: '交办', value: d.tickets },
    { label: '咨询', value: d.consult },
    { label: '报修', value: d.repair },
    { label: '反馈', value: d.feedback },
    { label: '投诉', value: d.complain },
    { label: '在办', value: d.open },
    { label: '办结', value: d.finished },
    { label: '完成率', value: districtFinishRate(d) },
    { label: '超时', value: d.overtime },
    { label: '未及时进场', value: d.late }
  ]
})
const shownKpis = computed(() => {
  const traffic = dailyTraffic.value
  const source = topKpis.value.length
    ? topKpis.value
    : [
        { id: 'inbound', label: `${dayWord.value}呼入`, value: traffic.inbound || 0, unit: '通', tone: 'cyan', delta: `有效 ${traffic.valid || 0} · 无效 ${traffic.invalid || 0}` },
        { id: 'ai', label: '智能体接待', value: aiRecv.value || 0, unit: '通', tone: 'ok', delta: `自助办结 ${aiFinish.value || 0} · 转人工 ${aiHand.value || 0}` },
        { id: 'ticket', label: `${dayWord.value}工单`, value: ticketSummary.value.total || 0, unit: '件', tone: 'warn', delta: `交办 ${ticketSummary.value.assign || 0} · 办结 ${ticketSummary.value.finished || 0}` },
        { id: 'open', label: '在办工单', value: ticketSummary.value.open || traffic.pending || 0, unit: '件', tone: 'warn', delta: `超时 ${ticketSummary.value.overtime || 0}` },
        { id: 'repair', label: '业务报修', value: traffic.repair || 0, unit: '通', tone: 'cyan', delta: '当日受理' },
        { id: 'sat', label: '满意率', value: '--', unit: '%', tone: 'ok', delta: '待回访' }
      ]
  if (viewingToday.value) return source
  return source.map((item) => ({ ...item, label: String(item.label || '').replace('今日', '当日') }))
})
const callTiles = computed(() => [
  { label: '在线坐席', value: callStatus.value.online, hint: `共 ${callStatus.value.total || 0} 人`, tone: '' },
  { label: '空闲', value: callStatus.value.idle, hint: '可接听', tone: 'is-ok' },
  { label: '通话中', value: callStatus.value.talking, hint: '正在通话', tone: 'is-live' },
  { label: '话后处理', value: callStatus.value.wrap, hint: '整理工单', tone: '' },
  { label: '当前排队', value: callStatus.value.waiting, hint: callStatus.value.waiting > 8 ? '需要关注' : '排队正常', tone: callStatus.value.waiting > 8 ? 'is-warn' : '' },
  { label: '振铃中', value: callStatus.value.ringing, hint: '正在呼叫', tone: '' }
])
const callFacts = computed(() => [
  { label: '接通率', value: `${Number(callStatus.value.connectRate || callStatus.value.answerRate || 0)}%` },
  { label: '放弃', value: callStatus.value.abandoned || 0 },
  { label: '超时未接', value: callStatus.value.timeout || 0 },
  { label: '平均等待', value: `${callStatus.value.avgWaitSeconds || 0}秒` },
  { label: '最长等待', value: `${callStatus.value.longestWaitSeconds || 0}秒` },
  { label: '有效来电', value: callStatus.value.valid || 0 }
])
const maxAssign = computed(() => Math.max(...deptAssign.value.map((d) => Number(d.assign) || 0), 1))
const categoryTotal = computed(() => bizCategoryMix.value.reduce((s, c) => s + Number(c.value || 0), 0) || 1)
const categoryArcs = computed(() => {
  let start = -Math.PI / 2
  const r = 42
  const cx = 56
  const cy = 56
  return bizCategoryMix.value.map((c) => {
    const angle = (Number(c.value || 0) / categoryTotal.value) * Math.PI * 2
    const end = start + angle
    const x1 = cx + r * Math.cos(start)
    const y1 = cy + r * Math.sin(start)
    const x2 = cx + r * Math.cos(end)
    const y2 = cy + r * Math.sin(end)
    const large = angle > Math.PI ? 1 : 0
    const d = `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2} Z`
    start = end
    return { ...c, d }
  })
})

const deptRows = computed(() =>
  [...deptAssign.value]
    .map((d) => ({
      ...d,
      ontimeRate: d.assign ? (d.ontime / d.assign) * 100 : 0
    }))
    .sort((a, b) => b.overtime - a.overtime || b.assign - a.assign)
)

const watchList = computed(() => {
  const urgent = ticketList.value
    .filter((t) => t.urgent === 'very' || t.urgent === 'priority')
    .map((t) => ({
      id: t.id,
      title: t.title,
      meta: `${t.type} · ${t.unit} · ${t.from}`,
      tag: t.urgent === 'priority' ? '优先工单' : '紧急工单',
      status: t.status,
      urgent: true
    }))
  const gov = govItems.value.map((g) => ({
    id: g.id,
    title: g.theme,
    meta: `${g.dept} · ${g.remark}`,
    tag: '市政府工单',
    status: g.progress,
    urgent: true
  }))
  return [...urgent, ...gov]
})

const liveTickets = computed(() =>
  ticketList.value.slice(0, 5).map((t) => ({
    id: t.id,
    title: t.title,
    meta: `${t.type || '-'} · ${t.unit || '-'}`,
    status: t.status || '在办',
    urgent: t.urgent === 'very'
  }))
)

const assignTotal = computed(() => Number(ticketSummary.value.total || 0) || deptAssign.value.reduce((s, d) => s + Number(d.assign || 0), 0))
const overtimeTotal = computed(() => Number(ticketSummary.value.overtime || 0) || deptAssign.value.reduce((s, d) => s + Number(d.overtime || 0), 0))
const finishTotal = computed(() => Number(ticketSummary.value.finished || 0))
const openTotal = computed(() => Number(ticketSummary.value.open || 0))
const watchCount = computed(() => watchList.value.length)

const trafficItems = computed(() => [
  { label: '有效', value: dailyTraffic.value.valid },
  { label: '无效', value: dailyTraffic.value.invalid },
  { label: '待定', value: dailyTraffic.value.pending },
  { label: '呼出', value: dailyTraffic.value.outbound },
  { label: '留言', value: dailyTraffic.value.leaveMsg }
])

const exceptionBars = computed(() => {
  const source = ticketException.value.length
    ? ticketException.value
    : [
        { label: '催办', value: 0 },
        { label: '超时', value: 0 },
        { label: '退回', value: 0 },
        { label: '升级', value: 0 }
      ]
  return source.slice(0, 6)
})
const maxException = computed(() => Math.max(...exceptionBars.value.map((x) => Number(x.value) || 0), 1))

const aiRecv = computed(() => {
  const hit = aiBrief.value.find((m) => String(m.label).includes('接待'))
  return Number(hit?.value || 0)
})
const aiFinish = computed(() => {
  const hit = aiBrief.value.find((m) => String(m.label).includes('直接办结'))
  return Number(hit?.value || 0)
})
const aiHand = computed(() => {
  const hit = aiBrief.value.find((m) => String(m.label) === '转人工')
  return Number(hit?.value || 0)
})

const aiHandRate = computed(() => {
  const hit = aiBrief.value.find((m) => String(m.label).includes('转人工率'))
  if (hit) return Number(hit.value || 0).toFixed(1)
  if (!aiRecv.value) return '0'
  return ((aiHand.value / aiRecv.value) * 100).toFixed(1)
})
const aiSelfRate = computed(() => {
  const hit = aiBrief.value.find((m) => String(m.label).includes('自助解决率'))
  if (hit) return Number(hit.value || 0).toFixed(1)
  if (!aiRecv.value) return '0'
  return ((aiFinish.value / aiRecv.value) * 100).toFixed(1)
})
const aiStats = computed(() => [
  { label: '接待', value: aiRecv.value, unit: '通' },
  { label: '派单', value: aiHand.value, unit: '通' },
  { label: '一次性解决率', value: aiSelfRate.value, unit: '%' },
  { label: '直接办结', value: aiFinish.value, unit: '通' },
  { label: '转人工率', value: aiHandRate.value, unit: '%' },
  { label: '自助查询', value: queryLogCount.value, unit: '次' }
])

const finishPct = computed(() => (aiRecv.value ? (aiFinish.value / aiRecv.value) * 100 : 0))

function placeDistrictCard() {
  nextTick(() => {
    const stage = hubStage.value
    const card = districtCard.value
    if (!stage || !card) return
    const gap = 10
    const sw = stage.clientWidth
    const sh = stage.clientHeight
    const cw = card.offsetWidth
    const ch = card.offsetHeight
    const ax = districtAnchor.value.x
    const ay = districtAnchor.value.y
    let left = ax + 18
    let top = ay - ch - 16
    if (left + cw > sw - gap) left = ax - cw - 18
    if (top < gap) top = ay + 16
    if (top + ch > sh - gap) top = sh - ch - gap
    left = Math.min(Math.max(left, gap), Math.max(gap, sw - cw - gap))
    top = Math.min(Math.max(top, gap), Math.max(gap, sh - ch - gap))
    cardPoint.value = { x: left, y: top }
  })
}

function rememberAnchor(payload) {
  if (Number.isFinite(payload?.x) && Number.isFinite(payload?.y)) {
    districtAnchor.value = { x: payload.x, y: payload.y }
  }
  placeDistrictCard()
}

function selectDistrict(d, point) {
  window.clearTimeout(leaveTimer)
  sceneHovering.value = false
  activeDistrict.value = d
  pinnedDistrict.value = true
  hoverDistrict.value = d
  rememberAnchor(point)
}

let closedAt = null
function releaseClosedHover(event) {
  if (!closedAt) return
  if (Math.hypot(event.clientX - closedAt.x, event.clientY - closedAt.y) > 8) closedAt = null
}
function closeDistrict(event) {
  closedAt = event?.clientX != null ? { x: event.clientX, y: event.clientY } : null
  window.clearTimeout(leaveTimer)
  pinnedDistrict.value = false
  sceneHovering.value = false
  hoverDistrict.value = null
}

function hoverDistrictAt(payload) {
  if (!payload?.district || pinnedDistrict.value || closedAt) return
  window.clearTimeout(leaveTimer)
  sceneHovering.value = true
  hoverDistrict.value = payload.district
  rememberAnchor(payload)
}

let leaveTimer
function leaveDistrict() {
  window.clearTimeout(leaveTimer)
  leaveTimer = window.setTimeout(() => {
    sceneHovering.value = false
    hoverDistrict.value = pinnedDistrict.value ? activeDistrict.value : null
  }, 80)
}

function rateText(n) {
  return Number(n || 0).toFixed(1)
}

function applyDashboard(payload) {
  if (!payload) return
  if (Array.isArray(payload.topKpis)) topKpis.value = payload.topKpis
  if (Array.isArray(payload.bizCategoryMix)) bizCategoryMix.value = payload.bizCategoryMix
  if (payload.dailyTraffic) dailyTraffic.value = payload.dailyTraffic
  if (Array.isArray(payload.aiBrief)) aiBrief.value = payload.aiBrief
  if (payload.callStatus) callStatus.value = { ...emptyCallStatus(), ...payload.callStatus }
  if (Array.isArray(payload.districts)) {
    districts.value = payload.districts
    const keep = pinnedDistrict.value
      ? payload.districts.find((item) => item.id === activeDistrict.value.id || item.name === activeDistrict.value.name)
      : null
    activeDistrict.value = keep || payload.districts[0] || emptyDistrict()
    if (pinnedDistrict.value && hoverDistrict.value) hoverDistrict.value = activeDistrict.value
  }
  if (Array.isArray(payload.ticketFlow)) ticketFlow.value = payload.ticketFlow
  if (Array.isArray(payload.ticketList)) ticketList.value = payload.ticketList
  if (Array.isArray(payload.deptAssign)) deptAssign.value = payload.deptAssign
  if (Array.isArray(payload.ticketException)) ticketException.value = payload.ticketException
  if (Array.isArray(payload.govItems)) govItems.value = payload.govItems
  if (payload.aiSummary) aiSummary.value = payload.aiSummary
  else aiSummary.value = ''
  if (payload.queryLogCount != null) queryLogCount.value = Number(payload.queryLogCount) || 0
  if (payload.ticketSummary) ticketSummary.value = { total: 0, assign: 0, open: 0, finished: 0, overtime: 0, ...payload.ticketSummary }
}

function changeDay(day) {
  if (!day || day === selectedDay.value) return
  selectedDay.value = day
  loadDashboard()
}

let dashboardSeq = 0

async function loadDashboard(silent = false) {
  const seq = ++dashboardSeq
  if (!silent) loading.value = true
  try {
    const { data } = await getWaterHotlineDashboard(selectedDay.value)
    if (seq === dashboardSeq) applyDashboard(data)
  } catch (error) {
    console.warn('热线大屏数据加载失败', error)
  } finally {
    if (seq === dashboardSeq) loading.value = false
  }
}

async function loadCallStatus() {
  try {
    const { data } = await getWaterHotlineCallStatus()
    if (data) callStatus.value = { ...emptyCallStatus(), ...data }
  } catch (error) {
    console.warn('话务状态加载失败', error)
  }
}

let timer
let statusTimer
onMounted(() => {
  loadDashboard()
  loadCallStatus()
  timer = window.setInterval(() => loadDashboard(true), 60_000)
  statusTimer = window.setInterval(loadCallStatus, 8_000)
})
onBeforeUnmount(() => {
  if (timer) window.clearInterval(timer)
  if (statusTimer) window.clearInterval(statusTimer)
  window.clearTimeout(leaveTimer)
})
</script>

<template>
  <div v-loading="loading" class="water-command dashboard-page">
    <div class="sweep" aria-hidden="true" />
    <AppHeader :day="selectedDay" @change-day="changeDay" />

    <main class="situation-main">
      <div class="kpi-row">
        <div v-for="item in shownKpis" :key="item.id" class="kpi" :class="`kpi--${item.tone}`">
          <div class="kpi__label">{{ item.label }}</div>
          <div class="kpi__value">
            <span class="kpi__num num">{{ item.value }}</span>
            <span class="kpi__unit">{{ item.unit }}</span>
          </div>
          <div class="kpi__delta">{{ item.delta }}</div>
        </div>
      </div>

      <div class="stage">
        <aside class="side side--left">
          <PanelCard title="话务洞察" class="side-card">
            <div class="side-body">
              <div class="side-top">
                <div class="traffic">
                  <div class="traffic__ring">
                    <svg viewBox="0 0 112 112" preserveAspectRatio="xMidYMid meet">
                      <circle cx="56" cy="56" r="42" fill="none" stroke="rgba(80,180,230,0.14)" stroke-width="11" />
                      <path v-for="c in categoryArcs" :key="c.name" :d="c.d" :fill="c.color" opacity="0.92" />
                      <circle cx="56" cy="56" r="27" fill="rgba(4,14,28,0.96)" />
                      <text x="56" y="52" text-anchor="middle" class="pie-main num">{{ dailyTraffic.inbound }}</text>
                      <text x="56" y="68" text-anchor="middle" class="pie-sub">{{ dayWord }}呼入</text>
                    </svg>
                  </div>
                  <ul class="traffic__legend">
                    <li v-for="c in bizCategoryMix" :key="c.name">
                      <i :style="{ background: c.color }" />
                      <span>{{ c.name }}</span>
                      <b class="num">{{ c.value }}%</b>
                    </li>
                  </ul>
                </div>

                <div class="metric-strip">
                  <div v-for="item in trafficItems" :key="item.label" class="metric-strip__item">
                    <b class="num">{{ item.value }}</b>
                    <em>{{ item.label }}</em>
                  </div>
                </div>
              </div>

              <div class="block block--grow">
                <div class="block__head">
                  <span>话务状态</span>
                  <em>实时</em>
                </div>
                <div class="call-grid">
                  <div v-for="item in callTiles" :key="item.label" class="call-tile" :class="item.tone">
                    <em>{{ item.label }}</em>
                    <b class="num">{{ item.value }}</b>
                    <span>{{ item.hint }}</span>
                  </div>
                </div>
                <div class="call-facts">
                  <div v-for="item in callFacts" :key="item.label">
                    <span>{{ item.label }}</span>
                    <b class="num">{{ item.value }}</b>
                  </div>
                </div>
              </div>
            </div>
          </PanelCard>
        </aside>

        <section class="hub">
          <header class="hub-head">
            <div class="hub-head__left">
              <span class="hub-mark" aria-hidden="true" />
              <h3>片区一张图</h3>
              <span class="hub-head__line" aria-hidden="true" />
            </div>
            <p>
              西宁市区天地图
            </p>
          </header>
          <div ref="hubStage" class="hub-stage" @pointerover.capture="releaseClosedHover" @mousemove.capture="releaseClosedHover">
            <DistrictScene
              :districts="districts"
              :active-id="pinnedDistrict ? activeDistrict.id : ''"
              :paused="districtPaused"
              @select="selectDistrict"
              @hover="hoverDistrictAt"
              @leave="leaveDistrict"
              @close="closeDistrict"
            />
            <div
              v-if="popupDistrict"
              ref="districtCard"
              class="district-card"
              :class="{ 'is-pinned': pinnedDistrict }"
              :style="{ left: `${cardPoint.x}px`, top: `${cardPoint.y}px` }"
            >
              <header>
                <strong>{{ popupDistrict.name }}</strong>
                <span>
                  片区明细
                  <button v-if="pinnedDistrict" type="button" class="district-card__close" aria-label="关闭" @click="closeDistrict">&times;</button>
                </span>
              </header>
              <div class="district-card__grid">
                <div v-for="item in districtFacts" :key="item.label">
                  <em>{{ item.label }}</em>
                  <b class="num">{{ item.value || 0 }}</b>
                </div>
              </div>
            </div>
          </div>
          <div class="hub-flow">
            <span class="hub-flow__label">工单状态</span>
            <div class="pipe">
              <i class="pipe-line" aria-hidden="true" />
              <div
                v-for="f in ticketFlow"
                :key="f.stage"
                class="pipe-node"
                :class="{ 'is-hot': f.stage === '处理中' }"
              >
                <i class="pipe-orb">
                  <b class="num">{{ f.count }}</b>
                </i>
                <span>{{ f.stage }}</span>
              </div>
            </div>
          </div>
        </section>

        <aside class="side side--right">
          <PanelCard title="工单处置" class="side-card">
            <div class="side-body">
              <div class="pulse pulse--ticket">
                <div class="pulse__item">
                  <em>工单</em>
                  <b class="num">{{ assignTotal }}</b>
                </div>
                <div class="pulse__item">
                  <em>在办</em>
                  <b class="num">{{ openTotal }}</b>
                </div>
                <div class="pulse__item">
                  <em>办结</em>
                  <b class="num">{{ finishTotal }}</b>
                </div>
                <div class="pulse__item" :class="{ 'is-warn': overtimeTotal > 0 }">
                  <em>超时</em>
                  <b class="num">{{ overtimeTotal }}</b>
                </div>
              </div>

              <div class="block block--mid">
                <div class="block__head">
                  <span>部门交办</span>
                  <em v-if="deptRows.length">及时率</em>
                </div>
                <div v-if="deptRows.length" class="dept-chart">
                  <div v-for="d in deptRows.slice(0, 7)" :key="d.name" class="dept-row" :class="{ 'is-late': d.overtime > 0 }">
                    <span class="dept-name" :title="d.name">{{ d.name }}</span>
                    <span class="dept-track">
                      <i :style="{ width: Math.max((d.assign / maxAssign) * 100, d.assign ? 6 : 0) + '%' }" />
                    </span>
                    <b class="num">{{ d.assign }}</b>
                    <em :class="{ 'is-bad': d.overtime > 0 }">{{ rateText(d.ontimeRate) }}%</em>
                  </div>
                </div>
                <div v-else class="calm-state calm-state--soft">
                  <strong>交办待产生</strong>
                  <span>有交办后自动展示对比</span>
                </div>
              </div>

              <div class="block block--grow">
                <div class="block__head">
                  <span>紧急 / 优先 / 市政府</span>
                </div>
                <div v-if="watchList.length" class="watch-list">
                  <div v-for="item in watchList" :key="item.id" class="watch-row is-danger">
                    <div class="watch-row__top">
                      <b>{{ item.title }}</b>
                      <span class="tag tag--info">{{ item.status }}</span>
                    </div>
                    <p>{{ item.tag }} · {{ item.meta }}</p>
                  </div>
                </div>
                <div v-else class="calm-state">
                  <i />
                  <strong>运行平稳</strong>
                  <span>暂无紧急或市政府工单</span>
                </div>
              </div>
            </div>
          </PanelCard>
        </aside>
      </div>

      <section class="footer-rail">
        <div class="rail-cell">
          <div class="rail-cell__title">
            <span class="hub-mark" />
            <span>智能体总结</span>
          </div>
          <p v-if="aiSummary" class="ai-sum">{{ aiSummary }}</p>
          <p v-else class="ai-sum ai-sum--muted">热线运行摘要将在此滚动展示</p>
        </div>
        <div class="rail-cell rail-cell--ai">
          <div class="rail-cell__title">
            <span class="hub-mark" />
            <span>智能体接派</span>
            <b class="num">{{ dayWord }}</b>
          </div>
          <div class="ai-stats">
            <div v-for="item in aiStats" :key="item.label">
              <em>{{ item.label }}</em>
              <b class="num">{{ item.value }}<small>{{ item.unit }}</small></b>
            </div>
          </div>
          <div class="ai-visual">
            <div class="ai-split" :style="{ '--finish': finishPct + '%' }">
              <i class="is-finish" />
              <i class="is-hand" />
            </div>
          </div>
        </div>
        <div class="rail-cell">
          <div class="rail-cell__title">
            <span class="hub-mark" />
            <span>再办与异常</span>
          </div>
          <div class="vbars">
            <div v-for="x in exceptionBars" :key="x.label" class="vbar">
              <b class="num">{{ x.value }}</b>
              <span class="vbar__track">
                <i :style="{ height: Math.max((Number(x.value) / maxException) * 100, Number(x.value) ? 8 : 3) + '%' }" />
              </span>
              <em>{{ x.label }}</em>
            </div>
          </div>
        </div>
      </section>
    </main>
  </div>
</template>

<style scoped>
.dashboard-page {
  display: flex;
  flex-direction: column;
  height: 100vh;
  width: 100%;
  overflow: hidden;
}

.sweep {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 16%;
  left: -18%;
  z-index: 4;
  pointer-events: none;
  background: linear-gradient(90deg, transparent, rgba(160, 230, 255, 0.08), transparent);
  animation: sweep 8s ease-in-out infinite;
}

@keyframes sweep {
  0% { transform: translateX(0); }
  100% { transform: translateX(700%); }
}

.situation-main {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-rows: auto minmax(0, 1fr) minmax(88px, 118px);
  gap: clamp(10px, 1.4vh, 14px);
  padding: 8px 16px 12px;
  overflow: hidden;
}

/* —— KPI —— */
.kpi-row {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 10px;
}

.kpi {
  position: relative;
  padding: 10px 14px 9px;
  border: 1px solid rgba(120, 200, 240, 0.28);
  background:
    linear-gradient(165deg, rgba(24, 78, 122, 0.5), rgba(5, 18, 36, 0.7));
  box-shadow: inset 0 1px 0 rgba(190, 240, 255, 0.22);
  overflow: hidden;
}

.kpi::before {
  content: '';
  position: absolute;
  left: 0;
  top: 18%;
  bottom: 18%;
  width: 2px;
  border-radius: 1px;
  background: linear-gradient(180deg, #9adfff, rgba(62, 200, 255, 0.15));
}

.kpi--warn::before { background: var(--warn); }
.kpi--ok::before { background: var(--ok); }

.kpi__label {
  font-size: 12px;
  color: var(--muted);
  letter-spacing: 0.08em;
}

.kpi__value {
  margin-top: 2px;
  display: flex;
  align-items: baseline;
  gap: 4px;
}

.kpi__num {
  font-size: 30px;
  font-weight: 700;
  line-height: 1.05;
  color: #ffffff;
  text-shadow: 0 0 16px rgba(120, 220, 255, 0.28);
}

.kpi--warn .kpi__num { color: #ffe9b0; }

.kpi__unit {
  font-size: 12px;
  color: var(--accent);
}

.kpi__delta {
  margin-top: 1px;
  font-size: 11px;
  color: var(--accent-2);
}

.kpi--warn .kpi__delta { color: var(--warn); }

/* —— Stage：左 / 中 / 右 —— */
.stage {
  min-height: 0;
  display: grid;
  grid-template-columns: minmax(280px, 0.88fr) minmax(0, 1.55fr) minmax(280px, 0.92fr);
  gap: 12px;
  overflow: hidden;
}

.side {
  min-width: 0;
  min-height: 0;
  height: 100%;
}

.side-card {
  height: 100%;
}

.side :deep(.panel-card) {
  height: 100%;
  border-color: rgba(130, 210, 245, 0.46);
  background:
    linear-gradient(180deg, rgba(12, 42, 70, 0.72), rgba(3, 12, 24, 0.86));
  box-shadow:
    inset 0 1px 0 rgba(196, 236, 255, 0.34),
    inset 0 -1px 0 rgba(110, 190, 230, 0.28),
    inset 0 0 20px rgba(20, 90, 150, 0.12);
}

.side :deep(.panel-card)::after {
  content: '';
  position: absolute;
  left: 12%;
  right: 12%;
  bottom: 0;
  height: 1px;
  background: linear-gradient(90deg, transparent, rgba(185, 243, 255, 0.7), transparent);
  z-index: 4;
  pointer-events: none;
}

.side :deep(.panel-card__head) {
  flex-shrink: 0;
  padding-bottom: 6px;
  border-bottom: 1px solid rgba(110, 190, 230, 0.18);
}

.side :deep(.panel-card__body) {
  display: flex;
  flex-direction: column;
  flex: 1 1 0;
  min-height: 0;
  padding: 8px 12px 10px;
  overflow: hidden;
}

.side-body {
  flex: 1 1 0;
  min-height: 0;
  height: 100%;
  display: flex;
  flex-direction: column;
  gap: clamp(8px, 1.2vh, 10px);
  overflow: hidden;
}

/* 上半区按面板高度占比伸缩，缩小窗口时跟着压，不顶死下方 */
.side-top,
.side .block {
  min-height: 0;
  padding: 8px 8px 7px;
  border: 1px solid rgba(110, 190, 230, 0.24);
  background: rgba(3, 14, 28, 0.42);
  box-shadow: inset 0 1px 0 rgba(170, 220, 245, 0.08);
}

.side-top {
  flex: 0 1 38%;
  max-height: 42%;
  display: flex;
  flex-direction: column;
  gap: clamp(6px, 1vh, 8px);
  overflow: hidden;
}

.traffic {
  flex: 1 1 0;
  min-height: 0;
  display: flex;
  align-items: center;
  gap: clamp(8px, 1.2vw, 12px);
  overflow: hidden;
}

.traffic__ring {
  height: 100%;
  max-height: 108px;
  width: auto;
  aspect-ratio: 1;
  max-width: 42%;
  flex: 0 1 auto;
}

.traffic__ring svg {
  width: 100%;
  height: 100%;
  display: block;
}

.pie-main {
  fill: #e8f6ff;
  font-size: 17px;
  font-weight: 700;
  font-family: var(--font-num);
}

.pie-sub {
  fill: #7ea3bd;
  font-size: 9px;
}

.traffic__legend {
  list-style: none;
  margin: 0;
  padding: 0;
  flex: 1;
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: clamp(3px, 0.7vh, 6px);
  overflow: hidden;
}

.traffic__legend li {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: clamp(11px, 1.05vh, 12px);
  line-height: 1.2;
}

.traffic__legend i {
  width: 7px;
  height: 7px;
  flex-shrink: 0;
  border-radius: 1px;
}

.traffic__legend span {
  flex: 1;
  min-width: 0;
  color: var(--muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.traffic__legend b {
  color: #e8f6ff;
  font-size: inherit;
}

.metric-strip {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 4px;
  flex: 0 0 auto;
  padding: clamp(4px, 0.8vh, 7px) 6px;
  border: 1px solid rgba(80, 180, 230, 0.12);
  background: rgba(4, 18, 34, 0.45);
}

.metric-strip__item {
  text-align: center;
  min-width: 0;
}

.metric-strip__item b {
  display: block;
  font-size: clamp(13px, 1.6vh, 16px);
  line-height: 1.1;
  color: #ffffff;
}

.metric-strip__item em {
  display: block;
  margin-top: 1px;
  font-style: normal;
  font-size: clamp(10px, 1.1vh, 11px);
  color: var(--muted);
}

.block {
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
  overflow: hidden;
}

.block--mid {
  flex: 1.05 1 0;
  min-height: 0;
}

.block--grow {
  flex: 1.25 1 0;
  min-height: 0;
}

.side--left .block--grow {
  overflow: hidden;
}

.block__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-shrink: 0;
  padding: 0 0 6px 8px;
  border-left: 2px solid rgba(90, 210, 255, 0.55);
  border-bottom: 1px solid rgba(110, 190, 230, 0.16);
  font-size: 12px;
  letter-spacing: 0.12em;
  color: #9ec8de;
}

.block__head em {
  font-style: normal;
  font-size: 11px;
  letter-spacing: 0.04em;
  color: var(--muted);
}

.call-grid {
  flex: 1 1 auto;
  min-height: 0;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
}

.call-tile {
  min-width: 0;
  min-height: 0;
  padding: clamp(4px, 0.7vh, 7px) 6px;
  border: 1px solid rgba(90, 180, 220, 0.2);
  background: linear-gradient(180deg, rgba(16, 52, 82, 0.55), rgba(4, 16, 30, 0.4));
}

.call-tile em,
.call-tile span {
  display: block;
  font-style: normal;
  font-size: 11px;
  color: #9ec8de;
  letter-spacing: 0.04em;
}

.call-tile b {
  display: block;
  margin: 2px 0 1px;
  font-size: clamp(16px, 2.1vh, 22px);
  line-height: 1.05;
  color: #fff;
}

.call-tile.is-ok b { color: #8ef0c8; }
.call-tile.is-live b { color: #8ae7ff; }
.call-tile.is-warn b { color: #ffe9b0; }

.call-facts {
  flex: 0 0 auto;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px 8px;
  margin-top: 6px;
  padding-top: 6px;
  border-top: 1px solid rgba(110, 190, 230, 0.16);
}

.call-facts div {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  padding-bottom: 4px;
  border-bottom: 1px solid rgba(80, 160, 200, 0.14);
  font-size: 12px;
  color: #9ec8de;
}

.call-facts b {
  color: #eef8ff;
}

.intent-list,
.dept-chart,
.watch-list {
  flex: 1 1 0;
  min-width: 0;
  min-height: 0;
  overflow-x: hidden;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-bottom: 2px;
  scrollbar-width: none;
}

.intent-list::-webkit-scrollbar,
.dept-chart::-webkit-scrollbar,
.watch-list::-webkit-scrollbar {
  width: 0;
  height: 0;
}

.intent-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.intent-rank {
  width: 18px;
  height: 18px;
  display: grid;
  place-items: center;
  font-size: 11px;
  color: var(--accent);
  background: rgba(62, 200, 255, 0.12);
  flex-shrink: 0;
}

.intent-rank[data-top='true'] {
  color: #1a2a38;
  background: linear-gradient(135deg, #f0d7a2, #c9a15b);
}

.intent-main { flex: 1; min-width: 0; }

.intent-main__top {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  font-size: 12px;
  color: var(--muted);
  margin-bottom: 3px;
}

.intent-main__top b { color: var(--text); }

.intent-bar {
  display: block;
  height: 6px;
  border-radius: 3px;
  background: rgba(80, 180, 230, 0.12);
  overflow: hidden;
}

.intent-bar b {
  display: block;
  height: 100%;
  border-radius: 3px;
  background: linear-gradient(90deg, #3ec8ff, #5eead4);
}

.pulse {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: clamp(6px, 0.8vh, 8px);
  flex: 0 0 auto;
}

.pulse--ticket {
  grid-template-columns: repeat(4, 1fr);
  padding: 8px;
  border: 1px solid rgba(110, 190, 230, 0.24);
  background: rgba(3, 14, 28, 0.42);
}

.pulse__item {
  padding: clamp(5px, 0.9vh, 8px) 6px;
  text-align: center;
  border: 1px solid rgba(80, 180, 230, 0.14);
  background: rgba(4, 18, 34, 0.5);
}

.pulse__item em {
  display: block;
  font-style: normal;
  font-size: clamp(10px, 1.1vh, 11px);
  color: var(--muted);
  letter-spacing: 0.08em;
}

.pulse__item b {
  display: block;
  margin-top: 2px;
  font-size: clamp(16px, 2.2vh, 22px);
  line-height: 1.1;
  color: #ffffff;
}

.pulse__item.is-warn b { color: #ffe9b0; }
.pulse__item.is-danger b { color: #ffb0ba; }

.dept-row {
  display: grid;
  grid-template-columns: minmax(0, 78px) minmax(0, 1fr) 22px 44px;
  align-items: center;
  gap: 6px;
  min-width: 0;
  min-height: 24px;
  padding: 3px 2px 4px;
  border-bottom: 1px solid rgba(90, 160, 200, 0.12);
}

.dept-row:last-child {
  border-bottom: 0;
}

.dept-name {
  font-size: 12px;
  color: #d7ecf8;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.dept-track {
  height: 7px;
  border-radius: 4px;
  background: rgba(80, 180, 230, 0.12);
  overflow: hidden;
}

.dept-track i {
  display: block;
  height: 100%;
  border-radius: 4px;
  background: linear-gradient(90deg, #1a6f9c, #7ae7ff);
}

.dept-row.is-late .dept-track i {
  background: linear-gradient(90deg, #8a4a12, #f0b429);
}

.dept-row > b {
  font-size: 12px;
  text-align: right;
}

.dept-row > em {
  font-style: normal;
  font-size: 12px;
  color: var(--accent-2);
  text-align: right;
}

.is-bad { color: var(--danger) !important; }

.watch-row {
  min-width: 0;
  padding: 7px 9px;
  border: 1px solid rgba(80, 180, 230, 0.14);
  border-left-width: 2px;
  background: rgba(4, 16, 32, 0.35);
}

.watch-row.is-danger {
  border-color: rgba(255, 107, 122, 0.4);
  background: rgba(70, 16, 26, 0.28);
}

.watch-row__top {
  display: flex;
  align-items: center;
  gap: 6px;
}

.watch-row b {
  flex: 1;
  min-width: 0;
  font-size: 12px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.watch-row p {
  margin: 2px 0 0;
  font-size: 11px;
  color: var(--muted);
}

.calm-state {
  flex: 1 1 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  color: var(--muted);
  overflow: hidden;
}

.calm-state i {
  width: 28px;
  height: 28px;
  margin-bottom: 4px;
  border-radius: 50%;
  border: 1px solid rgba(61, 220, 151, 0.35);
  background:
    radial-gradient(circle at 40% 35%, rgba(160, 255, 210, 0.35), transparent 45%),
    rgba(16, 70, 52, 0.45);
  box-shadow: 0 0 14px rgba(61, 220, 151, 0.18);
}

.calm-state strong {
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0.12em;
  color: #c8e8d8;
}

.calm-state span {
  font-size: 11px;
  letter-spacing: 0.04em;
}

.calm-state--soft strong {
  color: #9ec8de;
}

.calm-state--soft span {
  opacity: 0.85;
}

/* —— Hub —— */
.hub {
  min-height: 0;
  height: 100%;
  display: flex;
  flex-direction: column;
  position: relative;
  overflow: hidden;
  border: 1px solid rgba(90, 160, 200, 0.28);
  background:
    radial-gradient(ellipse 70% 52% at 50% 52%, rgba(18, 70, 110, 0.28), transparent 72%),
    radial-gradient(ellipse 40% 24% at 50% 0%, rgba(50, 120, 170, 0.1), transparent 70%),
    linear-gradient(165deg, rgba(10, 36, 62, 0.88) 0%, rgba(5, 18, 36, 0.78) 48%, rgba(2, 10, 22, 0.94) 100%);
  box-shadow:
    inset 0 1px 0 rgba(160, 210, 240, 0.12),
    inset 0 0 24px rgba(12, 50, 90, 0.22);
}

.hub::before {
  content: '';
  position: absolute;
  top: 0;
  left: 14%;
  right: 14%;
  height: 1px;
  z-index: 5;
  background: linear-gradient(90deg, transparent, rgba(140, 210, 240, 0.45), transparent);
}

.hub-head {
  position: relative;
  z-index: 4;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 11px 16px 8px;
}

.hub-head__left {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  flex: 1;
}

.hub-mark {
  width: 7px;
  height: 7px;
  flex-shrink: 0;
  border-radius: 1px;
  background: linear-gradient(135deg, #f0d7a2, #c9a15b);
  box-shadow: 0 0 8px rgba(228, 194, 122, 0.45);
  transform: rotate(45deg);
}

.hub-head h3 {
  margin: 0;
  font-size: 15px;
  letter-spacing: 0.14em;
  font-weight: 600;
  color: #f5f9fc;
  white-space: nowrap;
}

.hub-head__line {
  flex: 1;
  height: 1px;
  min-width: 24px;
  background: linear-gradient(90deg, rgba(62, 200, 255, 0.4), transparent 90%);
}

.hub-head p {
  margin: 0;
  font-size: 12px;
  color: #d8c08a;
  letter-spacing: 0.04em;
  white-space: nowrap;
  flex-shrink: 0;
}

.hub-head p b {
  color: #ffe9b0;
  font-weight: 700;
}

.hub-stage {
  position: relative;
  flex: 1;
  min-height: 0;
  display: flex;
  overflow: hidden;
}

.hub-stage .district-scene {
  position: relative;
  z-index: 1;
  flex: 1;
  min-height: 0;
  width: 100%;
  height: 100%;
}

.district-card {
  position: absolute;
  z-index: 30;
  width: 330px;
  max-width: calc(100% - 20px);
  max-height: calc(100% - 20px);
  overflow-y: auto;
  padding: 8px 10px 10px;
  border: 1px solid rgba(110, 180, 214, 0.36);
  line-height: 1.3;
  background: #071828;
  box-shadow: 0 14px 32px rgba(0, 0, 0, 0.45), inset 0 1px 0 rgba(190, 235, 255, 0.12);
  pointer-events: none;
  isolation: isolate;
  transform: translateZ(0);
}

.district-card header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-height: 20px;
  margin-bottom: 6px;
}

.district-card header strong {
  font-size: 15px;
  letter-spacing: 0.08em;
  color: #f4fbff;
}

.district-card header span {
  display: inline-flex;
  align-items: center;
  font-size: 11px;
  color: #d8c08a;
}

.district-card.is-pinned {
  pointer-events: auto;
}

.district-card__close {
  margin-left: 6px;
  padding: 0 2px;
  border: 0;
  background: transparent;
  color: #c5e4f4 !important;
  font-size: 18px !important;
  line-height: 1;
  pointer-events: auto;
}

.district-card__close:hover {
  color: #fff !important;
}

.district-card__grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 4px;
}

.district-card__grid div:last-child {
  grid-column: span 2;
}

.district-card__grid div {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 4px;
  padding: 3px 7px;
  white-space: nowrap;
  background: #0c2c46;
  border: 1px solid rgba(90, 170, 210, 0.22);
}

.district-card__grid em {
  font-style: normal;
  font-size: 12px;
  color: #c5e4f4;
}

.district-card__grid b {
  font-size: 14px;
  color: #fff;
}

.hub-flow {
  position: relative;
  z-index: 4;
  flex-shrink: 0;
  display: grid;
  grid-template-columns: 28px minmax(0, 1fr);
  align-items: center;
  gap: 8px;
  padding: 8px 12px 12px;
  border-top: 1px solid rgba(120, 200, 240, 0.26);
  background: linear-gradient(180deg, rgba(12, 48, 78, 0.55), rgba(4, 16, 32, 0.82));
}

.hub-flow__label {
  writing-mode: vertical-rl;
  letter-spacing: 0.2em;
  font-size: 12px;
  color: var(--muted);
}

.pipe {
  position: relative;
  height: 52px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 4px;
}

.pipe-line {
  position: absolute;
  left: 6%;
  right: 6%;
  top: 34%;
  height: 1px;
  background: rgba(160, 190, 210, 0.35);
}

.pipe-node {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  min-width: 0;
}

.pipe-orb {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  border: 1px solid rgba(170, 210, 235, 0.4);
  background: rgba(8, 24, 42, 0.95);
}

.pipe-orb b {
  font-size: 12px;
  font-weight: 700;
  color: #ffffff;
}

.pipe-node span {
  font-size: 11px;
  color: var(--muted);
  white-space: nowrap;
}

.pipe-node.is-hot .pipe-orb {
  border-color: #ffffff;
  border-width: 2px;
  background: rgba(20, 52, 80, 0.98);
  box-shadow: 0 0 12px rgba(120, 220, 255, 0.35);
}

.pipe-node.is-hot span {
  color: #ffffff;
  font-weight: 600;
}

/* —— Footer rail：一条整带 —— */
.footer-rail {
  min-height: 0;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0;
  border: 1px solid rgba(110, 180, 214, 0.24);
  background:
    linear-gradient(180deg, rgba(10, 36, 60, 0.55), rgba(3, 12, 24, 0.72));
  box-shadow: inset 0 1px 0 rgba(180, 220, 240, 0.1);
  overflow: hidden;
}

.rail-cell {
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 10px 14px 12px;
}

.rail-cell + .rail-cell {
  border-left: 1px solid rgba(90, 170, 210, 0.16);
}

.rail-cell__title {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0.12em;
  color: #e8f2f8;
}

.rail-cell__title b {
  margin-left: auto;
  font-size: 11px;
  font-weight: 500;
  letter-spacing: 0.02em;
  color: var(--muted);
}

.ai-sum {
  margin: 0;
  flex: 1;
  min-height: 0;
  color: #d7f3ff;
  font-size: 13px;
  line-height: 1.55;
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.ai-sum--muted {
  color: var(--muted);
  opacity: 0.7;
}

.ai-stats {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 4px;
}

.ai-stats div {
  min-width: 0;
}

.ai-stats em {
  display: block;
  overflow: hidden;
  font-style: normal;
  font-size: 10px;
  color: #9ec8de;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.ai-stats b {
  display: block;
  font-size: 14px;
  line-height: 1.15;
  color: #fff;
}

.ai-stats small {
  margin-left: 1px;
  font-size: 10px;
  color: #9ec8de;
}

.ai-visual {
  flex: 0 0 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
  justify-content: center;
}

.ai-split {
  display: flex;
  height: 8px;
  border-radius: 4px;
  overflow: hidden;
  background: rgba(4, 16, 32, 0.45);
}

.ai-split .is-finish {
  width: var(--finish);
  background: linear-gradient(90deg, #1a8f86, #5eead4);
  box-shadow: 0 0 10px rgba(94, 234, 212, 0.4);
}

.ai-split .is-hand {
  flex: 1;
  background: linear-gradient(90deg, #f0b429, #ff8a4c);
}

.ai-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 14px;
  margin-top: 8px;
  font-size: 12px;
  color: var(--muted);
}

.ai-legend span {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.ai-legend i {
  width: 9px;
  height: 9px;
  border-radius: 2px;
}

.ai-legend .is-finish { background: #5eead4; }
.ai-legend .is-hand { background: #f0b429; }

.vbars {
  flex: 1;
  min-width: 0;
  min-height: 0;
  display: flex;
  align-items: flex-end;
  gap: 8px;
  padding-top: 2px;
}

.vbar {
  flex: 1;
  min-width: 0;
  height: 100%;
  max-height: 78px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  gap: 3px;
}

.vbar b {
  font-size: 12px;
  line-height: 1;
}

.vbar__track {
  width: 14px;
  flex: 1;
  min-height: 20px;
  display: flex;
  align-items: flex-end;
  background: rgba(80, 180, 230, 0.08);
  border-radius: 3px;
}

.vbar__track i {
  display: block;
  width: 100%;
  min-height: 3px;
  border-radius: 3px;
  background: linear-gradient(180deg, #ffb15a, rgba(255, 107, 122, 0.35));
}

.vbar em {
  font-style: normal;
  font-size: 11px;
  color: var(--muted);
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>

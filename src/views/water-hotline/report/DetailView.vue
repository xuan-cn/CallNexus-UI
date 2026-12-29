<template>
  <div class="report-formal" v-if="catalog">
    <section class="toolbar-card">
      <div class="toolbar">
        <div class="title-block">
          <div class="title-row">
            <h2>{{ catalog.name }}</h2>
            <el-tag size="small" effect="light" type="primary">{{ catalog.category || '统计报表' }}</el-tag>
            <el-tag v-if="sheetLoading" size="small" effect="plain" type="warning">明细加载中</el-tag>
          </div>
          <p v-if="isWorkStats">{{ periodLabel }} · {{ sections.length }} 张统计表</p>
          <p v-else>{{ periodLabel }} · {{ sheetRows.length }} 行</p>
        </div>
        <div class="filters">
          <el-radio-group v-model="period" size="small" @change="onPeriodChange">
            <el-radio-button value="day">日报</el-radio-button>
            <el-radio-button value="week">周报</el-radio-button>
            <el-radio-button value="month">月报</el-radio-button>
          </el-radio-group>
          <el-date-picker
            v-model="dateRange"
            type="daterange"
            size="small"
            value-format="YYYY-MM-DD"
            range-separator="至"
            start-placeholder="开始"
            end-placeholder="结束"
            style="width: 240px"
            @change="loadData"
          />
          <el-button size="small" :loading="summaryLoading || sheetLoading" @click="loadData">刷新</el-button>
          <el-button type="primary" size="small" :loading="exporting" @click="handleExport">
            导出 Excel
          </el-button>
        </div>
      </div>
    </section>

    <div v-loading="summaryLoading" class="kpi-strip">
      <div
        v-for="(k, i) in kpis"
        :key="k.key"
        class="kpi-card"
        :class="{ on: activeMetric === k.key }"
        :style="{ '--tone': kpiTones[i % kpiTones.length], '--tone-soft': kpiSoft[i % kpiSoft.length] }"
        @click="onKpiClick(k)"
      >
        <div class="kpi-card__head">
          <span class="kpi-card__name">{{ k.name }}</span>
          <button
            v-if="activeMetric === k.key"
            type="button"
            class="kpi-card__go"
            title="查看明细"
            @click.stop="goBizPage({ metric: k.key })"
          >
            <el-icon><Right /></el-icon>
          </button>
          <span v-else class="kpi-card__icon">
            <el-icon><component :is="kpiIcons[i % kpiIcons.length]" /></el-icon>
          </span>
        </div>
        <div class="kpi-card__body">
          <div class="kpi-card__value">
            {{ formatVal(k.current, k.unit) }}
            <small v-if="showUnit(k.current, k.unit)">{{ k.unit }}</small>
          </div>
          <div class="kpi-card__cmp">
            <span :class="deltaClass(k.yoyDelta)">同 {{ fmtDelta(k.yoyDelta) }}</span>
            <span :class="deltaClass(k.momDelta)">环 {{ fmtDelta(k.momDelta) }}</span>
          </div>
        </div>
      </div>
    </div>

    <section v-if="aiSummary || summaryLoading" class="ai-summary-card" v-loading="summaryLoading && !aiSummary">
      <div class="ai-summary-card__head">
        <strong>AI智能体总结</strong>
        <el-tag size="small" effect="plain" type="primary">区间自动生成</el-tag>
      </div>
      <p class="ai-summary-card__body">{{ aiSummary || '正在生成…' }}</p>
    </section>

    <WorkStatsSections v-if="isWorkStats" ref="workStatsRef" :sections="sections" :loading="sheetLoading" :range="loadedRange" />

    <el-card v-if="!isWorkStats" shadow="never" class="trend-card" v-loading="summaryLoading">
      <template #header>
        <div class="sheet-head">
          <div>
            <h3>趋势对照</h3>
            <p class="sheet-sub">本期 / 同比 / 环比 · 按日</p>
          </div>
          <el-tag size="small" effect="plain">{{ trendMetricLabel }}</el-tag>
        </div>
      </template>
      <div ref="chartRef" class="trend-chart" />
      <el-empty v-if="!summaryLoading && !trendPoints.length" description="暂无趋势数据" :image-size="72" />
    </el-card>

    <el-card v-if="reportId === 'flow'" shadow="never" class="trend-card category-card" v-loading="sheetLoading">
      <template #header>
        <div class="sheet-head">
          <div>
            <h3>工单类型分布</h3>
            <p class="sheet-sub">按工单类型汇总咨询工单、流转工单</p>
          </div>
          <el-tag size="small" effect="plain">{{ categoryChartItems.length }} 类</el-tag>
        </div>
      </template>
      <div ref="categoryChartRef" class="trend-chart category-chart" />
      <el-empty v-if="!sheetLoading && !categoryChartItems.length" description="暂无类型数据" :image-size="72" />
    </el-card>

    <el-card v-if="!isWorkStats" shadow="never" class="sheet-card" v-loading="sheetLoading">
      <template #header>
        <div class="sheet-head">
          <div>
            <h3>{{ sheetTitle }}</h3>
            <p v-if="sheetLoading" class="sheet-sub">正在拉取明细（含年累计），上方指标可先看</p>
          </div>
          <el-tag size="small" effect="light" type="primary">共 {{ sheetRows.length }} 行</el-tag>
        </div>
      </template>

      <el-table
        :data="sheetRows"
        size="small"
        border
        height="calc(100vh - 480px)"
        :row-class-name="rowClassName"
        :empty-text="sheetLoading ? '明细加载中…' : '暂无数据'"
        class="report-table"
        @row-dblclick="onSheetRowClick"
      >
        <el-table-column
          v-for="col in sheetColumns"
          :key="col.prop"
          :prop="col.prop"
          :label="col.label"
          :min-width="col.width || 90"
          :fixed="isFixedCol(col.prop) ? 'left' : undefined"
          show-overflow-tooltip
          align="center"
          :header-align="'center'"
          :class-name="isDimCol(col.prop) ? 'is-dim-col' : 'is-num-col'"
        />
      </el-table>
      <p class="sheet-hint">单击指标卡切换趋势；点箭头或双击明细行进入业务页</p>
    </el-card>

    <section class="compare-panel" v-loading="summaryLoading">
      <header class="compare-panel__head">
        <div>
          <h3>期间对比</h3>
          <p>全部指标 · 本期 / 同比 / 环比</p>
        </div>
      </header>
      <div class="compare-panel__body">
        <el-table :data="kpis" size="small" class="compare-table" empty-text="暂无对比数据">
          <el-table-column prop="name" label="指标" min-width="128" />
          <el-table-column label="本期" min-width="108" align="right">
            <template #default="{ row }">
              <strong class="cmp-cur">{{ formatVal(row.current, row.unit) }}</strong>
              <small v-if="showUnit(row.current, row.unit)" class="cmp-unit">{{ row.unit || '' }}</small>
            </template>
          </el-table-column>
          <el-table-column label="同比期" min-width="100" align="right">
            <template #default="{ row }">
              <span class="cmp-base">{{ formatVal(row.yoyValue, row.unit) }}</span>
              <small v-if="showUnit(row.yoyValue, row.unit)" class="cmp-unit">{{ row.unit || '' }}</small>
            </template>
          </el-table-column>
          <el-table-column label="同比" min-width="92" align="right">
            <template #default="{ row }">
              <span class="cmp-delta" :class="deltaClass(row.yoyDelta)">{{ fmtDelta(row.yoyDelta) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="环比期" min-width="100" align="right">
            <template #default="{ row }">
              <span class="cmp-base">{{ formatVal(row.momValue, row.unit) }}</span>
              <small v-if="showUnit(row.momValue, row.unit)" class="cmp-unit">{{ row.unit || '' }}</small>
            </template>
          </el-table-column>
          <el-table-column label="环比" min-width="92" align="right">
            <template #default="{ row }">
              <span class="cmp-delta" :class="deltaClass(row.momDelta)">{{ fmtDelta(row.momDelta) }}</span>
            </template>
          </el-table-column>
        </el-table>
      </div>
    </section>

  </div>
  <el-empty v-else description="未找到该报表" />
</template>

<script setup name="ReportDetail">
import {
  DataLine,
  Phone,
  Headset,
  Document,
  Warning,
  CircleCheck,
  TrendCharts,
  ChatDotRound,
  Right
} from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import * as echarts from 'echarts'
import FileSaver from 'file-saver'
import { reportCatalog, metricDefs } from './catalog.js'
import { getWaterHotlineReport, exportWaterHotlineReport } from '@/api/callcenter/water-hotline-stats'
import { blobValidate } from '@/utils/callnexus'
import WorkStatsSections from './WorkStatsSections.vue'

const route = useRoute()
const router = useRouter()

const KNOWN_REPORT_IDS = new Set(reportCatalog.map((r) => r.id))

const reportId = computed(() => {
  const fromQuery = route.query.reportId
  if (typeof fromQuery === 'string' && fromQuery) return fromQuery
  if (route.meta.reportId) return route.meta.reportId
  if (route.params.type && KNOWN_REPORT_IDS.has(String(route.params.type))) {
    return String(route.params.type)
  }
  const parts = String(route.path || '')
    .split('/')
    .filter(Boolean)
  for (let i = parts.length - 1; i >= 0; i--) {
    if (KNOWN_REPORT_IDS.has(parts[i])) return parts[i]
  }
  const idx = parts.lastIndexOf('report')
  if (idx >= 0 && parts[idx + 1] && KNOWN_REPORT_IDS.has(parts[idx + 1])) {
    return parts[idx + 1]
  }
  return undefined
})
const catalog = computed(() => reportCatalog.find((r) => r.id === reportId.value))
const isWorkStats = computed(() => reportId.value === 'workstats')
const workStatsRef = ref(null)
const sections = ref([])
const loadedRange = ref([])

const summaryLoading = ref(false)
const sheetLoading = ref(false)
/** 需要年累计明细的报表：先 lite 出指标，再拉全量表格 */
const HEAVY_SHEET_IDS = new Set(['traffic', 'detail', 'ticket'])
let loadSeq = 0
/** @type {AbortController | null} */
let loadAbort = null
const exporting = ref(false)
const liveSheet = ref(null)
const kpis = ref([])
const trendPoints = ref([])
const aiSummary = ref('')
const activeMetric = ref('')
const period = ref('month')
const dateRange = ref([])
const chartRef = ref(null)
let chartInst = null
const categoryChartRef = ref(null)
let categoryChartInst = null
const FLOW_CATEGORY_ORDER = ['业务咨询', '信息反馈', '业务报修', '业务投诉']

const sheet = computed(() => liveSheet.value)
const sheetTitle = computed(() => sheet.value?.title || catalog.value?.name || '报表')
const sheetColumns = computed(() => sheet.value?.columns || [])
const sheetRows = computed(() => sheet.value?.rows || [])
const categoryChartItems = computed(() => {
  if (reportId.value !== 'flow') return []
  const grouped = new Map()
  for (const row of sheetRows.value) {
    if (!row || row.rowType === 'subtotal') continue
    const name = String(row.bizCategory || '').trim()
    if (!name || name === '合计') continue
    const current = grouped.get(name) || { name, consult: 0, flow: 0 }
    current.consult += Number(row.consult) || 0
    current.flow += Number(row.flow) || 0
    grouped.set(name, current)
  }
  return [...grouped.values()].sort((a, b) => {
    const order = categoryOrder(a.name) - categoryOrder(b.name)
    if (order !== 0) return order
    return b.consult + b.flow - (a.consult + a.flow)
  })
})
const trendMetricLabel = computed(() => {
  const hit = kpis.value.find((k) => k.key === activeMetric.value)
  return hit?.name || '主指标'
})

const kpiTones = ['#409EFF', '#f59e0b', '#ea580c', '#f97316', 'var(--el-color-primary-light-3)', '#ef4444', '#fb923c', '#409EFF']
const kpiSoft = ['#ecf5ff', '#fffbeb', '#fff7ed', '#fff7ed', '#f0f9ff', '#fef2f2', '#fff7ed', '#ecf5ff']
const kpiIcons = [DataLine, Phone, CircleCheck, Document, ChatDotRound, Warning, TrendCharts, Headset]

const periodLabel = computed(() => {
  const range = Array.isArray(dateRange.value) ? dateRange.value : []
  if (range[0] && range[1]) return `${range[0]} 至 ${range[1]}`
  return period.value === 'day' ? '当日' : period.value === 'week' ? '近7日' : '本月'
})

const FIXED_LEFT = new Set([
  'cat',
  'period',
  'topic',
  'dept',
  'work',
  'reason',
  'block',
  'item',
  'category',
  'bizCategory',
  'name',
  'day',
  'district',
  'agent',
  'ticketType',
  'kind',
  'ticketNo'
])

function isFixedCol(prop) {
  return FIXED_LEFT.has(prop)
}

function isDimCol(prop) {
  return FIXED_LEFT.has(prop) || prop === 'share' || prop === 'unit' || prop === 'detail'
}

function rowClassName({ row }) {
  const t = row?.rowType
  if (t === 'subtotal' || row?.topic === '小计' || row?.category === '合计' || row?.bizCategory === '合计') return 'is-subtotal'
  if (t === 'ytd') return 'is-ytd'
  if (t === 'diff' || t === 'mom' || t === 'left') return 'is-meta'
  return ''
}

function pad(n) {
  return String(n).padStart(2, '0')
}

function formatDate(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function applyPeriodRange(p) {
  const end = new Date()
  const begin = new Date(end)
  if (p === 'day') {
    // keep same day
  } else if (p === 'week') {
    begin.setDate(end.getDate() - 6)
  } else {
    begin.setDate(1)
  }
  dateRange.value = [formatDate(begin), formatDate(end)]
}

function onPeriodChange() {
  applyPeriodRange(period.value)
  loadData()
}

function showUnit(v, unit) {
  return !!unit && !(isWorkStats.value && v === '—')
}

function formatVal(v, unit) {
  if (isWorkStats.value && v === '—') return '—'
  if (v === null || v === undefined || v === '' || v === '—') {
    return unit === '%' || unit === '分' || unit === '轮' ? '0' : '0'
  }
  if (unit === '%' || unit === '分' || unit === '轮') return v
  const n = Number(v)
  if (Number.isFinite(n)) return n.toLocaleString()
  return v
}

function fmtDelta(v) {
  const n = Number(v)
  if (!Number.isFinite(n)) return '—'
  const sign = n > 0 ? '+' : ''
  return `${sign}${n}%`
}

function deltaClass(v) {
  const n = Number(v)
  if (!Number.isFinite(n) || n === 0) return 'flat'
  return n > 0 ? 'up' : 'down'
}

function categoryOrder(name) {
  const idx = FLOW_CATEGORY_ORDER.indexOf(name)
  if (idx >= 0) return idx
  return name === '未分类' ? FLOW_CATEGORY_ORDER.length + 1 : FLOW_CATEGORY_ORDER.length
}

function disposeChart() {
  if (chartInst) {
    chartInst.dispose()
    chartInst = null
  }
  if (categoryChartInst) {
    categoryChartInst.dispose()
    categoryChartInst = null
  }
}

function ensureChart() {
  if (!chartRef.value) return null
  if (!chartInst || chartInst.getDom() !== chartRef.value) {
    chartInst?.dispose()
    chartInst = echarts.init(chartRef.value)
  }
  return chartInst
}

function renderTrend() {
  const chart = ensureChart()
  if (!chart) return
  const points = trendPoints.value
  if (!points.length) {
    chart.clear()
    return
  }
  chart.setOption(
    {
      color: ['#409EFF', '#909399', '#f59e0b'],
      tooltip: { trigger: 'axis' },
      legend: { data: ['本期', '同比', '环比'], top: 0, right: 0, textStyle: { fontSize: 11 } },
      grid: { left: 36, right: 16, top: 28, bottom: 28 },
      xAxis: {
        type: 'category',
        data: points.map((p) => p.bucket),
        axisLabel: { fontSize: 11, color: '#909399' }
      },
      yAxis: {
        type: 'value',
        splitLine: { lineStyle: { color: '#eef2f7' } },
        axisLabel: { fontSize: 11, color: '#909399' }
      },
      series: [
        { name: '本期', type: 'line', smooth: true, showSymbol: false, data: points.map((p) => p.current) },
        { name: '同比', type: 'line', smooth: true, showSymbol: false, lineStyle: { type: 'dashed' }, data: points.map((p) => p.compare) },
        { name: '环比', type: 'line', smooth: true, showSymbol: false, data: points.map((p) => p.mom) }
      ]
    },
    true
  )
  chart.resize()
}

function ensureCategoryChart() {
  if (!categoryChartRef.value) return null
  if (!categoryChartInst || categoryChartInst.getDom() !== categoryChartRef.value) {
    categoryChartInst?.dispose()
    categoryChartInst = echarts.init(categoryChartRef.value)
  }
  return categoryChartInst
}

function renderCategoryChart() {
  if (reportId.value !== 'flow') {
    if (categoryChartInst) {
      categoryChartInst.dispose()
      categoryChartInst = null
    }
    return
  }
  const chart = ensureCategoryChart()
  if (!chart) return
  const items = categoryChartItems.value
  if (!items.length) {
    chart.clear()
    return
  }
  chart.setOption(
    {
      color: ['#409EFF', '#f59e0b'],
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
      legend: { data: ['咨询工单', '流转工单'], top: 0, right: 0, textStyle: { fontSize: 11 } },
      grid: { left: 36, right: 16, top: 28, bottom: 28 },
      xAxis: {
        type: 'category',
        data: items.map((item) => item.name),
        axisLabel: { fontSize: 11, color: '#909399' }
      },
      yAxis: {
        type: 'value',
        minInterval: 1,
        splitLine: { lineStyle: { color: '#eef2f7' } },
        axisLabel: { fontSize: 11, color: '#909399' }
      },
      series: [
        {
          name: '咨询工单',
          type: 'bar',
          barMaxWidth: 28,
          data: items.map((item) => item.consult)
        },
        {
          name: '流转工单',
          type: 'bar',
          barMaxWidth: 28,
          data: items.map((item) => item.flow)
        }
      ]
    },
    true
  )
  chart.resize()
}

function scheduleRenderTrend() {
  nextTick(() => {
    renderTrend()
    renderCategoryChart()
    requestAnimationFrame(() => {
      chartInst?.resize()
      categoryChartInst?.resize()
      // loading 遮罩收起后再补一次，避免宽高为 0 画成白块
      window.setTimeout(() => {
        chartInst?.resize()
        categoryChartInst?.resize()
      }, 60)
    })
  })
}

function onResize() {
  chartInst?.resize()
  categoryChartInst?.resize()
}

function applyReportPayload(data, { sheetOnly = false } = {}) {
  if (!sheetOnly) {
    if (data?.kpis?.length) {
      kpis.value = data.kpis.map((k) => ({
        key: k.key,
        name: k.name,
        current: k.current,
        unit: k.unit,
        yoyValue: k.yoyValue,
        momValue: k.momValue,
        yoyDelta: k.yoyDelta,
        momDelta: k.momDelta
      }))
      if (!activeMetric.value || !kpis.value.some((k) => k.key === activeMetric.value)) {
        activeMetric.value = kpis.value[0]?.key || ''
      }
    }
    trendPoints.value = Array.isArray(data?.trend) ? data.trend : []
    aiSummary.value = String(data?.aiSummary || data?.agentSummary || '').trim()
  }
  if (data?.sheet) liveSheet.value = data.sheet
  if (isWorkStats.value) {
    sections.value = Array.isArray(data?.sections) ? data.sections : []
    loadedRange.value = [data?.beginDate, data?.endDate]
    if (!sections.value.length) {
      // 旧版后端对未知报表会回落到日报
      kpis.value = []
      aiSummary.value = ''
    }
  }
}

/** 指标 → 业务页 */
function resolveBizTarget(metricKey = '', dim = '', dimValue = '') {
  const range = Array.isArray(dateRange.value) ? dateRange.value : []
  const beginDate = range[0]
  const endDate = range[1]
  const key = String(metricKey || '')
  const callKeys = new Set([
    'inbound',
    'outbound',
    'validCnt',
    'invalidCnt',
    'leaveMsg',
    'connectRate',
    'abandonRate',
    'avgTalkSec',
    'answerCnt',
    'avgHandleSec'
  ])
  const visitKeys = new Set(['visitCnt', 'visitDoneRate'])
  const simpleKeys = new Set(['consultCnt', 'feedbackCnt', 'consultTicketCnt', 'aiFinish', 'selfServeRate'])
  const formalKeys = new Set([
    'assignCnt',
    'repairCnt',
    'complainCnt',
    'flowTicketCnt',
    'judgeCnt',
    'ontimeEntry',
    'ontimeRate',
    'overtimeCnt',
    'overtimeRate',
    'finishCnt',
    'finishRate',
    'repairRate',
    'resendCnt',
    'urgeCnt',
    'stopCnt',
    'lateEntry',
    'badTicket',
    'passRate',
    'satRate',
    'unsatCnt',
    'noSatCnt',
    'misjudgeCnt',
    'accuracyRate',
    'rejudgeRate',
    'pushOkRate',
    'callbackRate',
    'toAgentRate',
    'aiRecv',
    'waterFeeCnt',
    'outageCnt',
    'outagePeak',
    'topTopicCnt'
  ])

  if (callKeys.has(key)) {
    return {
      path: '/call-history/call-record',
      query: { beginDate, endDate, fromReport: catalog.value?.id || '' }
    }
  }
  if (visitKeys.has(key)) {
    const visitQuery = {
      beginDate: beginDate || '',
      endDate: endDate || '',
      fromReport: catalog.value?.id || '',
      metric: key || '',
      visitOnly: '1',
      ticketKind: 'ALL'
    }
    if (dim === 'dept' || dim === 'assignDeptName') visitQuery.assignDeptName = dimValue
    if (dim === 'category' || dim === 'cat' || dim === 'bizCategory') visitQuery.bizCategory = dimValue
    return {
      path: resolveTicketMenuPath('ALL'),
      query: visitQuery
    }
  }

  let ticketKind = 'ALL'
  if (simpleKeys.has(key)) ticketKind = 'simple'
  else if (formalKeys.has(key) || !key) ticketKind = 'formal'

  const query = {
    beginDate,
    endDate,
    ticketKind,
    fromReport: catalog.value?.id || '',
    metric: key || undefined
  }
  // 点 KPI 时按指标带上业务类别
  const metricCategory = {
    consultCnt: '业务咨询',
    repairCnt: '业务报修',
    feedbackCnt: '信息反馈',
    complainCnt: '业务投诉',
    waterFeeCnt: '业务咨询',
    outageCnt: '业务咨询',
    repairRate: '业务报修'
  }
  if (metricCategory[key] && !dim) {
    query.bizCategory = metricCategory[key]
  }
  if (key === 'waterFeeCnt' && !dim) query.bizTopic = '缴费信息查询'
  if ((key === 'outageCnt' || key === 'outagePeak') && !dim) query.bizTopic = '停水信息咨询'

  if (dim === 'dept' || dim === 'assignDeptName') query.assignDeptName = dimValue
  if (dim === 'category' || dim === 'cat' || dim === 'bizCategory') query.bizCategory = dimValue
  if (dim === 'topic' || dim === 'work' || dim === 'bizTopic') query.bizTopic = dimValue
  if (dim === 'district') query.district = dimValue
  if (dim === 'kind' && dimValue) {
    if (String(dimValue).includes('咨询')) query.ticketKind = 'simple'
    if (String(dimValue).includes('流转') || String(dimValue).includes('正式')) query.ticketKind = 'formal'
  }
  // 优先跳到拆分后的工单菜单；找不到再回退隐藏路由 /callcenter/ticket
  return { path: resolveTicketMenuPath(query.ticketKind), query }
}

/** 按拆分菜单标题匹配路径：正式/简易/全部/政府工单 */
function resolveTicketMenuPath(ticketKind) {
  const titleMap = {
    formal: ['正式工单'],
    simple: ['简易工单'],
    ALL: ['全部工单'],
    gov: ['政府工单']
  }
  const titles = titleMap[ticketKind] || titleMap.ALL
  const pages = router.getRoutes().filter((route) => {
    const path = route.path || ''
    if (!path || path.includes(':') || path.includes('pathMatch')) return false
    if (route.children?.length) return false
    if (!route.components?.default) return false
    return titles.includes(String(route.meta?.title || ''))
  })
  const preferred = pages.sort((a, b) => String(b.path).length - String(a.path).length)[0]
  return preferred?.path || '/callcenter/ticket'
}

function onKpiClick(k) {
  if (!k?.key) return
  if (isWorkStats.value) {
    activeMetric.value = k.key
    workStatsRef.value?.openDrill(k.name, k.key)
    return
  }
  // 单击只切换趋势指标，不跳转
  activeMetric.value = k.key
}

function resolveRowDim(row) {
  if (!row || typeof row !== 'object') return { dim: '', dimValue: '' }
  const pairs = [
    ['dept', row.dept],
    ['category', row.bizCategory || row.category || row.cat],
    ['topic', row.topic || row.work],
    ['district', row.district],
    ['day', row.day],
    ['agent', row.agent],
    ['reason', row.reason],
    ['kind', row.kind || row.ticketType]
  ]
  for (const [dim, value] of pairs) {
    if (value != null && String(value).trim() !== '' && String(value) !== '-') {
      const text = String(value).trim()
      if (['合计', '小计', '高频问题'].includes(text)) continue
      return { dim, dimValue: text }
    }
  }
  return { dim: '', dimValue: '' }
}

function onSheetRowClick(row) {
  if (!row || row.rowType === 'subtotal' || row.rowType === 'meta') return
  const { dim, dimValue } = resolveRowDim(row)
  goBizPage({
    metric: activeMetric.value || '',
    dim,
    dimValue,
    row
  })
}

function goBizPage({ metric = '', dim = '', dimValue = '', row = null } = {}) {
  if (isWorkStats.value) {
    workStatsRef.value?.openDrill(trendMetricLabel.value, metric)
    return
  }
  const target = resolveBizTarget(metric, dim, dimValue)
  const query = {}
  Object.entries(target.query || {}).forEach(([k, v]) => {
    if (v != null && v !== '') query[k] = String(v)
  })
  let path = target.path
  if (row && typeof row === 'object') {
    const category = String(row.bizCategory || row.category || row.cat || '').trim()
    if (category && !['合计', '小计', '-', '—'].includes(category)) {
      query.bizCategory = category
    }
    const dept = String(row.dept || '').trim()
    if (dept === '咨询台账') {
      query.ticketKind = 'simple'
      path = resolveTicketMenuPath('simple')
    } else if (dept && !['合计', '小计', '-', '—'].includes(dept)) {
      query.assignDeptName = dept
    }
  }
  router.push({ path, query })
}

async function loadData() {
  if (!catalog.value) return
  const seq = ++loadSeq
  loadAbort?.abort()
  loadAbort = new AbortController()
  const signal = loadAbort.signal
  const id = catalog.value.id
  const heavy = HEAVY_SHEET_IDS.has(id)
  const range = Array.isArray(dateRange.value) ? dateRange.value : []
  const params = { beginDate: range[0], endDate: range[1] }

  summaryLoading.value = true
  sheetLoading.value = true
  liveSheet.value = null
  sections.value = []
  aiSummary.value = ''
  trendPoints.value = []
  kpis.value = (catalog.value.metrics || []).slice(0, 8).map((key) => ({
    key,
    name: metricDefs[key]?.name || key,
    current: '—',
    unit: metricDefs[key]?.unit || '',
    yoyValue: '—',
    momValue: '—',
    yoyDelta: 0,
    momDelta: 0
  }))

  try {
    if (heavy) {
      // 1) 先出 KPI / 趋势 / 总结（不拉年累计表）
      const { data: lite } = await getWaterHotlineReport(id, { ...params, lite: true }, signal)
      if (seq !== loadSeq) return
      applyReportPayload(lite)
      summaryLoading.value = false
      scheduleRenderTrend()

      // 2) 再补明细表（可走缓存，通常更快）
      const { data: full } = await getWaterHotlineReport(id, { ...params, lite: false }, signal)
      if (seq !== loadSeq) return
      applyReportPayload(full)
    } else {
      const { data } = await getWaterHotlineReport(id, params, signal)
      if (seq !== loadSeq) return
      applyReportPayload(data)
      summaryLoading.value = false
    }
  } catch (error) {
    if (error?.code === 'ERR_CANCELED' || error?.name === 'CanceledError' || signal.aborted) {
      return
    }
    console.warn('报表数据加载失败', error)
    if (seq === loadSeq) {
      ElMessage.warning('加载失败')
      trendPoints.value = []
    }
  } finally {
    if (seq === loadSeq) {
      summaryLoading.value = false
      sheetLoading.value = false
      scheduleRenderTrend()
    }
  }
}

async function handleExport() {
  if (!catalog.value) return
  exporting.value = true
  const id = catalog.value.id
  const range = Array.isArray(dateRange.value) ? dateRange.value : []
  const begin = range[0] || formatDate(new Date())
  const end = range[1] || begin
  const fileName = `${catalog.value.name}_${begin}_${end}.xlsx`
  try {
    const blob = await exportWaterHotlineReport(id, { beginDate: begin, endDate: end })
    if (blobValidate(blob)) {
      FileSaver.saveAs(blob, fileName)
      ElMessage.success('导出成功')
    } else {
      const text = await blob.text()
      const rsp = JSON.parse(text)
      ElMessage.error(rsp.msg || '导出失败')
    }
  } catch (error) {
    console.warn('后端导出失败，改为导出当前页表格', error)
    exportCurrentSheetCsv(fileName.replace(/\.xlsx$/, '.csv'))
  } finally {
    exporting.value = false
  }
}

/** 接口不可用时，导出当前页正式表为 CSV，保证演示可用 */
function exportCurrentSheetCsv(fileName) {
  if (isWorkStats.value && sections.value.length) {
    const esc = (v) => `"${(v == null ? '' : String(v)).replace(/"/g, '""')}"`
    const all = sections.value.flatMap((s) => [
      esc(s.title),
      s.columns.map((c) => esc(c.label)).join(','),
      ...s.rows.map((row) => s.columns.map((c) => esc(row[c.prop])).join(',')),
      ''
    ])
    FileSaver.saveAs(new Blob(['\uFEFF' + all.join('\n')], { type: 'text/csv;charset=utf-8;' }), fileName)
    ElMessage.success('已导出当前表格（CSV）')
    return
  }
  const cols = sheetColumns.value
  const rows = sheetRows.value
  if (!cols.length) {
    ElMessage.warning('当前无可导出数据')
    return
  }
  const escape = (v) => {
    const s = v == null ? '' : String(v)
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const lines = [cols.map((c) => escape(c.label)).join(',')]
  rows.forEach((row) => {
    lines.push(cols.map((c) => escape(row[c.prop])).join(','))
  })
  const bom = '\uFEFF'
  const blob = new Blob([bom + lines.join('\n')], { type: 'text/csv;charset=utf-8;' })
  FileSaver.saveAs(blob, fileName)
  ElMessage.success('已导出当前表格（CSV）')
}

watch(
  reportId,
  () => {
    period.value = reportId.value === 'daily' || reportId.value === 'ai' ? 'day' : 'month'
    activeMetric.value = ''
    applyPeriodRange(period.value)
    loadData()
  },
  { immediate: true }
)

watch(trendPoints, () => {
  scheduleRenderTrend()
})

watch(categoryChartItems, () => {
  scheduleRenderTrend()
})

onMounted(() => {
  window.addEventListener('resize', onResize)
  scheduleRenderTrend()
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', onResize)
  disposeChart()
})
</script>

<style scoped lang="scss">
.report-formal {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
  padding: 12px;
  color: #1e293b;
  background: #ffffff;
}

.toolbar-card,
.sheet-card,
.trend-card,
.ai-summary-card {
  border: 1px solid #ebeef5;
  border-radius: 6px;
  background: #fff;
}

.sheet-hint {
  margin: 8px 0 0;
  font-size: 12px;
  color: #94a3b8;
}

.report-table {
  :deep(.el-table__row) {
    cursor: pointer;
  }
}

.compare-panel {
  border: 1px solid #e8eef5;
  border-radius: 10px;
  overflow: hidden;
  background:
    linear-gradient(180deg, #f8fbff 0%, #ffffff 42px),
    #ffffff;
}

.compare-panel__head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 16px 10px;
  border-bottom: 1px solid #eef2f7;

  h3 {
    margin: 0;
    font-size: 15px;
    font-weight: 700;
    color: #0f172a;
    letter-spacing: 0.02em;
  }

  p {
    margin: 4px 0 0;
    font-size: 12px;
    color: #94a3b8;
  }
}

.compare-panel__body {
  padding: 4px 8px 10px;
}

.compare-table {
  width: 100%;

  :deep(.el-table__header th) {
    background: transparent;
    color: #64748b;
    font-weight: 600;
    border-bottom-color: #eef2f7;
  }

  :deep(.el-table__row td) {
    border-bottom-color: #f1f5f9;
  }

  :deep(.el-table__row:hover > td) {
    background: #f8fafc !important;
  }

  :deep(.el-table__inner-wrapper::before) {
    display: none;
  }
}

.cmp-cur {
  font-size: 14px;
  font-weight: 700;
  color: #0f172a;
}

.cmp-base {
  color: #64748b;
}

.cmp-unit {
  margin-left: 2px;
  color: #94a3b8;
  font-size: 12px;
}

.cmp-delta {
  display: inline-block;
  min-width: 56px;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 650;
  line-height: 18px;
  text-align: center;

  &.up {
    color: #15803d;
    background: #ecfdf3;
  }

  &.down {
    color: #b91c1c;
    background: #fef2f2;
  }

  &.flat {
    color: #64748b;
    background: #f1f5f9;
  }
}

.ai-summary-card {
  padding: 12px 16px;
  border-color: #ebeef5;
  background: #fff;
}

.ai-summary-card__head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;

  strong {
    font-size: 14px;
    color: #1e3a5f;
  }
}

.ai-summary-card__body {
  margin: 0;
  color: #334155;
  font-size: 13px;
  line-height: 1.7;
}

.toolbar-card {
  padding: 12px 16px 10px;
}

.toolbar {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  align-items: flex-end;
}

.title-block {
  .title-row {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
  }

  h2 {
    margin: 0;
    font-size: 17px;
    font-weight: 700;
    color: #0f172a;
  }

  p {
    margin: 6px 0 0;
    font-size: 12px;
    color: #909399;
  }
}

.filters {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

.summary-line {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 8px 0 0;
  padding: 6px 10px;
  border-radius: 6px;
  background: #f5f7fa;
  border: 1px solid #e2e8f0;
  color: #909399;
  font-size: 12px;
  line-height: 1.4;
}

.summary-label {
  flex-shrink: 0;
  padding: 0 6px;
  border-radius: 4px;
  background: #e2e8f0;
  color: #475569;
  font-size: 11px;
  font-weight: 700;
  line-height: 18px;
}

.kpi-strip {
  display: grid;
  /* 卡片略窄，一行尽量多放 */
  grid-template-columns: repeat(auto-fill, minmax(128px, 1fr));
  gap: 8px;
  width: 100%;
}

@media (max-width: 720px) {
  .kpi-strip {
    grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
  }
}

.kpi-card {
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 8px;
  min-width: 0;
  min-height: 78px;
  padding: 10px 10px 10px 12px;
  border-radius: 6px;
  border: 1px solid #ebeef5;
  background: #ffffff;
  box-shadow: none;
  cursor: pointer;
  transition: border-color 0.15s ease, box-shadow 0.15s ease, transform 0.15s ease;

  &::before {
    content: '';
    position: absolute;
    left: 0;
    top: 10px;
    bottom: 10px;
    width: 3px;
    border-radius: 0 2px 2px 0;
    background: var(--tone);
  }

  &:hover {
    border-color: color-mix(in srgb, var(--tone) 35%, #e8eef5);
    box-shadow: 0 4px 12px rgba(15, 23, 42, 0.06);
  }

  &.on {
    border-color: color-mix(in srgb, var(--tone) 55%, #e8eef5);
    background: linear-gradient(180deg, #fff 0%, var(--tone-soft) 140%);
    box-shadow: 0 0 0 1px color-mix(in srgb, var(--tone) 20%, transparent);
  }
}

.kpi-card__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.kpi-card__icon {
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border-radius: 6px;
  background: var(--tone-soft);
  color: var(--tone);
  font-size: 12px;
}

.kpi-card__name {
  min-width: 0;
  flex: 1;
  color: #909399;
  font-size: 12px;
  font-weight: 600;
  line-height: 1.2;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.kpi-card__body {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 6px;
}

.kpi-card__value {
  min-width: 0;
  color: #0f172a;
  font-size: 18px;
  font-weight: 700;
  line-height: 1;
  font-variant-numeric: tabular-nums;
  letter-spacing: -0.02em;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;

  small {
    margin-left: 2px;
    color: #909399;
    font-size: 11px;
    font-weight: 600;
  }
}

.kpi-card__go {
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  padding: 0;
  border: none;
  border-radius: 6px;
  color: var(--tone);
  background: var(--tone-soft);
  cursor: pointer;
  transition: transform 0.15s ease, background 0.15s ease;

  &:hover {
    transform: translateX(1px);
    filter: brightness(0.97);
  }

  .el-icon {
    font-size: 14px;
  }
}

.kpi-card__cmp {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 2px;
  flex: 0 0 auto;

  span {
    padding: 0 5px;
    border-radius: 999px;
    background: #f5f7fa;
    color: #909399;
    font-size: 10px;
    line-height: 1.4;
    white-space: nowrap;
  }

  .up {
    color: #15803d;
    background: #ecfdf3;
  }

  .down {
    color: #b91c1c;
    background: #fef2f2;
  }

  .flat {
    color: #909399;
  }
}

.category-chart {
  height: 240px;
}

.trend-card {
  position: relative;

  :deep(.el-card__header) {
    padding: 12px 16px;
    border-bottom: 1px solid #eef2f7;
  }

  :deep(.el-card__body) {
    position: relative;
    padding: 8px 12px 12px;
  }
}

.sheet-sub {
  margin: 4px 0 0;
  color: #909399;
  font-size: 12px;
}

.trend-chart {
  width: 100%;
  height: 260px;
}

.trend-card :deep(.el-empty) {
  position: absolute;
  inset: 8px 12px 12px;
  pointer-events: none;
  background: rgba(255, 255, 255, 0.92);
}

.sheet-card {
  :deep(.el-card__header) {
    padding: 12px 16px;
    border-bottom: 1px solid #eef2f7;
    background: #fff;
  }

  :deep(.el-card__body) {
    padding: 0;
  }
}

.sheet-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;

  h3 {
    margin: 0;
    font-size: 15px;
    font-weight: 700;
    color: #0f172a;
  }

  p {
    margin: 4px 0 0;
    color: #909399;
    font-size: 12px;
    line-height: 1.5;
  }
}

.report-table {
  --el-table-border-color: #e8eef5;
  --el-table-header-bg-color: #f5f7fa;
  --el-table-header-text-color: #334155;
  --el-table-row-hover-bg-color: #f5f7fa;
  --el-table-text-color: #1e293b;

  :deep(th.el-table__cell) {
    background: #f5f7fa !important;
    color: #334155 !important;
    font-weight: 600;
  }

  :deep(.el-table__body tr:nth-child(even) td.el-table__cell) {
    background: #fafbfc;
  }

  :deep(.is-dim-col) {
    background: #f5f7fa !important;
    color: #475569;
    font-weight: 500;
  }

  :deep(th.is-dim-col) {
    background: #e8eef5 !important;
    color: #334155 !important;
  }

  :deep(.is-num-col .cell) {
    font-variant-numeric: tabular-nums;
  }

  :deep(.is-subtotal td.el-table__cell) {
    font-weight: 700;
    color: #0f766e;
    background: #f0fdfa !important;
  }

  :deep(.is-ytd td.el-table__cell) {
    font-weight: 600;
    color: #c2410c;
    background: #fff7ed !important;
  }

  :deep(.is-meta td.el-table__cell) {
    color: #909399;
    background: #f5f7fa !important;
  }
}

.metric-collapse {
  border: 1px solid #ebeef5;
  border-radius: 10px;
  overflow: hidden;
  background: #fff;

  :deep(.el-collapse-item__header) {
    padding: 0 16px;
    height: 44px;
    font-size: 13px;
    font-weight: 600;
    color: #475569;
    background: #f5f7fa;
  }

  :deep(.el-collapse-item__content) {
    padding: 0 12px 12px;
  }
}
</style>

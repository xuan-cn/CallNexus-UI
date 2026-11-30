<template>
  <div class="report-formal" v-loading="loading" v-if="catalog">
    <section class="toolbar-card">
      <div class="toolbar">
        <div class="title-block">
          <div class="title-row">
            <h2>{{ catalog.name }}</h2>
            <el-tag size="small" effect="light" type="primary">统计报表</el-tag>
          </div>
          <p>{{ periodLabel }} · {{ sheetRows.length }} 行</p>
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
          <el-button size="small" :loading="loading" @click="loadData">刷新</el-button>
          <el-button type="primary" size="small" :loading="exporting" @click="handleExport">
            导出 Excel
          </el-button>
        </div>
      </div>
    </section>

    <div v-if="kpis.length" class="kpi-strip">
      <div
        v-for="(k, i) in kpis"
        :key="k.key"
        class="kpi-card"
        :style="{ '--tone': kpiTones[i % kpiTones.length], '--tone-soft': kpiSoft[i % kpiSoft.length] }"
      >
        <div class="kpi-card__top">
          <span class="kpi-card__icon">
            <el-icon><component :is="kpiIcons[i % kpiIcons.length]" /></el-icon>
          </span>
        </div>
        <div class="kpi-card__value">
          {{ formatVal(k.current, k.unit) }}
          <small v-if="k.unit">{{ k.unit }}</small>
        </div>
        <div class="kpi-card__name">{{ k.name }}</div>
      </div>
    </div>

    <el-card shadow="never" class="sheet-card">
      <template #header>
        <div class="sheet-head">
          <div>
            <h3>{{ sheetTitle }}</h3>
          </div>
          <el-tag size="small" effect="light" type="primary">共 {{ sheetRows.length }} 行</el-tag>
        </div>
      </template>

      <el-table
        :data="sheetRows"
        size="small"
        border
        height="calc(100vh - 280px)"
        :row-class-name="rowClassName"
        empty-text="暂无数据"
        class="report-table"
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
    </el-card>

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
  ChatDotRound
} from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import FileSaver from 'file-saver'
import { reportCatalog, metricDefs } from './catalog.js'
import { getWaterHotlineReport, exportWaterHotlineReport } from '@/api/callcenter/water-hotline-stats'
import { blobValidate } from '@/utils/callnexus'

const route = useRoute()

const reportId = computed(() => {
  const fromQuery = route.query.reportId
  if (typeof fromQuery === 'string' && fromQuery) return fromQuery
  if (route.meta.reportId) return route.meta.reportId
  if (route.params.type) return route.params.type
  const parts = String(route.path || '')
    .split('/')
    .filter(Boolean)
  const idx = parts.lastIndexOf('report')
  if (idx >= 0 && parts[idx + 1]) return parts[idx + 1]
  return undefined
})
const catalog = computed(() => reportCatalog.find((r) => r.id === reportId.value))

const loading = ref(false)
const exporting = ref(false)
const liveSheet = ref(null)
const kpis = ref([])
const period = ref('month')
const dateRange = ref([])

const sheet = computed(() => liveSheet.value)
const sheetTitle = computed(() => sheet.value?.title || catalog.value?.name || '报表')
const sheetColumns = computed(() => sheet.value?.columns || [])
const sheetRows = computed(() => sheet.value?.rows || [])

const kpiTones = ['#3b82f6', '#f59e0b', '#ea580c', '#f97316', '#38bdf8', '#ef4444', '#fb923c', '#2563eb']
const kpiSoft = ['#eff6ff', '#fffbeb', '#fff7ed', '#fff7ed', '#f0f9ff', '#fef2f2', '#fff7ed', '#eff6ff']
const kpiIcons = [DataLine, Phone, CircleCheck, Document, ChatDotRound, Warning, TrendCharts, Headset]

const periodLabel = computed(() => {
  const range = Array.isArray(dateRange.value) ? dateRange.value : []
  if (range[0] && range[1]) return `${range[0]} 至 ${range[1]}`
  return period.value === 'day' ? '当日' : period.value === 'week' ? '近7日' : '本月'
})

const FIXED_LEFT = new Set(['cat', 'period', 'topic', 'dept', 'work', 'reason', 'block', 'item', 'category', 'name'])

function isFixedCol(prop) {
  return FIXED_LEFT.has(prop)
}

function isDimCol(prop) {
  return FIXED_LEFT.has(prop) || prop === 'share' || prop === 'unit' || prop === 'detail'
}

function rowClassName({ row }) {
  const t = row?.rowType
  if (t === 'subtotal' || row?.topic === '小计' || row?.category === '合计') return 'is-subtotal'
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

function formatVal(v, unit) {
  if (unit === '%' || unit === '分' || unit === '轮') return v
  const n = Number(v)
  if (Number.isFinite(n)) return n.toLocaleString()
  return v
}

async function loadData() {
  if (!catalog.value) return
  loading.value = true
  const id = catalog.value.id
  liveSheet.value = null
  kpis.value = (catalog.value.metrics || []).slice(0, 8).map((key) => ({
    key,
    name: metricDefs[key]?.name || key,
    current: '—',
    unit: metricDefs[key]?.unit || ''
  }))

  const range = Array.isArray(dateRange.value) ? dateRange.value : []
  try {
    const { data } = await getWaterHotlineReport(id, {
      beginDate: range[0],
      endDate: range[1]
    })
    if (data?.kpis?.length) {
      kpis.value = data.kpis.map((k) => ({
        key: k.key,
        name: k.name,
        current: k.current,
        unit: k.unit
      }))
    }
    if (data?.sheet) liveSheet.value = data.sheet
  } catch (error) {
    console.warn('报表数据加载失败', error)
    ElMessage.warning('加载失败')
  } finally {
    loading.value = false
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
    applyPeriodRange(period.value)
    loadData()
  },
  { immediate: true }
)
</script>

<style scoped lang="scss">
.report-formal {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
  padding: 12px;
  color: #1e293b;
  background: #f5f7fb;
}

.toolbar-card,
.sheet-card {
  border: 1px solid #e5eaf2;
  border-radius: 10px;
  background: #fff;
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
    color: #64748b;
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
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  color: #64748b;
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
  display: flex;
  flex-wrap: nowrap;
  gap: 8px;
  width: 100%;
  overflow-x: auto;
}

.kpi-card {
  position: relative;
  overflow: hidden;
  flex: 1 1 0;
  min-width: 108px;
  padding: 8px 10px 8px 12px;
  border-radius: 8px;
  border: 1px solid #eef2f7;
  background: #fff;
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);

  &::before {
    content: '';
    position: absolute;
    left: 0;
    top: 0;
    bottom: 0;
    width: 3px;
    background: var(--tone);
  }
}

.kpi-card__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 4px;
}

.kpi-card__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: var(--tone-soft);
  color: var(--tone);
  font-size: 11px;
}

.kpi-card__tip {
  color: #cbd5e1;
  font-size: 12px;
  cursor: help;
}

.kpi-card__value {
  font-size: 18px;
  font-weight: 700;
  line-height: 1.1;
  color: #0f172a;
  font-variant-numeric: tabular-nums;

  small {
    margin-left: 2px;
    font-size: 11px;
    font-weight: 600;
    color: #94a3b8;
  }
}

.kpi-card__name {
  margin-top: 3px;
  font-size: 12px;
  color: #64748b;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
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
    color: #64748b;
    font-size: 12px;
    line-height: 1.5;
  }
}

.report-table {
  --el-table-border-color: #e8eef5;
  --el-table-header-bg-color: #f1f5f9;
  --el-table-header-text-color: #334155;
  --el-table-row-hover-bg-color: #f8fafc;
  --el-table-text-color: #1e293b;

  :deep(th.el-table__cell) {
    background: #f1f5f9 !important;
    color: #334155 !important;
    font-weight: 600;
  }

  :deep(.el-table__body tr:nth-child(even) td.el-table__cell) {
    background: #fafbfc;
  }

  :deep(.is-dim-col) {
    background: #f8fafc !important;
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
    color: #64748b;
    background: #f8fafc !important;
  }
}

.metric-collapse {
  border: 1px solid #e5eaf2;
  border-radius: 10px;
  overflow: hidden;
  background: #fff;

  :deep(.el-collapse-item__header) {
    padding: 0 16px;
    height: 44px;
    font-size: 13px;
    font-weight: 600;
    color: #475569;
    background: #f8fafc;
  }

  :deep(.el-collapse-item__content) {
    padding: 0 12px 12px;
  }
}
</style>

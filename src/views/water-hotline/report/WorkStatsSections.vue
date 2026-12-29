<template>
  <div class="work-stats" v-loading="loading">
    <nav v-if="sections.length" class="ws-nav">
      <el-button v-for="s in sections" :key="s.key" size="small" :type="focus === s.key ? 'primary' : 'default'" plain @click="jump(s.key)">
        {{ s.title }}
      </el-button>
      <span class="ws-tip">点击表格行查看工单明细</span>
    </nav>
    <el-empty v-if="!loading && !sections.length" description="暂无工单统计数据，请确认后端服务已更新后刷新" />

    <section v-for="s in sections" :id="`ws-${s.key}`" :key="s.key" class="ws-card" :class="{ 'ws-card--consult': s.key === 'consult' }">
      <header class="ws-head">
        <div>
          <h3>{{ s.title }}</h3>
          <p v-if="s.note">{{ s.note }}</p>
        </div>
        <el-select v-if="s.key === 'topic'" v-model="topicCategory" size="small" clearable placeholder="全部类别" style="width: 140px; flex: none">
          <el-option v-for="c in topicCategories" :key="c" :label="c" :value="c" />
        </el-select>
      </header>

      <div v-if="s.facts?.length" class="ws-facts">
        <div v-for="f in s.facts" :key="f.label">
          <span>{{ f.label }}</span>
          <strong>{{ f.value }}</strong>
        </div>
      </div>

      <div v-if="s.key === 'overview'">
        <div v-for="g in groupRates(s.rows)" :key="g.name" class="ws-rate-group">
          <h4>{{ g.name }}</h4>
          <div class="ws-rate-grid">
            <button
              v-for="r in g.rows"
              :key="r.drillValue"
              type="button"
              class="ws-rate"
              :class="{ 'is-link': r.total }"
              :title="r.formula"
              @click="openRow(s, r)"
            >
              <span>{{ r.name }}</span>
              <strong>{{ r.valueRate }}</strong>
              <i><b :class="{ warn: r.lowerIsBetter }" :style="{ width: r.base ? r.valueRate : '0' }" /></i>
              <small>{{ r.formula }}{{ r.base ? `（${r.part}/${r.base}）` : '' }}</small>
            </button>
          </div>
        </div>
      </div>

      <div
        v-else
        class="ws-body"
        :class="{ 'ws-body--side': hasChart(s) && s.chart.type === 'pie', 'ws-body--stack': hasChart(s) && s.chart.type !== 'pie' }"
      >
        <div v-if="hasChart(s)" :ref="(el) => setChartEl(s.key, el)" class="ws-chart" />
        <el-table
          :data="rowsOf(s)"
          size="small"
          border
          max-height="420"
          empty-text="该时段暂无数据"
          :row-class-name="({ row }) => (row.rowType === 'subtotal' ? 'is-total' : row.total ? 'is-link' : '')"
          @row-click="(row) => openRow(s, row)"
        >
          <el-table-column
            v-for="(col, i) in s.columns"
            :key="col.prop"
            :prop="col.prop"
            :label="col.label"
            :min-width="col.width"
            :fixed="i === 0 ? 'left' : undefined"
            align="center"
            show-overflow-tooltip
          >
            <template #default="{ row }">
              <span v-if="s.key === 'district' && col.prop === 'finishRate' && row[col.prop] !== '—'" class="ws-bar">
                <i><b :style="{ width: row[col.prop] }" /></i>{{ row[col.prop] }}
              </span>
              <strong v-else-if="(s.key === 'rates' || s.key === 'moreRates') && col.prop.endsWith('Rate')">{{ row[col.prop] }}</strong>
              <span v-else>{{ row[col.prop] }}</span>
            </template>
          </el-table-column>
        </el-table>
      </div>
    </section>

    <el-dialog v-model="drill.visible" :title="drill.title" width="min(1100px, 94vw)" append-to-body>
      <el-table v-loading="drill.loading" :data="drill.rows" size="small" border max-height="460" empty-text="暂无工单">
        <el-table-column prop="createTime" label="创建时间" width="135" />
        <el-table-column prop="ticketNo" label="工单号" width="170" />
        <el-table-column prop="title" label="工单内容" min-width="200" show-overflow-tooltip />
        <el-table-column prop="bizCategory" label="工单类别" width="95" />
        <el-table-column prop="bizTopic" label="工单主题" width="125" show-overflow-tooltip />
        <el-table-column prop="district" label="区域" width="90" />
        <el-table-column prop="dept" label="部门" width="115" show-overflow-tooltip />
        <el-table-column prop="status" label="状态" width="75" />
      </el-table>
      <el-pagination
        v-model:current-page="drill.page"
        class="ws-pager"
        small
        background
        layout="total, prev, pager, next"
        :page-size="PAGE_SIZE"
        :total="drill.total"
        @current-change="loadDrill"
      />
    </el-dialog>
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import * as echarts from 'echarts';
import { drillWaterHotlineReport } from '@/api/callcenter/water-hotline-stats';

const props = defineProps({
  sections: { type: Array, default: () => [] },
  loading: Boolean,
  range: { type: Array, default: () => [] }
});

const PAGE_SIZE = 10;
const COLORS = ['#409EFF', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4'];
const focus = ref('');
const topicCategory = ref('');
const chartEls = new Map();
const charts = new Map();

const topicCategories = computed(() => [...new Set((props.sections.find((s) => s.key === 'topic')?.rows || []).map((r) => r.category))]);

function rowsOf(s) {
  const rows = s.rows || [];
  return s.key === 'topic' && topicCategory.value ? rows.filter((r) => r.category === topicCategory.value) : rows;
}

function groupRates(rows) {
  const groups = new Map();
  for (const r of rows || []) {
    if (!groups.has(r.group)) groups.set(r.group, { name: r.group, rows: [] });
    groups.get(r.group).rows.push(r);
  }
  return [...groups.values()];
}

function chartRows(s) {
  return (s.rows || []).filter((r) => r.rowType !== 'subtotal' && Number(r.total) > 0);
}

function hasChart(s) {
  return !!s.chart && chartRows(s).length > 0;
}

function jump(key) {
  focus.value = key;
  document.getElementById(`ws-${key}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function setChartEl(key, el) {
  if (el) chartEls.set(key, el);
  else chartEls.delete(key);
}

function optionOf(s) {
  const rows = chartRows(s);
  const dim = s.columns[0].prop;
  const { type, keys, names } = s.chart;
  if (type === 'pie') {
    return {
      color: COLORS,
      tooltip: { trigger: 'item', formatter: '{b}：{c} 件（{d}%）', confine: true },
      legend: { bottom: 0, type: 'scroll', textStyle: { fontSize: 11 } },
      series: [
        {
          type: 'pie',
          radius: ['38%', '62%'],
          center: ['50%', '44%'],
          label: { formatter: '{b}\n{c}件', fontSize: 11 },
          data: rows.map((r) => ({ name: r[dim], value: r[keys[0]] }))
        }
      ]
    };
  }
  const isRate = type === 'rate';
  return {
    color: COLORS,
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
      valueFormatter: (v) => (v == null || v === '-' ? '—' : `${v}${isRate ? '%' : ' 件'}`)
    },
    legend: { show: keys.length > 1, top: 0, right: 0, textStyle: { fontSize: 11 } },
    grid: { left: 44, right: 16, top: 32, bottom: 28 },
    xAxis: { type: 'category', data: rows.map((r) => r[dim]), axisLabel: { fontSize: 11, interval: 0, width: 96, overflow: 'truncate' } },
    yAxis: {
      type: 'value',
      max: isRate ? 100 : undefined,
      minInterval: 1,
      axisLabel: { formatter: isRate ? '{value}%' : '{value}', fontSize: 11 },
      splitLine: { lineStyle: { color: '#eef2f7' } }
    },
    series: keys.map((k, i) => ({
      name: names[i],
      type: 'bar',
      stack: type === 'stack' ? 'all' : undefined,
      barMaxWidth: isRate && keys.length > 1 ? 18 : 36,
      label: { show: keys.length === 1, position: 'top', formatter: '{c}%', fontSize: 11 },
      data: rows.map((r) => (r[k] === '—' ? null : parseFloat(r[k])))
    }))
  };
}

function renderCharts() {
  const live = new Set();
  for (const s of props.sections) {
    const el = chartEls.get(s.key);
    if (!el || !hasChart(s)) continue;
    live.add(s.key);
    let chart = charts.get(s.key);
    if (chart && chart.getDom() !== el) {
      chart.dispose();
      chart = null;
    }
    if (!chart) {
      chart = echarts.init(el);
      charts.set(s.key, chart);
    }
    chart.setOption(optionOf(s), true);
    chart.resize();
  }
  for (const [key, chart] of charts) {
    if (!live.has(key)) {
      chart.dispose();
      charts.delete(key);
    }
  }
}

const resize = () => charts.forEach((c) => c.resize());

watch(
  () => props.sections,
  () => {
    if (!topicCategories.value.includes(topicCategory.value)) topicCategory.value = '';
    nextTick(renderCharts);
  },
  { immediate: true }
);
onMounted(() => window.addEventListener('resize', resize));
onBeforeUnmount(() => {
  window.removeEventListener('resize', resize);
  charts.forEach((c) => c.dispose());
  charts.clear();
});

const drill = reactive({ visible: false, loading: false, title: '', rows: [], total: 0, page: 1, query: {} });
let drillSeq = 0;

async function loadDrill() {
  const seq = ++drillSeq;
  drill.loading = true;
  try {
    const { data } = await drillWaterHotlineReport('workstats', { ...drill.query, pageNum: drill.page, pageSize: PAGE_SIZE });
    if (seq !== drillSeq) return;
    drill.rows = data?.rows || [];
    drill.total = Number(data?.total) || 0;
  } catch (error) {
    console.warn('工单明细加载失败', error);
  } finally {
    if (seq === drillSeq) drill.loading = false;
  }
}

function openDrill(title, metric, dim, dimValue) {
  Object.assign(drill, {
    visible: true,
    title,
    rows: [],
    total: 0,
    page: 1,
    query: { beginDate: props.range?.[0], endDate: props.range?.[1], metric, dim, dimValue }
  });
  loadDrill();
}

function openRow(s, row) {
  if (!row.drillDim || !row.total) return;
  openDrill(
    `${s.title} · ${row.drillDim === 'rate' ? row.name : String(row.drillValue).replace('||', ' / ')}`,
    s.metric,
    row.drillDim,
    row.drillValue
  );
}

defineExpose({ openDrill });
</script>

<style scoped lang="scss">
.work-stats {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-height: 160px;
  min-width: 0;
}

.ws-nav {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;

  .el-button + .el-button {
    margin-left: 0;
  }
}

.ws-tip {
  margin-left: auto;
  font-size: 12px;
  color: #94a3b8;
}

.ws-card {
  padding: 12px 16px 16px;
  border: 1px solid #ebeef5;
  border-radius: 6px;
  background: #fff;
  min-width: 0;

  &--consult {
    border-left: 3px solid #409eff;
  }
}

.ws-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
  margin-bottom: 12px;

  h3 {
    margin: 0;
    font-size: 15px;
    font-weight: 700;
    color: #0f172a;
  }

  p {
    margin: 4px 0 0;
    font-size: 12px;
    line-height: 1.6;
    color: #909399;
  }
}

.ws-facts {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
  gap: 8px;
  margin-bottom: 12px;

  div {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 8px 12px;
    border-radius: 4px;
    background: #ecf5ff;
    font-size: 13px;
    color: #475569;
  }

  strong {
    font-size: 16px;
    color: #1d4ed8;
  }
}

.ws-rate-group {
  & + & {
    margin-top: 12px;
  }

  h4 {
    margin: 0 0 6px;
    font-size: 13px;
    color: #475569;
  }
}

.ws-rate-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
  gap: 8px;
}

.ws-rate {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 10px 12px;
  border: 1px solid #ebeef5;
  border-radius: 6px;
  background: #f8fafc;
  text-align: left;
  font: inherit;
  cursor: default;

  &.is-link {
    cursor: pointer;

    &:hover {
      border-color: #409eff;
    }
  }

  span {
    font-size: 13px;
    color: #334155;
  }

  strong {
    font-size: 20px;
    color: #0f172a;
  }

  i {
    display: block;
    width: 100%;
    height: 4px;
    border-radius: 2px;
    background: #e5e7eb;
    overflow: hidden;
  }

  b {
    display: block;
    height: 100%;
    background: #409eff;

    &.warn {
      background: #f59e0b;
    }
  }

  small {
    font-size: 11px;
    line-height: 1.5;
    color: #909399;
  }
}

.ws-body {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 12px;

  &--side {
    grid-template-columns: 320px minmax(0, 1fr);
    align-items: start;
  }
}

@media (max-width: 1100px) {
  .ws-body--side {
    grid-template-columns: minmax(0, 1fr);
  }
}

.ws-chart {
  width: 100%;
  height: 230px;
}

.ws-bar {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;

  i {
    width: 60px;
    height: 6px;
    border-radius: 3px;
    background: #eef2f7;
    overflow: hidden;
  }

  b {
    display: block;
    height: 100%;
    background: #409eff;
  }
}

:deep(.is-link) {
  cursor: pointer;
}

:deep(.is-total td.el-table__cell) {
  font-weight: 700;
  color: #0f766e;
  background: #f0fdfa !important;
}

.ws-pager {
  justify-content: flex-end;
  margin-top: 12px;
}
</style>

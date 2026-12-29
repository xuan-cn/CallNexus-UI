<template>
  <div v-loading="loading" class="ocp">
    <div class="ocp__card ocp__filters">
      <div class="ocp__group">
        <el-date-picker
          v-model="range"
          type="daterange"
          value-format="YYYY-MM-DD"
          start-placeholder="开始日期"
          end-placeholder="结束日期"
          style="width: 240px"
        />
        <el-select v-model="type" clearable placeholder="停水类型" style="width: 120px">
          <el-option v-for="o in OUTAGE_TEMPLATE_OPTIONS" :key="o.value" :label="o.label" :value="o.value" />
        </el-select>
        <el-select v-model="level" clearable placeholder="置信等级" style="width: 120px">
          <el-option label="高置信" value="high" />
          <el-option label="中置信" value="mid" />
          <el-option label="低置信" value="low" />
          <el-option label="未对比" value="none" />
        </el-select>
        <el-input v-model="keyword" clearable placeholder="编号 / 标题 / 范围" style="width: 180px" />
        <el-checkbox v-model="includeVoid">含已作废</el-checkbox>
      </div>
      <div class="ocp__group">
        <span v-if="loadedAt" class="ocp__muted">更新于 {{ loadedAt.slice(11) }}{{ auto ? '，每分钟自动刷新' : '' }}</span>
        <el-switch v-model="auto" active-text="自动刷新" />
        <el-button type="primary" :disabled="!items.length" @click="reportOpen = true">输出汇总报告</el-button>
      </div>
    </div>

    <div class="ocp__card">
      <div class="ocp__title">
        <strong>汇总指标</strong>
        <span class="ocp__muted">
          共 {{ items.length }} 条通知，已完成对比 {{ doneCount }} 条（高 {{ levelCount('high') }} / 中 {{ levelCount('mid') }} / 低
          {{ levelCount('low') }}），汇总指标仅统计已完成对比的通知
        </span>
      </div>
      <div class="ocp__rates">
        <el-tooltip v-for="r in noticeRates" :key="r.label" :content="r.tip" placement="top">
          <div>
            <span>{{ r.label }}</span
            ><b>{{ fmtPct(r.value) }}</b>
          </div>
        </el-tooltip>
      </div>
      <OutageCompareMetrics :metrics="total" />
      <p class="ocp__conclusion">
        <b>分析结论：</b>{{ items.length && !doneCount ? '暂无可对比的通知。请在停水通知中同时维护人工库和 GIS 智能停水库。' : conclusionOf(total) }}
      </p>
    </div>

    <div v-show="doneCount" class="ocp__card">
      <div class="ocp__title">
        <strong>动态对比趋势</strong>
        <span class="ocp__muted">按停水开始时间排列，最多显示最近 20 次</span>
      </div>
      <div ref="chartRef" class="ocp__chart" />
    </div>

    <div class="ocp__card">
      <el-table :data="paged" size="small" empty-text="暂无停水通知">
        <el-table-column label="编号" prop="notice.noticeNo" width="110" />
        <el-table-column label="标题" prop="notice.title" min-width="150" show-overflow-tooltip />
        <el-table-column label="类型" prop="notice.templateLabel" width="80" />
        <el-table-column label="开始时间" width="136">
          <template #default="{ row }">{{ (row.notice.startTime || '—').slice(0, 16) }}</template>
        </el-table-column>
        <el-table-column label="人工库" prop="metrics.manual" width="72" align="center" />
        <el-table-column label="GIS 库" prop="metrics.gis" width="72" align="center" />
        <el-table-column label="一致" prop="metrics.both" width="64" align="center" />
        <el-table-column label="差异" width="64" align="center">
          <template #default="{ row }">{{ row.metrics.comparable ? row.metrics.manualOnly + row.metrics.gisOnly : '—' }}</template>
        </el-table-column>
        <el-table-column v-for="[key, label] in RATE_COLS" :key="key" :label="label" :width="label.length > 3 ? 92 : 70" align="center">
          <template #default="{ row }">{{ fmtPct(row.metrics[key]) }}</template>
        </el-table-column>
        <el-table-column label="置信度" width="116" align="center">
          <template #default="{ row }">
            <el-tag size="small" :type="tagType[row.metrics.level as CompareMetrics['level']]">
              {{ row.metrics.comparable ? `${fmtPct(row.metrics.confidence)} ${row.metrics.levelText}` : row.metrics.levelText }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="220" align="right" fixed="right" class-name="ocp__ops">
          <template #default="{ row }">
            <el-button v-if="canEdit(row.raw)" link type="primary" @click="emit('edit', row.raw)">
              {{ row.metrics.manual ? '维护人工库' : '新增人工库' }}
            </el-button>
            <el-button link type="primary" @click="emit('compare', row.raw, false)">对比分析</el-button>
            <el-button link type="primary" :disabled="!row.metrics.union" @click="emit('compare', row.raw, true)">报告</el-button>
          </template>
        </el-table-column>
      </el-table>
      <el-pagination
        v-model:current-page="page"
        class="ocp__pager"
        small
        background
        layout="total, prev, pager, next"
        :page-size="10"
        :total="items.length"
      />
    </div>

    <OutageCompareDialog v-model="reportOpen" :summary="{ items, scope }" />
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue';
import * as echarts from 'echarts';
import { OUTAGE_TEMPLATE_OPTIONS, listWaterOutageNotices, type WaterOutageNotice } from '@/api/callcenter/water-outage';
import OutageCompareDialog from './OutageCompareDialog.vue';
import OutageCompareMetrics from './OutageCompareMetrics.vue';
import { conclusionOf, countOfNotice, fmtPct, formatNow, metricsOf, sumCounts, summaryItems, type CompareMetrics } from './outageCompare';

const emit = defineEmits<{
  (e: 'compare', row: WaterOutageNotice, report: boolean): void;
  (e: 'edit', row: WaterOutageNotice): void;
}>();

const tagType = { high: 'success', mid: 'warning', low: 'danger', none: 'info' } as const;
const RATE_COLS = [
  ['hitRate', '命中率'],
  ['precision', '准确率'],
  ['missRate', '漏判率'],
  ['overRate', '多判率'],
  ['agreeRate', '综合匹配率'],
  ['diffRate', '差异率']
];
const notices = ref<WaterOutageNotice[]>([]);
const loading = ref(false);
const loadedAt = ref('');
const range = ref<string[] | null>(null);
const type = ref('');
const level = ref('');
const keyword = ref('');
const includeVoid = ref(false);
const auto = ref(true);
const page = ref(1);
const reportOpen = ref(false);
const chartRef = ref<HTMLDivElement>();
let chart: echarts.ECharts | undefined;
let timer: number | undefined;
let observer: ResizeObserver | undefined;

const typeText = (code?: string) => OUTAGE_TEMPLATE_OPTIONS.find((o) => o.value === code)?.label || code || '';
const canEdit = (row: WaterOutageNotice) => row.status === 'DRAFT' || row.status === 'ACTIVE';

const all = computed(() =>
  notices.value
    .map((raw) => ({
      raw,
      notice: { ...raw, templateLabel: raw.templateLabel || typeText(raw.templateCode) },
      metrics: metricsOf(countOfNotice(raw))
    }))
    .sort((a, b) => (b.raw.startTime || b.raw.createTime || '').localeCompare(a.raw.startTime || a.raw.createTime || ''))
);

const items = computed(() => {
  const kw = keyword.value.trim();
  return all.value.filter(({ raw, metrics }) => {
    const day = (raw.startTime || raw.createTime || '').slice(0, 10);
    if (!includeVoid.value && raw.status === 'VOID') return false;
    if (range.value?.length && (day < range.value[0] || day > range.value[1])) return false;
    if (type.value && raw.templateCode !== type.value) return false;
    if (level.value && metrics.level !== level.value) return false;
    return !kw || [raw.noticeNo, raw.title, raw.impactScope].some((v) => String(v || '').includes(kw));
  });
});
const paged = computed(() => items.value.slice((page.value - 1) * 10, page.value * 10));
const done = computed(() => items.value.filter((i) => i.metrics.comparable));
const doneCount = computed(() => done.value.length);
const total = computed(() => metricsOf(sumCounts(done.value.map((i) => i.metrics))));
const noticeRates = computed(() => summaryItems(items.value.map((i) => i.metrics)));
const levelCount = (l: string) => done.value.filter((i) => i.metrics.level === l).length;
const scope = computed(() =>
  [
    `统计时间：${range.value?.length ? range.value.join(' 至 ') : '全部时间'}`,
    `停水类型：${type.value ? typeText(type.value) : '全部'}`,
    ...(level.value ? [`置信等级：${{ high: '高', mid: '中', low: '低', none: '未对比' }[level.value]}`] : []),
    ...(keyword.value.trim() ? [`关键词：${keyword.value.trim()}`] : [])
  ].join('；')
);

watch([range, type, level, keyword, includeVoid], () => (page.value = 1));
watch(items, (list) => (page.value = Math.min(page.value, Math.max(1, Math.ceil(list.length / 10)))));

const reload = async (silent = false) => {
  if (!silent) loading.value = true;
  try {
    const list: WaterOutageNotice[] = [];
    for (let pageNum = 1; pageNum <= 10; pageNum++) {
      const res = await listWaterOutageNotices({ pageNum, pageSize: 200 });
      list.push(...res.rows);
      if (!res.rows.length || list.length >= res.total) break;
    }
    notices.value = list;
    loadedAt.value = formatNow();
  } finally {
    loading.value = false;
  }
};

const renderChart = async () => {
  await nextTick();
  if (!chartRef.value || !doneCount.value) return;
  if (!chart) {
    chart = echarts.init(chartRef.value);
    observer = new ResizeObserver(() => chart?.resize());
    observer.observe(chartRef.value);
  }
  const points = done.value.slice(0, 20).reverse();
  const bar = (name: string, color: string, data: number[]) => ({ name, type: 'bar', stack: 'n', barMaxWidth: 32, color, data });
  chart.setOption({
    tooltip: { trigger: 'axis' },
    legend: { top: 0 },
    grid: { left: 40, right: 50, top: 36, bottom: 28 },
    xAxis: { type: 'category', data: points.map((p) => `${(p.notice.startTime || '').slice(5, 10)} ${p.notice.title || ''}`.slice(0, 16)) },
    yAxis: [
      { type: 'value', name: '户数', minInterval: 1 },
      { type: 'value', name: '置信度', max: 100, axisLabel: { formatter: '{value}%' }, splitLine: { show: false } }
    ],
    series: [
      bar(
        '两库一致',
        '#22c55e',
        points.map((p) => p.metrics.both)
      ),
      bar(
        '仅人工库',
        '#f59e0b',
        points.map((p) => p.metrics.manualOnly)
      ),
      bar(
        '仅GIS库',
        '#3b82f6',
        points.map((p) => p.metrics.gisOnly)
      ),
      {
        name: '置信度',
        type: 'line',
        yAxisIndex: 1,
        color: '#7c3aed',
        symbolSize: 8,
        tooltip: { valueFormatter: (v: number) => `${v}%` },
        data: points.map((p) => p.metrics.confidence)
      }
    ]
  });
  chart.resize();
};
watch(done, renderChart);

onMounted(() => {
  reload();
  timer = window.setInterval(() => {
    if (auto.value && !document.hidden && !loading.value) reload(true).catch(() => undefined);
  }, 60000);
});
onUnmounted(() => {
  window.clearInterval(timer);
  observer?.disconnect();
  chart?.dispose();
});

defineExpose({ reload });
</script>

<style scoped>
.ocp {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.ocp__card {
  padding: 12px;
  border: 1px solid #e8edf3;
  border-radius: 8px;
  background: #fff;
}
.ocp__filters,
.ocp__title {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.ocp__group {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.ocp__title {
  justify-content: flex-start;
  gap: 12px;
  margin-bottom: 10px;
  color: #1f2a37;
  font-size: 14px;
}
.ocp__muted {
  color: #8a94a6;
  font-size: 12px;
}
.ocp__rates {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 8px;
  margin-bottom: 12px;
  color: #1f2a37;
}
.ocp__rates div {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 12px;
  border-radius: 6px;
  background: #f5f8fc;
  cursor: help;
}
.ocp__rates span {
  color: #6b7280;
  font-size: 12px;
}
.ocp__rates b {
  font-size: 17px;
}
.ocp__conclusion {
  margin: 12px 0 0;
  padding: 8px 12px;
  border-left: 3px solid var(--el-color-primary);
  background: #f5f8fc;
  color: #374151;
  font-size: 13px;
  line-height: 1.6;
}
.ocp__chart {
  height: 240px;
}
.ocp :deep(.ocp__ops .el-button) {
  margin-left: 0;
  padding: 0 5px;
}
.ocp__pager {
  justify-content: flex-end;
  margin-top: 8px;
}
</style>

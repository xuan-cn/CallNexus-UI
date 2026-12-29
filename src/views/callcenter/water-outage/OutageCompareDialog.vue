<template>
  <el-dialog
    :model-value="modelValue"
    :title="showingReport ? '对比分析报告' : '动态对比分析'"
    width="min(1080px, 96vw)"
    top="5vh"
    append-to-body
    destroy-on-close
    @update:model-value="(v: boolean) => emit('update:modelValue', v)"
    @open="onOpen"
  >
    <iframe v-if="showingReport" ref="frameRef" class="ocd__frame" :srcdoc="reportHtml" title="对比分析报告" />
    <div v-else-if="data">
      <div class="ocd__head">
        <strong>{{ data.notice.title || '未命名通知' }}</strong>
        <span>{{ data.notice.noticeNo || '未保存' }} · {{ data.notice.startTime || '—' }} 至 {{ data.notice.endTime || '—' }}</span>
      </div>
      <el-alert
        v-if="data.libs.legacy"
        type="warning"
        :closable="false"
        show-icon
        title="该通知为历史数据，当时两库名单合并保存，重合户号可能未被完整记录，结果仅供参考。"
        class="ocd__gap"
      />
      <OutageCompareMetrics :metrics="metrics" :extra="detailItems(rows)" />
      <p class="ocd__conclusion"><b>分析结论：</b>{{ conclusionOf(metrics) }}</p>

      <el-tabs v-model="tab">
        <el-tab-pane label="户号对比明细" name="rows">
          <div class="ocd__tools">
            <el-radio-group v-model="kind" size="small">
              <el-radio-button value="">全部 {{ rows.length }}</el-radio-button>
              <el-radio-button value="both">两库一致 {{ metrics.both }}</el-radio-button>
              <el-radio-button value="manual">仅人工库 {{ metrics.manualOnly }}</el-radio-button>
              <el-radio-button value="gis">仅GIS库 {{ metrics.gisOnly }}</el-radio-button>
            </el-radio-group>
            <el-input v-model="keyword" size="small" clearable placeholder="搜索户号 / 户名 / 表号 / 电话 / 地址" style="width: 260px" />
          </div>
          <el-table :data="paged" size="small" max-height="300" empty-text="暂无户号">
            <el-table-column prop="accountNo" label="户号" min-width="110" />
            <el-table-column label="户名" min-width="100" show-overflow-tooltip>
              <template #default="{ row }">{{ row.accountName || '—' }}</template>
            </el-table-column>
            <el-table-column label="水表编号" min-width="110" show-overflow-tooltip>
              <template #default="{ row }">{{ row.meterNo || '—' }}</template>
            </el-table-column>
            <el-table-column label="联系电话" width="112" show-overflow-tooltip>
              <template #default="{ row }">{{ row.phone || '—' }}</template>
            </el-table-column>
            <el-table-column label="地址" min-width="180" show-overflow-tooltip>
              <template #default="{ row }">{{ row.address || '—' }}</template>
            </el-table-column>
            <el-table-column label="人工库" width="66" align="center">
              <template #default="{ row }">{{ row.kind === 'gis' ? '—' : '✓' }}</template>
            </el-table-column>
            <el-table-column label="GIS 库" width="66" align="center">
              <template #default="{ row }">{{ row.kind === 'manual' ? '—' : '✓' }}</template>
            </el-table-column>
            <el-table-column label="对比结果" width="100" align="center">
              <template #default="{ row }">
                <el-tag size="small" :type="row.kind === 'both' ? 'success' : row.kind === 'manual' ? 'warning' : 'primary'">
                  {{ KIND_TEXT[row.kind as CompareKind] }}
                </el-tag>
              </template>
            </el-table-column>
          </el-table>
          <el-pagination
            v-if="filtered.length > 10"
            v-model:current-page="page"
            class="ocd__pager"
            small
            background
            layout="total, prev, pager, next"
            :page-size="10"
            :total="filtered.length"
          />
        </el-tab-pane>
        <el-tab-pane :label="`历次对比记录（${data.libs.history.length}）`" name="history">
          <el-table :data="history" size="small" max-height="300" empty-text="暂无记录，两库都有数据并保存后自动记录">
            <el-table-column prop="at" label="对比时间" min-width="160" />
            <el-table-column prop="manual" label="人工库" align="center" />
            <el-table-column prop="gis" label="GIS 库" align="center" />
            <el-table-column prop="both" label="两库一致" align="center" />
            <el-table-column v-for="[key, label] in HISTORY_RATES" :key="key" :label="label" align="center">
              <template #default="{ row }">{{ fmtPct(row[key]) }}</template>
            </el-table-column>
            <el-table-column label="置信度" min-width="120" align="center">
              <template #default="{ row }">{{ fmtPct(row.confidence) }}（{{ row.levelText }}）</template>
            </el-table-column>
          </el-table>
        </el-tab-pane>
        <el-tab-pane label="指标说明" name="rules">
          <el-table :data="[...METRIC_RULES, ...DETAIL_RULES, ...SUMMARY_RULES].map(([name, rule]) => ({ name, rule }))" size="small">
            <el-table-column prop="name" label="指标" width="140" />
            <el-table-column prop="rule" label="计算口径" />
          </el-table>
        </el-tab-pane>
      </el-tabs>
    </div>

    <template #footer>
      <template v-if="showingReport">
        <el-button v-if="!summary" @click="showingReport = false">返回对比</el-button>
        <el-button :disabled="!hasData" @click="exportCsv">导出数据表</el-button>
        <el-button @click="printReport">打印 / 存为 PDF</el-button>
        <el-button type="primary" @click="downloadDoc">下载报告（Word）</el-button>
      </template>
      <template v-else>
        <el-button @click="emit('update:modelValue', false)">关闭</el-button>
        <el-button v-if="editable" @click="emit('edit')">维护人工库 / GIS 库</el-button>
        <el-button :disabled="!hasData" @click="exportCsv">导出数据表</el-button>
        <el-button type="primary" :disabled="!hasData" @click="openReport">输出报告</el-button>
      </template>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import FileSaver from 'file-saver';
import type { WaterOutageAccountItem } from '@/api/callcenter/water-outage';
import OutageCompareMetrics from './OutageCompareMetrics.vue';
import {
  DETAIL_RULES,
  KIND_TEXT,
  METRIC_RULES,
  SUMMARY_RULES,
  detailItems,
  buildNoticeReport,
  buildRowsCsv,
  buildSummaryCsv,
  buildSummaryReport,
  compareRows,
  conclusionOf,
  countLibs,
  fmtPct,
  formatNow,
  metricsOf,
  type AccountLibs,
  type CompareKind,
  type ReportNotice,
  type SummaryItem
} from './outageCompare';

const props = defineProps<{
  modelValue: boolean;
  data?: { notice: ReportNotice; libs: AccountLibs; accounts: WaterOutageAccountItem[] } | null;
  summary?: { items: SummaryItem[]; scope: string } | null;
  report?: boolean;
  editable?: boolean;
}>();
const emit = defineEmits<{ (e: 'update:modelValue', v: boolean): void; (e: 'edit'): void }>();

const HISTORY_RATES = [
  ['hitRate', '命中率'],
  ['precision', '准确率'],
  ['agreeRate', '综合匹配率'],
  ['diffRate', '差异率']
];
const tab = ref('rows');
const kind = ref('');
const keyword = ref('');
const page = ref(1);
const showingReport = ref(false);
const reportHtml = ref('');
const frameRef = ref<HTMLIFrameElement>();

const metrics = computed(() => metricsOf(props.data ? countLibs(props.data.libs) : { manual: 0, gis: 0, both: 0 }));
const rows = computed(() => (props.data ? compareRows(props.data.accounts, props.data.libs) : []));
const history = computed(() => (props.data?.libs.history || []).map((h) => ({ at: h.at, ...metricsOf(h) })));
const hasData = computed(() => (props.summary ? props.summary.items.length > 0 : rows.value.length > 0));
const filtered = computed(() => {
  const kw = keyword.value.trim().toLowerCase();
  return rows.value.filter(
    (r) =>
      (!kind.value || r.kind === kind.value) &&
      (!kw ||
        [r.accountNo, r.accountName, r.meterNo, r.phone, r.address].some((v) =>
          String(v || '')
            .toLowerCase()
            .includes(kw)
        ))
  );
});
const paged = computed(() => filtered.value.slice((page.value - 1) * 10, page.value * 10));
watch([kind, keyword], () => (page.value = 1));

const openReport = () => {
  const d = props.data;
  if (props.summary) reportHtml.value = buildSummaryReport(props.summary.items, props.summary.scope);
  else if (d) reportHtml.value = buildNoticeReport(d.notice, d.libs, d.accounts);
  showingReport.value = true;
};

const onOpen = () => {
  tab.value = 'rows';
  kind.value = '';
  keyword.value = '';
  page.value = 1;
  showingReport.value = false;
  if ((props.summary || props.report) && hasData.value) openReport();
};

const fileName = () =>
  props.summary ? `停水对比分析汇总报告_${formatNow().slice(0, 10)}` : `停水对比分析报告_${props.data?.notice.noticeNo || formatNow().slice(0, 10)}`;

const downloadDoc = () => FileSaver.saveAs(new Blob(['\ufeff', reportHtml.value], { type: 'application/msword' }), `${fileName()}.doc`);
const exportCsv = () => {
  const csv = props.summary ? buildSummaryCsv(props.summary.items) : buildRowsCsv(rows.value);
  FileSaver.saveAs(new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' }), `${fileName().replace('报告', '明细')}.csv`);
};
const printReport = () => {
  frameRef.value?.contentWindow?.focus();
  frameRef.value?.contentWindow?.print();
};
</script>

<style scoped>
.ocd__frame {
  display: block;
  width: 100%;
  height: 68vh;
  border: 1px solid #e8edf3;
  border-radius: 6px;
}
.ocd__head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 10px;
  margin-bottom: 12px;
}
.ocd__head strong {
  color: #1f2a37;
  font-size: 15px;
}
.ocd__head span {
  color: #8a94a6;
  font-size: 12px;
}
.ocd__gap {
  margin-bottom: 10px;
}
.ocd__conclusion {
  margin: 12px 0 6px;
  padding: 8px 12px;
  border-left: 3px solid var(--el-color-primary);
  background: #f5f8fc;
  color: #374151;
  font-size: 13px;
  line-height: 1.6;
}
.ocd__tools {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 8px;
}
.ocd__pager {
  justify-content: flex-end;
  margin-top: 8px;
}
</style>

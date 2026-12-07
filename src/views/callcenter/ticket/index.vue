<template>
  <div ref="pageRef" class="ticket-page" :class="{ 'is-drafts': !showTicketList }">
    <el-card ref="filterRef" class="ticket-panel ticket-panel--filter" shadow="never">
      <div class="filter-top">
        <div class="kind-switch" role="tablist" aria-label="工单类型">
          <button
            v-for="item in kindTabs"
            :key="item.name"
            type="button"
            role="tab"
            class="kind-switch__item"
            :class="{ 'is-active': activeTab === item.name }"
            :aria-selected="activeTab === item.name"
            :title="kindHints[item.name]"
            @click="handleMainTabChange(item.name)"
          >
            {{ item.label }}
          </button>
          <template v-if="canViewAiDrafts">
            <span class="kind-switch__divider" aria-hidden="true" />
            <button
              type="button"
              role="tab"
              class="kind-switch__item kind-switch__item--ai"
              :class="{ 'is-active': activeTab === 'aiDrafts' }"
              :aria-selected="activeTab === 'aiDrafts'"
              :title="kindHints.aiDrafts"
              @click="handleMainTabChange('aiDrafts')"
            >
              智能体草稿
            </button>
          </template>
        </div>
        <el-tooltip v-if="showTicketList" :content="kindHint" placement="bottom-end">
          <button type="button" class="filter-hint-btn" aria-label="说明">说明</button>
        </el-tooltip>
      </div>

      <el-form
        v-if="showTicketList"
        :model="query"
        size="small"
        label-width="72px"
        class="ticket-query-form"
      >
        <el-form-item label="工单编号">
          <el-input v-model="query.ticketNo" clearable @keyup.enter="load" />
        </el-form-item>
        <el-form-item label="来电号码">
          <el-input v-model="query.callerNumber" clearable @keyup.enter="load" />
        </el-form-item>
        <el-form-item label="状态">
          <el-select v-model="query.ticketStatus" clearable>
            <el-option label="待处理" value="OPEN" /><el-option label="处理中" value="PROCESSING" />
            <el-option label="已办结" value="RESOLVED" /><el-option label="已关闭" value="CLOSED" />
          </el-select>
        </el-form-item>
        <el-form-item label="紧急程度">
          <el-select v-model="query.urgencyCode" clearable placeholder="全部">
            <el-option v-for="level in urgencyLevels" :key="String(level.id)" :label="level.levelName" :value="level.levelCode" />
          </el-select>
        </el-form-item>
        <el-form-item v-if="showDispatchNode" label="当前节点">
          <el-select v-model="query.dispatchStatus" clearable placeholder="全部">
            <el-option label="可办结/回访（已上报）" value="READY_CLOSE_VISIT" />
            <el-option label="未推送" value="未推送" />
            <el-option v-for="step in WATER_DISPATCH_STEPS" :key="step" :label="step" :value="step" />
            <el-option label="终止" value="终止" />
          </el-select>
        </el-form-item>
        <el-form-item label="创建时间">
          <el-date-picker
            v-model="createTimeRange"
            type="daterange"
            unlink-panels
            clearable
            range-separator="-"
            start-placeholder="开始"
            end-placeholder="结束"
            value-format="YYYY-MM-DD"
            class="query-date-range"
          />
        </el-form-item>
        <!-- 仅多模板时露出；单模板（如西宁供水）后台静默用，避免座席再选一次 -->
        <el-form-item v-if="showTemplateFilter" label="字段模板">
          <el-select v-model="query.templateId" clearable filterable placeholder="可选" @change="handleTemplateChange">
            <el-option v-for="template in ticketTemplates" :key="template.id" :label="template.templateName" :value="template.id" />
          </el-select>
        </el-form-item>
        <DynamicQueryFields v-model="dynamicQueryValues" :fields="querySchemaFields" @search="handleSearch" />
        <el-form-item class="query-actions">
          <el-button type="primary" @click="handleSearch">查询</el-button>
          <el-button @click="resetQuery">重置</el-button>
        </el-form-item>
      </el-form>
    </el-card>

    <template v-if="showTicketList">
    <el-card class="ticket-panel ticket-panel--list" shadow="never">
      <div ref="toolbarRef" class="table-toolbar">
        <div class="table-toolbar__title">
          <span class="table-toolbar__badge" :data-kind="activeTab" />
          <strong>{{ currentKindLabel }}</strong>
          <span class="table-toolbar__count">共 {{ total }} 条</span>
        </div>
        <div class="table-toolbar__actions">
          <el-button plain size="small" @click="exportCurrentTickets">导出</el-button>
          <el-button v-hasPermi="['callcenter:ticket-urgency:manage']" plain size="small" @click="urgencyManagerVisible = true">紧急程度配置</el-button>
          <el-button v-if="canManageRouting" plain size="small" @click="routingDrawer?.openSettings()">转派配置</el-button>
        </div>
      </div>
      <div ref="tableWrapRef" class="table-wrap">
      <el-table
        v-loading="loading && !rows.length"
        element-loading-text="加载中"
        :data="rows"
        size="small"
        class="ticket-table"
        :class="{ 'is-refreshing': loading && rows.length }"
        :height="tableHeight"
        :row-class-name="ticketRowClass"
      >
        <el-table-column label="工单编号" min-width="190" fixed="left">
          <template #default="{ row }"
            ><el-button link type="primary" @click="showDetail(row)">{{ row.ticketNo }}</el-button></template
          >
        </el-table-column>
        <el-table-column label="工单标题" min-width="180" show-overflow-tooltip fixed="left">
          <template #default="{ row }">{{ row.title || '-' }}</template>
        </el-table-column>
        <el-table-column label="当前节点" width="100" align="center" fixed="left">
          <template #default="{ row }">
            <el-tag
              v-if="showDispatchNode && isFormalTicket(row)"
              size="small"
              effect="light"
              :type="dispatchStatusTagType(dispatchStatusOf(row))"
              :title="nodeTitleOf(row)"
            >
              {{ dispatchStatusOf(row) }}
            </el-tag>
            <span v-else class="text-muted">—</span>
          </template>
        </el-table-column>
        <el-table-column v-if="activeTab === 'ALL'" label="工单类型" width="100" align="center">
          <template #default="{ row }">
            <el-tag size="small" :type="ticketKindTagType(row.ticketKind)" effect="light">{{ ticketKindLabel(row.ticketKind) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="紧急程度" width="110" align="center">
          <template #default="{ row }">
            <el-dropdown v-if="canChangeUrgency" trigger="click" @command="(levelId) => changeUrgency(row, levelId)">
              <span class="urgency-trigger">
                <el-tag effect="light" size="small" :style="urgencyTagStyle(row)">{{ row.urgencyName || '普通' }}</el-tag>
              </span>
              <template #dropdown>
                <el-dropdown-menu>
                  <el-dropdown-item v-for="level in urgencyLevels" :key="String(level.id)" :command="level.id" :disabled="String(level.id) === String(row.urgencyLevelId)">
                    <span class="urgency-menu-dot" :style="{ backgroundColor: level.tagColor }" />{{ level.levelName }}
                  </el-dropdown-item>
                </el-dropdown-menu>
              </template>
            </el-dropdown>
            <el-tag v-else effect="light" size="small" :style="urgencyTagStyle(row)">{{ row.urgencyName || '普通' }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="90" align="center">
          <template #default="{ row }">
            <el-tag size="small" effect="light" :type="ticketStatusTagType(row.ticketStatus)">{{ ticketStatusLabel(row.ticketStatus) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="回访方式" width="88" align="center" show-overflow-tooltip>
          <template #default="{ row }">{{ visitModeLabel(row.visitMode) }}</template>
        </el-table-column>
        <el-table-column label="回访状态" width="96" align="center">
          <template #default="{ row }">
            <el-tag size="small" effect="light" :type="visitStatusTagType(row.visitStatus)">{{ visitStatusLabel(row.visitStatus) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="业务类型" min-width="100" show-overflow-tooltip>
          <template #default="{ row }">{{ row.bizCategoryLabel || row.bizCategory || '-' }}</template>
        </el-table-column>
        <el-table-column label="业务主题" min-width="120" show-overflow-tooltip>
          <template #default="{ row }">{{ row.bizTopicLabel || row.bizTopic || '-' }}</template>
        </el-table-column>
        <el-table-column label="转办部门" min-width="120" show-overflow-tooltip>
          <template #default="{ row }">{{ row.assignDeptName || (isFormalTicket(row) && row.suggestedDeptName) || '-' }}</template>
        </el-table-column>
        <el-table-column label="来电号码" prop="callerNumber" min-width="130" />
        <el-table-column label="户号" min-width="120" show-overflow-tooltip>
          <template #default="{ row }">{{ row.accountNo || '-' }}</template>
        </el-table-column>
        <el-table-column v-for="field in listVisibleTicketFields" :key="field.fieldCode" :label="field.fieldName" min-width="110" show-overflow-tooltip>
          <template #default="{ row }">{{ formatDynamicFieldValue(row.formData?.[field.fieldCode], field) }}</template>
        </el-table-column>
        <el-table-column label="创建时间" prop="createTime" min-width="160" />
        <el-table-column label="操作" fixed="right" width="164" class-name="ticket-operation-column">
          <template #default="{ row }">
            <el-button link type="primary" @click="showDetail(row)">处理</el-button>
            <el-button v-if="isFormalTicket(row) && !row.assignDeptName && row.ticketStatus === 'OPEN'" link type="primary" @click="routingDrawer?.openTicket(row.id)">修改部门</el-button>
            <el-button v-if="row.ticketStatus === 'RESOLVED'" link type="success" @click="close(row)">关闭</el-button>
          </template>
        </el-table-column>
      </el-table>
      </div>
      <div ref="pagerRef" class="ticket-pager">
        <pagination :total="total" v-model:page="query.pageNum" v-model:limit="query.pageSize" @pagination="load" />
      </div>
    </el-card>
    <TicketUrgencyManager v-model="urgencyManagerVisible" @changed="handleUrgencyConfigChanged" />
    </template>
    <AiTicketDraftReview v-else-if="activeTab === 'aiDrafts' && canViewAiDrafts" @open-ticket="openCreatedTicket" />
    <TicketRoutingDrawer ref="routingDrawer" :templates="ticketTemplates" @department-changed="load" />
  </div>
</template>

<script setup name="TicketManagement" lang="ts">
import {
  closeTicket,
  exportTickets,
  listTicketUrgencyLevels,
  searchTickets,
  type TicketQuery,
  type TicketUrgencyLevelVO,
  type TicketVO,
  updateTicketUrgency
} from '@/api/callcenter/ticket';
import { getFormQuerySchema, listFormTemplates } from '@/api/callcenter/form-template';
import type { FormQueryField, FormTemplate } from '@/api/callcenter/form-template/types';
import DynamicQueryFields from '@/components/callcenter/DynamicQueryFields.vue';
import { buildDynamicFilters, formatDynamicFieldValue } from '@/utils/callcenter/dynamic-form-query';
import { ElMessage, ElMessageBox } from 'element-plus';
import AiTicketDraftReview from './AiTicketDraftReview.vue';
import FileSaver from 'file-saver';
import TicketUrgencyManager from './TicketUrgencyManager.vue';
import TicketRoutingDrawer from './TicketRoutingDrawer.vue';
import { checkPermi } from '@/utils/permission';
import { WATER_DISPATCH_STEPS } from '@/api/callcenter/water-integration';
import { ticketKindLabel, visitModeLabel, visitStatusLabel, visitStatusTagType } from '@/utils/callcenter/ticketLabels';

const route = useRoute();
const router = useRouter();
const loading = ref(false);
const rows = ref<TicketVO[]>([]);
const total = ref(0);
const urgencyManagerVisible = ref(false);
const urgencyLevels = ref<TicketUrgencyLevelVO[]>([]);
const canChangeUrgency = checkPermi(['callcenter:ticket:update-urgency']);
const canManageRouting = checkPermi(['callcenter:ticket-routing:manage']);
const routingDrawer = ref<InstanceType<typeof TicketRoutingDrawer>>();
const query = reactive<TicketQuery>({ pageNum: 1, pageSize: 20, ticketKind: 'formal' });
/** 创建时间区间（日期）；查询时展开为起止时分秒 */
const createTimeRange = ref<[string, string] | undefined>();
const syncCreateTimeRange = () => {
  const range = createTimeRange.value;
  query.createTimeBegin = range?.[0] ? `${range[0]} 00:00:00` : undefined;
  query.createTimeEnd = range?.[1] ? `${range[1]} 23:59:59` : undefined;
};
watch(createTimeRange, syncCreateTimeRange);
const pageRef = ref<HTMLElement>();
const filterRef = ref<{ $el?: HTMLElement } | HTMLElement>();
const toolbarRef = ref<HTMLElement>();
const tableWrapRef = ref<HTMLElement>();
const pagerRef = ref<HTMLElement>();
const tableHeight = ref(360);
let tableWrapObserver: ResizeObserver | undefined;
let heightRaf = 0;
let loadSeq = 0;
const updateTableHeight = () => {
  if (heightRaf) cancelAnimationFrame(heightRaf);
  heightRaf = requestAnimationFrame(() => {
    heightRaf = 0;
    const wrap = tableWrapRef.value;
    if (!wrap) return;
    // 表格只吃 table-wrap 的高度，分页在下方独立占位，不会被挤没
    const next = Math.max(200, wrap.clientHeight);
    if (next !== tableHeight.value) tableHeight.value = next;
  });
};
const bindTableWrapObserver = () => {
  tableWrapObserver?.disconnect();
  if (!tableWrapRef.value || typeof ResizeObserver === 'undefined') return;
  tableWrapObserver = new ResizeObserver(() => updateTableHeight());
  tableWrapObserver.observe(tableWrapRef.value);
};
const ticketTemplates = ref<FormTemplate[]>([]);
const querySchemaFields = ref<FormQueryField[]>([]);
const dynamicQueryValues = ref<Record<string, unknown>>({});
/** 只有 1 个工单模板时不展示「字段模板」下拉 */
const showTemplateFilter = computed(() => ticketTemplates.value.length > 1);
const activeListTemplate = computed(() => {
  if (query.templateId) {
    return ticketTemplates.value.find((template) => String(template.id) === String(query.templateId));
  }
  return ticketTemplates.value.length === 1 ? ticketTemplates.value[0] : undefined;
});
const listVisibleTicketFields = computed(() =>
  (activeListTemplate.value?.fields || [])
    .filter((field) => field.enabled !== false && field.listVisible)
    .sort((first, second) => (first.sortOrder || 0) - (second.sortOrder || 0))
);
/** formal | simple | ALL | aiDrafts（信息反馈已并入简易） */
const activeTab = ref('formal');
const showTicketList = computed(() => activeTab.value !== 'aiDrafts');
const canViewAiDrafts = checkPermi(['callcenter:ai-ticket-draft:list']);
const kindTabs = [
  { name: 'formal', label: '正式工单' },
  { name: 'simple', label: '简易工单' },
  { name: 'ALL', label: '全部工单' }
] as const;
const currentKindLabel = computed(() => {
  if (activeTab.value === 'aiDrafts') return '智能体草稿审核';
  return kindTabs.find((item) => item.name === activeTab.value)?.label || '工单列表';
});
const kindHints: Record<string, string> = {
  formal: '正式工单处理与查询；建单请在来电弹屏完成',
  simple: '简易办结（含原信息反馈）查询；建单请在来电弹屏完成',
  ALL: '全部工单合并查看；建单请在来电弹屏完成',
  aiDrafts: '审核智能体根据通话自动生成的工单草稿，通过后写入正式业务单'
};
const kindHint = computed(() => kindHints[activeTab.value] || '');
const showDispatchNode = computed(() => activeTab.value === 'formal' || activeTab.value === 'ALL');
const ticketKindTagType = (kind?: string): 'primary' | 'success' | 'warning' | 'info' => {
  if (kind === 'simple' || kind === 'feedback') return 'success';
  return 'primary';
};
type ListCacheItem = { rows: TicketVO[]; total: number };
const listCache = new Map<string, ListCacheItem>();
const listCacheKey = () =>
  [
    query.ticketKind || 'ALL',
    query.pageNum,
    query.pageSize,
    query.ticketNo || '',
    query.callerNumber || '',
    query.ticketStatus || '',
    query.urgencyCode || '',
    query.dispatchStatus || '',
    query.createTimeBegin || '',
    query.createTimeEnd || '',
    query.templateId || '',
    JSON.stringify(query.dynamicFilters || [])
  ].join('|');
const applyCache = (key: string) => {
  const cached = listCache.get(key);
  if (!cached) return false;
  rows.value = cached.rows;
  total.value = cached.total;
  return true;
};
const handleMainTabChange = (name: string | number) => {
  const tab = String(name);
  if (activeTab.value === tab) return;
  const leavingDrafts = activeTab.value === 'aiDrafts';
  const enteringDrafts = tab === 'aiDrafts';
  activeTab.value = tab;
  if (enteringDrafts) {
    nextTick(() => {
      bindTableWrapObserver();
      updateTableHeight();
    });
    return;
  }
  query.ticketKind = tab === 'ALL' ? 'ALL' : tab;
  query.pageNum = 1;
  if (tab !== 'formal' && tab !== 'ALL') {
    query.dispatchStatus = undefined;
  }
  query.dynamicFilters = buildDynamicFilters(querySchemaFields.value, dynamicQueryValues.value);
  const key = listCacheKey();
  // 有缓存先秒切，后台静默刷新，避免表格空白/整表 loading
  const hit = applyCache(key);
  nextTick(() => {
    if (leavingDrafts) bindTableWrapObserver();
    updateTableHeight();
  });
  void load({ soft: hit });
};
const loadUrgencyLevels = async () => {
  const response = await listTicketUrgencyLevels();
  urgencyLevels.value = response.data || [];
};
const load = async (options?: { soft?: boolean }) => {
  const seq = ++loadSeq;
  const soft = Boolean(options?.soft);
  if (!soft) loading.value = true;
  else if (!rows.value.length) loading.value = true;
  try {
    syncCreateTimeRange();
    query.dynamicFilters = buildDynamicFilters(querySchemaFields.value, dynamicQueryValues.value);
    const key = listCacheKey();
    const response = await searchTickets(query);
    if (seq !== loadSeq) return;
    rows.value = response.rows;
    total.value = response.total;
    listCache.set(key, { rows: response.rows, total: response.total });
  } finally {
    if (seq === loadSeq) loading.value = false;
  }
};
const exportCurrentTickets = async () => {
  syncCreateTimeRange();
  const data = {
    ...query,
    dynamicFilters: buildDynamicFilters(querySchemaFields.value, dynamicQueryValues.value)
  };
  const blob = await exportTickets(data);
  FileSaver.saveAs(blob, `工单资料_${Date.now()}.xlsx`);
};
const handleSearch = () => {
  query.pageNum = 1;
  load();
};
const handleTemplateChange = async () => {
  querySchemaFields.value = [];
  dynamicQueryValues.value = {};
  if (query.templateId) {
    querySchemaFields.value = (await getFormQuerySchema(query.templateId)).data?.fields || [];
  }
  handleSearch();
};
const resetQuery = () => {
  query.pageNum = 1;
  query.ticketNo = '';
  query.callerNumber = '';
  query.ticketStatus = undefined;
  query.urgencyCode = undefined;
  query.dispatchStatus = undefined;
  // 保留字段模板与动态筛选项，只清空已填值，避免重置后条件行变少
  query.createTimeBegin = undefined;
  query.createTimeEnd = undefined;
  createTimeRange.value = undefined;
  query.ticketKind = activeTab.value === 'aiDrafts' || activeTab.value === 'ALL' ? 'ALL' : activeTab.value;
  query.dynamicFilters = [];
  dynamicQueryValues.value = {};
  load();
};
const urgencyTagStyle = (ticket: TicketVO) => {
  const color = ticket.urgencyColor || '#909399';
  return { color, borderColor: color, backgroundColor: `${color}24` };
};
const ticketRowClass = ({ row }: { row: TicketVO }) => {
  const name = row.urgencyName || '';
  const code = String(row.urgencyCode || '').toUpperCase();
  const weight = Number(row.urgencyWeight || 0);
  // 仅「非常紧急/特急」整行红色提示；紧急/普通保持原样
  if (name.includes('非常紧急') || name.includes('特急') || code === 'CRITICAL' || weight >= 80) {
    return 'ticket-critical-row';
  }
  return '';
};
const changeUrgency = async (ticket: TicketVO, levelId: string | number) => {
  await updateTicketUrgency(ticket.id, levelId);
  ElMessage.success('工单紧急程度已更新');
  listCache.clear();
  await load();
};
const handleUrgencyConfigChanged = async () => {
  listCache.clear();
  await Promise.all([loadUrgencyLevels(), load()]);
};
const openProcessPage = (id: string | number) => {
  router.push(`/callcenter/ticket/process/${id}`);
};
const showDetail = (row: TicketVO) => openProcessPage(row.id);
const ticketStatusLabel = (status?: string) =>
  ({ OPEN: '待处理', PROCESSING: '处理中', RESOLVED: '已办结', CLOSED: '已关闭' } as Record<string, string>)[status || ''] || status || '-';
const ticketStatusTagType = (status?: string): 'primary' | 'success' | 'warning' | 'info' | 'danger' => {
  if (status === 'OPEN') return 'warning';
  if (status === 'PROCESSING') return 'primary';
  if (status === 'RESOLVED') return 'success';
  return 'info';
};
const isFormalTicket = (row: TicketVO) => !row.ticketKind || row.ticketKind === 'formal';
const dispatchStatusOf = (row: TicketVO) => {
  if (!isFormalTicket(row)) return '—';
  return row.dispatchStatus || (row.externalTicketNo ? '待签收' : '未推送');
};
const dispatchStatusTagType = (status: string): 'primary' | 'success' | 'warning' | 'info' | 'danger' => {
  if (status === '办结') return 'success';
  if (status === '终止' || status === '未推送') return 'info';
  if (status === '待签收' || status === '上报') return 'warning';
  if (status === '处理中' || status === '进场' || status === '派工' || status === '已签收') return 'primary';
  return 'info';
};
const nodeTitleOf = (row: TicketVO) => {
  const status = dispatchStatusOf(row);
  if (status === '未推送') return '尚未进入二级流程';
  if (status === '终止') return '已终止';
  if (status === '—' || !status) return '';
  if (status === '办结') return `已完成 · ${WATER_DISPATCH_STEPS.length}/${WATER_DISPATCH_STEPS.length} · 可回访`;
  if (status.includes('上报')) return `第 ${WATER_DISPATCH_STEPS.indexOf('上报') + 1} 步 / 共 ${WATER_DISPATCH_STEPS.length} 步 · 可办结/回访`;
  const index = WATER_DISPATCH_STEPS.indexOf(status as (typeof WATER_DISPATCH_STEPS)[number]);
  return index < 0 ? status : `第 ${index + 1} 步 / 共 ${WATER_DISPATCH_STEPS.length} 步`;
};
const close = async (ticket: TicketVO) => {
  await ElMessageBox.confirm(`确认关闭工单 ${ticket.ticketNo} 吗？`, '关闭工单', { type: 'warning' });
  await closeTicket(ticket.id);
  ElMessage.success('工单已关闭');
  listCache.clear();
  await load();
};
const openCreatedTicket = (id: string | number) => {
  openProcessPage(id);
};
onMounted(async () => {
  window.addEventListener('resize', updateTableHeight);
  const [templates] = await Promise.all([listFormTemplates('TICKET'), loadUrgencyLevels(), load()]);
  ticketTemplates.value = (templates.data || []).filter((template) => template.enabled);
  // 单模板：不展示下拉、不把 templateId 带进列表查询（避免滤掉旧单），只预载动态筛选项
  if (ticketTemplates.value.length === 1) {
    query.templateId = undefined;
    try {
      querySchemaFields.value = (await getFormQuerySchema(ticketTemplates.value[0].id)).data?.fields || [];
    } catch {
      querySchemaFields.value = [];
    }
  }
  if (route.query.id) {
    openProcessPage(String(route.query.id));
  }
  await nextTick();
  bindTableWrapObserver();
  updateTableHeight();
});
onBeforeUnmount(() => {
  window.removeEventListener('resize', updateTableHeight);
  tableWrapObserver?.disconnect();
  if (heightRaf) cancelAnimationFrame(heightRaf);
  loadSeq += 1;
});
watch(
  () => route.query.id,
  (id) => {
    if (!id) return;
    openProcessPage(String(id));
  }
);
</script>

<style scoped>
.ticket-page {
  --ticket-ink: #1f2a44;
  --ticket-muted: #64748b;
  --ticket-line: #d9e2ec;
  --ticket-soft: #f4f7fb;
  --ticket-panel: #ffffff;
  --ticket-accent: #3b82f6;
  --ticket-accent-soft: #eff6ff;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 8px;
  height: calc(100vh - 84px);
  padding: 8px 10px 10px;
  overflow: hidden;
  background: linear-gradient(180deg, #eef4ff 0%, #f5f7fa 120px, #f5f7fa 100%);
}

.kind-switch {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
  min-width: 0;
  padding-bottom: 2px;
  border-bottom: 1px solid #e8edf3;
}

.kind-switch__item {
  position: relative;
  height: 32px;
  padding: 0 12px;
  border: none;
  border-radius: 6px 6px 0 0;
  background: transparent;
  color: #64748b;
  font-size: 13px;
  line-height: 32px;
  cursor: pointer;
  transition:
    color 0.15s ease,
    background-color 0.15s ease;
}

.kind-switch__item:hover {
  color: #1d4ed8;
  background: #eff6ff;
}

.kind-switch__item.is-active {
  color: #1d4ed8;
  font-weight: 600;
  background: #dbeafe;
}

.kind-switch__item.is-active::after {
  content: '';
  position: absolute;
  left: 8px;
  right: 8px;
  bottom: -3px;
  height: 2px;
  border-radius: 2px 2px 0 0;
  background: #2563eb;
}

.kind-switch__item--ai:hover {
  color: #0f766e;
  background: #ecfdf5;
}

.kind-switch__item--ai.is-active {
  color: #0f766e;
  background: #d1fae5;
}

.kind-switch__item--ai.is-active::after {
  background: #10b981;
}

.kind-switch__divider {
  width: 1px;
  height: 14px;
  margin: 0 4px;
  background: #cbd5e1;
}

.ticket-panel {
  margin-bottom: 0;
  border: 1px solid #e8edf3;
  border-radius: 8px;
  background: var(--ticket-panel);
}

.ticket-panel :deep(.el-card__body) {
  padding: 10px 12px;
}

.table-wrap :deep(.el-table th.el-table__cell) {
  color: #64748b;
  font-weight: 600;
  background: #f8fafc;
}

.table-wrap :deep(.el-table .el-table__cell) {
  padding: 8px 0;
}

.ticket-panel--filter {
  flex-shrink: 0;
}

.ticket-panel--filter :deep(.el-card__body) {
  padding: 8px 12px 4px;
}

.ticket-panel--list {
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.ticket-panel--list :deep(.el-card__body) {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
  height: 100%;
  padding-bottom: 4px;
  overflow: hidden;
}

.table-wrap {
  flex: 1 1 auto;
  min-height: 0;
  overflow: hidden;
}
.table-wrap :deep(.el-table) {
  --el-table-border-color: #e5eaf2;
}
.table-wrap :deep(.el-table__body-wrapper),
.table-wrap :deep(.el-scrollbar__wrap) {
  overflow-x: auto !important;
}

.ticket-pager {
  flex: 0 0 auto;
  min-height: 44px;
  margin-top: 4px;
  overflow: hidden;
}

.ticket-pager :deep(.pagination-container) {
  margin: 0 !important;
  padding: 4px 0 0 !important;
  overflow: hidden;
}

.ticket-pager :deep(.el-pagination) {
  float: none !important;
  justify-content: flex-end;
}

.filter-top {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 10px;
}

.filter-hint-btn {
  flex: none;
  height: 28px;
  padding: 0 8px;
  border: none;
  border-radius: 4px;
  background: transparent;
  color: #94a3b8;
  font-size: 12px;
  line-height: 28px;
  cursor: pointer;
}

.filter-hint-btn:hover {
  color: #64748b;
  background: #f1f5f9;
}

.ticket-query-form {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  column-gap: 12px;
  row-gap: 8px;
  align-items: start;
}

.ticket-query-form :deep(.el-form-item) {
  margin: 0;
  width: 100%;
  min-width: 0;
}

.ticket-query-form :deep(.el-form-item__label) {
  font-size: 12px;
  color: #64748b;
}

.ticket-query-form :deep(.el-form-item__content) {
  min-width: 0;
}

.ticket-query-form :deep(.el-input),
.ticket-query-form :deep(.el-select),
.ticket-query-form :deep(.el-date-editor) {
  width: 100%;
}

.ticket-query-form :deep(.query-date-range.el-date-editor--daterange) {
  width: 100%;
  padding-left: 8px;
  padding-right: 8px;
}

.ticket-query-form :deep(.query-date-range .el-range-input) {
  font-size: 12px;
}

.ticket-query-form :deep(.query-date-range .el-range-separator) {
  width: 14px;
  flex: none;
  padding: 0;
  font-size: 12px;
}

.ticket-query-form :deep(.number-range) {
  width: 100%;
}

.ticket-query-form :deep(.number-range .el-input-number) {
  width: 0;
  flex: 1;
}

.query-actions {
  grid-column: 1 / -1;
  margin: 0;
  justify-self: stretch;
}

.query-actions :deep(.el-form-item__content) {
  margin-left: 0 !important;
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

.ticket-table {
  width: 100%;
  flex: none;
  transition: opacity 0.12s ease;
}

.ticket-table.is-refreshing {
  opacity: 0.72;
  pointer-events: none;
}

.table-toolbar {
  margin-bottom: 8px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  flex-shrink: 0;
}

.table-toolbar__title {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  color: var(--ticket-ink);
}

.table-toolbar__badge {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--ticket-accent);
}

.table-toolbar__badge[data-kind='simple'] { background: #059669; }
.table-toolbar__badge[data-kind='feedback'] { background: #64748b; }
.table-toolbar__badge[data-kind='ALL'] { background: #2563eb; }

.table-toolbar__count {
  color: var(--ticket-muted);
  font-size: 13px;
  font-weight: 400;
}

.table-toolbar__actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.urgency-trigger { cursor: pointer; }
.urgency-menu-dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  margin-right: 7px;
  border-radius: 50%;
}
:deep(.ticket-critical-row > td) {
  background: #fff1f0 !important;
  color: #cf1322 !important;
  font-weight: 600;
}
:deep(.ticket-critical-row td:first-child) {
  box-shadow: inset 4px 0 0 #cf1322;
}
:deep(.ticket-critical-row .el-button.is-link) {
  color: var(--el-color-primary) !important;
}
:deep(.ticket-critical-row.hover-row > td) {
  background: #ffe7e6 !important;
}

:deep(.ticket-operation-column .cell) {
  white-space: nowrap;
}

@media (max-width: 720px) {
  .ticket-page {
    padding: 6px;
  }
  .filter-hint-btn {
    display: none;
  }
}

.text-muted {
  color: #94a3b8;
}
</style>

<template>
  <div ref="pageRef" class="ticket-page" :class="{ 'is-drafts': activeTab === 'aiDrafts' }">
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
          <span v-if="canViewAiDrafts" class="kind-switch__divider" />
          <button
            v-if="canViewAiDrafts"
            type="button"
            role="tab"
            class="kind-switch__item kind-switch__item--ai"
            :class="{ 'is-active': activeTab === 'aiDrafts' }"
            :aria-selected="activeTab === 'aiDrafts'"
            :title="kindHints.aiDrafts"
            @click="handleMainTabChange('aiDrafts')"
          >
           智能体草稿审核
          </button>
        </div>
        <span v-if="activeTab !== 'aiDrafts'" class="filter-hint">{{ kindHint }}</span>
      </div>

      <el-form
        v-if="activeTab !== 'aiDrafts'"
        :model="query"
        inline
        size="small"
        class="ticket-query-form"
      >
        <el-form-item label="工单编号">
          <el-input v-model="query.ticketNo" clearable class="query-control" @keyup.enter="load" />
        </el-form-item>
        <el-form-item label="来电号码">
          <el-input v-model="query.callerNumber" clearable class="query-control" @keyup.enter="load" />
        </el-form-item>
        <el-form-item label="状态">
          <el-select v-model="query.ticketStatus" clearable class="query-control">
            <el-option label="待处理" value="OPEN" /><el-option label="处理中" value="PROCESSING" />
            <el-option label="已办结" value="RESOLVED" /><el-option label="已关闭" value="CLOSED" />
          </el-select>
        </el-form-item>
        <el-form-item label="紧急程度">
          <el-select v-model="query.urgencyCode" clearable placeholder="全部" class="query-control">
            <el-option v-for="level in urgencyLevels" :key="String(level.id)" :label="level.levelName" :value="level.levelCode" />
          </el-select>
        </el-form-item>
        <el-form-item label="字段模板">
          <el-select v-model="query.templateId" clearable filterable placeholder="可选" class="query-control" @change="handleTemplateChange">
            <el-option v-for="template in ticketTemplates" :key="template.id" :label="template.templateName" :value="template.id" />
          </el-select>
        </el-form-item>
        <DynamicQueryFields v-model="dynamicQueryValues" :fields="querySchemaFields" @search="handleSearch" />
        <el-form-item class="query-actions" label=" ">
          <el-button type="primary" @click="handleSearch">查询</el-button>
          <el-button @click="resetQuery">重置</el-button>
        </el-form-item>
      </el-form>
    </el-card>

    <template v-if="activeTab !== 'aiDrafts'">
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
        </div>
      </div>
      <div ref="tableWrapRef" class="table-wrap">
      <el-table
        v-loading="loading"
        :data="rows"
        size="small"
        class="ticket-table"
        :height="tableHeight"
        :row-class-name="ticketRowClass"
        :row-style="ticketRowStyle"
      >
        <el-table-column label="工单编号" min-width="190" fixed="left">
          <template #default="{ row }"
            ><el-button link type="primary" @click="showDetail(row)">{{ row.ticketNo }}</el-button></template
          >
        </el-table-column>
        <el-table-column
          v-if="activeTab === 'formal' || activeTab === 'ALL'"
          label="当前节点"
          width="100"
          align="center"
          fixed="left"
        >
          <template #default="{ row }">
            <el-tooltip
              v-if="isFormalTicket(row)"
              :content="dispatchStepTitle(row)"
              :disabled="!dispatchStepTitle(row)"
              placement="top"
            >
              <el-tag size="small" effect="plain" :type="dispatchStatusTagType(dispatchStatusOf(row))">
                {{ dispatchStatusOf(row) }}
              </el-tag>
            </el-tooltip>
            <span v-else class="text-muted">—</span>
          </template>
        </el-table-column>
        <el-table-column v-if="activeTab === 'ALL'" label="工单类型" width="110" align="center">
          <template #default="{ row }">
            <el-tag size="small" :type="ticketKindTagType(row.ticketKind)" effect="plain">{{ ticketKindLabel(row.ticketKind) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="紧急程度" width="110" align="center">
          <template #default="{ row }">
            <el-dropdown v-if="canChangeUrgency" trigger="click" @command="(levelId) => changeUrgency(row, levelId)">
              <span class="urgency-trigger">
                <el-tag effect="plain" size="small" :style="urgencyTagStyle(row)">{{ row.urgencyName || '普通' }}</el-tag>
              </span>
              <template #dropdown>
                <el-dropdown-menu>
                  <el-dropdown-item v-for="level in urgencyLevels" :key="String(level.id)" :command="level.id" :disabled="String(level.id) === String(row.urgencyLevelId)">
                    <span class="urgency-menu-dot" :style="{ backgroundColor: level.tagColor }" />{{ level.levelName }}
                  </el-dropdown-item>
                </el-dropdown-menu>
              </template>
            </el-dropdown>
            <el-tag v-else effect="plain" size="small" :style="urgencyTagStyle(row)">{{ row.urgencyName || '普通' }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="90" align="center">
          <template #default="{ row }">
            <el-tag size="small" effect="plain" :type="ticketStatusTagType(row.ticketStatus)">{{ ticketStatusLabel(row.ticketStatus) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="回访方式" width="96" align="center">
          <template #default="{ row }">{{ visitModeLabel(row.visitMode) }}</template>
        </el-table-column>
        <el-table-column label="回访状态" width="96" align="center">
          <template #default="{ row }">
            <el-tag size="small" effect="plain" :type="visitStatusTagType(row.visitStatus)">{{ visitStatusLabel(row.visitStatus) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="业务类型" min-width="100" show-overflow-tooltip>
          <template #default="{ row }">{{ row.bizCategory || '-' }}</template>
        </el-table-column>
        <el-table-column label="业务主题" min-width="120" show-overflow-tooltip>
          <template #default="{ row }">{{ row.bizTopic || '-' }}</template>
        </el-table-column>
        <el-table-column label="转办部门" min-width="120" show-overflow-tooltip>
          <template #default="{ row }">{{ row.assignDeptName || '-' }}</template>
        </el-table-column>
        <el-table-column label="来电号码" prop="callerNumber" min-width="130" />
        <el-table-column label="户号" min-width="120" show-overflow-tooltip>
          <template #default="{ row }">{{ row.accountNo || '-' }}</template>
        </el-table-column>
        <el-table-column v-for="field in listVisibleTicketFields" :key="field.fieldCode" :label="field.fieldName" min-width="110" show-overflow-tooltip>
          <template #default="{ row }">{{ formatDynamicFieldValue(row.formData?.[field.fieldCode], field) }}</template>
        </el-table-column>
        <el-table-column label="创建时间" prop="createTime" min-width="160" />
        <el-table-column label="操作" fixed="right" width="120" class-name="ticket-operation-column">
          <template #default="{ row }">
            <el-button link type="primary" @click="showDetail(row)">处理</el-button>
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
    <AiTicketDraftReview v-else @open-ticket="openCreatedTicket" />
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
const query = reactive<TicketQuery>({ pageNum: 1, pageSize: 20, ticketKind: 'formal' });
const pageRef = ref<HTMLElement>();
const filterRef = ref<{ $el?: HTMLElement } | HTMLElement>();
const toolbarRef = ref<HTMLElement>();
const tableWrapRef = ref<HTMLElement>();
const pagerRef = ref<HTMLElement>();
const tableHeight = ref(360);
let tableWrapObserver: ResizeObserver | undefined;
const updateTableHeight = () => {
  nextTick(() => {
    const wrap = tableWrapRef.value;
    if (!wrap) return;
    // 表格只吃 table-wrap 的高度，分页在下方独立占位，不会被挤没
    tableHeight.value = Math.max(200, wrap.clientHeight);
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
const listVisibleTicketFields = computed(() =>
  (ticketTemplates.value.find((template) => String(template.id) === String(query.templateId))?.fields || [])
    .filter((field) => field.enabled !== false && field.listVisible)
    .sort((first, second) => (first.sortOrder || 0) - (second.sortOrder || 0))
);
/** formal | simple | feedback | ALL | aiDrafts */
const activeTab = ref('formal');
const canViewAiDrafts = checkPermi(['callcenter:ai-ticket-draft:list']);
const kindTabs = [
  { name: 'formal', label: '正式工单' },
  { name: 'simple', label: '简易工单' },
  { name: 'feedback', label: '信息反馈' },
  { name: 'ALL', label: '全部工单' }
] as const;
const currentKindLabel = computed(() => {
  if (activeTab.value === 'aiDrafts') return '智能体草稿审核';
  return kindTabs.find((item) => item.name === activeTab.value)?.label || '工单列表';
});
const kindHints: Record<string, string> = {
  formal: '正式工单处理与查询；建单请在来电弹屏完成',
  simple: '简易办结记录查询；建单请在来电弹屏完成',
  feedback: '信息反馈记录查询；建单请在来电弹屏完成',
  ALL: '全部工单合并查看；建单请在来电弹屏完成',
  aiDrafts: '审核智能体根据通话自动生成的工单草稿，通过后写入正式业务单'
};
const kindHint = computed(() => kindHints[activeTab.value] || '');
const ticketKindTagType = (kind?: string): 'primary' | 'success' | 'warning' | 'info' => {
  if (kind === 'simple') return 'success';
  if (kind === 'feedback') return 'info';
  return 'primary';
};
const handleMainTabChange = (name: string | number) => {
  const tab = String(name);
  if (activeTab.value === tab) return;
  activeTab.value = tab;
  if (tab === 'aiDrafts') {
    nextTick(updateTableHeight);
    return;
  }
  query.ticketKind = tab === 'ALL' ? 'ALL' : tab;
  query.pageNum = 1;
  load().finally(() => updateTableHeight());
};
const loadUrgencyLevels = async () => {
  const response = await listTicketUrgencyLevels();
  urgencyLevels.value = response.data || [];
};
const load = async () => {
  loading.value = true;
  try {
    query.dynamicFilters = buildDynamicFilters(querySchemaFields.value, dynamicQueryValues.value);
    const response = await searchTickets(query);
    rows.value = response.rows;
    total.value = response.total;
  } finally {
    loading.value = false;
  }
};
const exportCurrentTickets = async () => {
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
  query.templateId = undefined;
  query.ticketKind = activeTab.value === 'aiDrafts' || activeTab.value === 'ALL' ? 'ALL' : activeTab.value;
  query.dynamicFilters = [];
  querySchemaFields.value = [];
  dynamicQueryValues.value = {};
  load();
};
const urgencyTagStyle = (ticket: TicketVO) => {
  const color = ticket.urgencyColor || '#909399';
  return { color, borderColor: color, backgroundColor: `${color}14` };
};
const ticketRowClass = ({ row }: { row: TicketVO }) => {
  const name = row.urgencyName || '';
  const code = String(row.urgencyCode || '').toUpperCase();
  const weight = Number(row.urgencyWeight || 0);
  // 非常紧急/特急：整行标红；紧急：黑体（普通紧急）
  if (name.includes('非常紧急') || name.includes('特急') || code === 'CRITICAL' || weight >= 80) {
    return 'ticket-critical-row';
  }
  if (name.includes('紧急') || code === 'URGENT' || weight >= 60) {
    return 'ticket-urgent-row';
  }
  return '';
};
const ticketRowStyle = ({ row }: { row: TicketVO }) => ({ '--ticket-urgency-color': row.urgencyColor || '#E6A23C' });
const changeUrgency = async (ticket: TicketVO, levelId: string | number) => {
  await updateTicketUrgency(ticket.id, levelId);
  ElMessage.success('工单紧急程度已更新');
  await load();
};
const handleUrgencyConfigChanged = async () => {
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
const dispatchStepTitle = (row: TicketVO) => {
  const status = dispatchStatusOf(row);
  if (status === '未推送') return '尚未进入二级流程';
  if (status === '终止') return '已终止';
  if (status === '—' || !status) return '';
  if (status === '办结') return `已完成 · ${WATER_DISPATCH_STEPS.length}/${WATER_DISPATCH_STEPS.length}`;
  const index = WATER_DISPATCH_STEPS.indexOf(status as (typeof WATER_DISPATCH_STEPS)[number]);
  if (index < 0) return status;
  return `第 ${index + 1} 步 / 共 ${WATER_DISPATCH_STEPS.length} 步`;
};
const dispatchStatusTagType = (status: string): 'primary' | 'success' | 'warning' | 'info' | 'danger' => {
  if (status === '办结') return 'success';
  if (status === '终止' || status === '未推送') return 'info';
  if (status === '待签收' || status === '上报') return 'warning';
  if (status === '处理中' || status === '进场' || status === '派工' || status === '已签收') return 'primary';
  return 'info';
};
const close = async (ticket: TicketVO) => {
  await ElMessageBox.confirm(`确认关闭工单 ${ticket.ticketNo} 吗？`, '关闭工单', { type: 'warning' });
  await closeTicket(ticket.id);
  ElMessage.success('工单已关闭');
  await load();
};
const openCreatedTicket = (id: string | number) => {
  openProcessPage(id);
};
onMounted(async () => {
  window.addEventListener('resize', updateTableHeight);
  const [templates] = await Promise.all([listFormTemplates('TICKET'), loadUrgencyLevels(), load()]);
  ticketTemplates.value = (templates.data || []).filter((template) => template.enabled);
  // 仅预载唯一模板的动态查询字段，不自动写入 query.templateId，
  // 避免把 template_id 为空的工单全部滤掉（列表会「闪一下又没了」）
  if (ticketTemplates.value.length === 1 && !query.templateId) {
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
});
watch(activeTab, async () => {
  await nextTick();
  bindTableWrapObserver();
  updateTableHeight();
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
  background: #f5f7fa;
}

.kind-switch {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 2px;
  padding: 2px;
  border: 1px solid var(--ticket-line);
  border-radius: 6px;
  background: var(--ticket-soft);
}

.kind-switch__item {
  height: 28px;
  padding: 0 12px;
  border: none;
  border-radius: 4px;
  background: transparent;
  color: #48607a;
  font-size: 13px;
  line-height: 28px;
  cursor: pointer;
  transition: background-color 0.15s ease, color 0.15s ease;
}

.kind-switch__item:hover {
  color: var(--ticket-ink);
  background: rgba(255, 255, 255, 0.8);
}

.kind-switch__item.is-active {
  background: #ffffff;
  color: #2563eb;
  font-weight: 600;
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.08);
}

.kind-switch__item--ai.is-active {
  background: #ecfdf5;
  color: #0f766e;
}

.kind-switch__divider {
  width: 1px;
  height: 14px;
  margin: 0 4px;
  background: #c5d2e0;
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
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 12px;
  margin-bottom: 6px;
}

.filter-hint {
  color: #94a3b8;
  font-size: 12px;
  line-height: 1.4;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: min(480px, 100%);
}

.ticket-query-form {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: 0;
}

.ticket-query-form :deep(.el-form-item) {
  margin-right: 12px;
  margin-bottom: 8px;
}

.ticket-query-form :deep(.el-form-item__label) {
  width: 72px;
  justify-content: flex-end;
  padding-right: 8px;
  font-size: 12px;
  color: #64748b;
}

.query-control {
  width: 160px;
}

.ticket-query-form :deep(.el-input),
.ticket-query-form :deep(.el-select),
.ticket-query-form :deep(.el-date-editor) {
  width: 160px;
}

.ticket-query-form :deep(.el-date-editor--daterange),
.ticket-query-form :deep(.el-date-editor--datetimerange) {
  width: 240px;
}

.ticket-query-form :deep(.number-range) {
  width: 160px;
}

.ticket-query-form :deep(.number-range .el-input-number) {
  width: 72px;
}

.query-actions {
  margin-left: auto;
}

.query-actions :deep(.el-form-item__label) {
  width: 0;
  padding: 0;
  overflow: hidden;
}

.query-actions :deep(.el-form-item__content) {
  display: inline-flex;
  gap: 8px;
}

.ticket-table {
  width: 100%;
  flex: none;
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
:deep(.ticket-urgent-row > td) {
  font-weight: 600;
  color: #1f2937;
  background: #fffaf5 !important;
}
:deep(.ticket-urgent-row td:first-child) {
  box-shadow: inset 3px 0 0 var(--ticket-urgency-color, #e6a23c);
}
:deep(.ticket-critical-row > td) {
  background: #fff7f7 !important;
  color: #1f2937 !important;
  font-weight: 600;
}
:deep(.ticket-critical-row td:first-child) {
  box-shadow: inset 3px 0 0 #ef4444;
}
:deep(.ticket-critical-row.hover-row > td),
:deep(.ticket-urgent-row.hover-row > td) {
  filter: brightness(0.99);
}

:deep(.ticket-operation-column .cell) {
  white-space: nowrap;
}

@media (max-width: 720px) {
  .ticket-page {
    padding: 6px;
  }
  .filter-hint {
    display: none;
  }
}

.text-muted {
  color: #94a3b8;
}
</style>

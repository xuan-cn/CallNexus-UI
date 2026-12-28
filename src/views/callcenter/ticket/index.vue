<template>
  <div class="app-container ticket-page" :class="{ 'is-drafts': !showTicketList }">
    <el-card v-if="showTicketList" class="ticket-panel ticket-panel--filter" shadow="never">
      <div class="filter-top">
        <div class="filter-title">
          <strong>{{ currentKindLabel }}</strong>
          <span>{{ kindHint }}</span>
        </div>
      </div>

      <el-form
        :model="query"
        label-width="72px"
        class="ticket-query-form"
        :class="{ 'is-collapsed': !queryExpanded }"
      >
        <el-form-item label="工单编号">
          <el-input v-model="query.ticketNo" clearable @keyup.enter="handleSearch" />
        </el-form-item>
        <el-form-item label="来电号码">
          <el-input v-model="query.callerNumber" clearable @keyup.enter="handleSearch" />
        </el-form-item>
        <el-form-item label="状态">
          <el-select v-model="statusFilter" clearable placeholder="全部">
            <el-option label="待处理" value="OPEN" />
            <el-option label="处理中" value="PROCESSING" />
            <el-option label="已办结" value="RESOLVED" />
            <el-option label="已关闭" value="CLOSED" />
            <el-option label="已终止" value="TERMINATED" />
            <el-option label="已重发" value="RESENT" />
          </el-select>
        </el-form-item>
        <el-form-item label="工单类型">
          <el-select v-model="query.bizCategory" clearable filterable placeholder="全部">
            <el-option v-for="item in bizCategoryOptions" :key="item" :label="item" :value="item" />
          </el-select>
        </el-form-item>
        <el-form-item label="办理部门">
          <el-select v-model="query.assignDeptName" clearable filterable allow-create default-first-option placeholder="全部">
            <el-option v-for="item in assignDeptOptions" :key="item" :label="item" :value="item" />
          </el-select>
        </el-form-item>
        <el-form-item label="工单来源">
          <el-select
            :model-value="callSourceSelectValue"
            clearable
            filterable
            placeholder="全部"
            @update:model-value="onCallSourceSelect"
          >
            <el-option v-for="item in visibleCallSourceOptions" :key="item.value" :label="item.label" :value="item.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="关键字">
          <el-input v-model="query.keyword" clearable placeholder="标题 / 内容 / 诉求" @keyup.enter="handleSearch" />
        </el-form-item>
        <el-form-item label="城区">
          <el-select v-model="query.district" clearable filterable placeholder="全部">
            <el-option v-for="item in districtOptions" :key="item" :label="item" :value="item" />
          </el-select>
        </el-form-item>
        <template v-if="queryExpanded">
          <el-form-item label="紧急程度">
            <el-select v-model="query.urgencyCode" clearable placeholder="全部">
              <el-option v-for="level in urgencyLevels" :key="String(level.id)" :label="level.levelName" :value="level.levelCode" />
            </el-select>
          </el-form-item>
          <el-form-item v-if="showDispatchNode" label="当前节点">
            <el-select v-model="query.dispatchStatus" clearable placeholder="全部">
              <template v-if="isInternalView">
                <el-option v-for="step in INTERNAL_DISPATCH_STEPS" :key="step" :label="step" :value="step" />
                <el-option label="已驳回" value="已驳回" />
              </template>
              <template v-else>
                <el-option label="可办结/回访（已上报）" value="READY_CLOSE_VISIT" />
                <el-option label="未推送" value="未推送" />
                <el-option v-for="step in WATER_DISPATCH_STEPS" :key="step" :label="step" :value="step" />
                <el-option label="终止" value="终止" />
              </template>
            </el-select>
          </el-form-item>
          <el-form-item label="回访方式">
            <el-select v-model="query.visitMode" clearable placeholder="全部">
              <el-option label="人工回访" value="MANUAL" />
              <el-option label="智能体回访" value="AI" />
              <el-option label="暂不回访" value="NONE" />
            </el-select>
          </el-form-item>
          <el-form-item label="回访状态">
            <el-select v-model="query.visitStatus" clearable placeholder="全部">
              <el-option label="待回访" value="PENDING" />
              <el-option label="回访中" value="IN_PROGRESS" />
              <el-option label="已回访" value="DONE" />
              <el-option label="回访未完成" value="INCOMPLETE" />
              <el-option label="回访失败" value="FAILED" />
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
          <DynamicQueryFields v-model="dynamicQueryValues" :fields="querySchemaFields" @search="handleSearch" />
        </template>
        <el-form-item class="query-actions">
          <el-button type="primary" @click="handleSearch">查询</el-button>
          <el-button @click="resetQuery">重置</el-button>
          <CollapsibleSearchToggle v-model="queryExpanded" />
        </el-form-item>
      </el-form>
      <div v-if="drillFilterTags.length" class="drill-filter-bar">
        <span class="drill-filter-bar__label">报表下钻</span>
        <el-tag
          v-for="tag in drillFilterTags"
          :key="tag.key"
          size="small"
          effect="plain"
          closable
          @close="clearDrillFilter(tag.key)"
        >
          {{ tag.label }}
        </el-tag>
        <el-button link type="primary" size="small" @click="clearAllDrillFilters">清除</el-button>
      </div>
    </el-card>

    <template v-if="showTicketList">
    <el-card class="ticket-panel ticket-panel--list" shadow="never">
      <div class="table-toolbar">
        <div class="table-toolbar__title">
          <span class="table-toolbar__badge" :data-kind="activeTab" />
          <strong>{{ currentKindLabel }}</strong>
          <span class="table-toolbar__count">共 {{ total }} 条</span>
        </div>
        <div class="table-toolbar__actions">
          <el-button plain @click="exportCurrentTickets">导出</el-button>
          <el-button v-hasPermi="['callcenter:ticket-urgency:manage']" plain @click="urgencyManagerVisible = true">紧急程度配置</el-button>
          <el-button v-if="canManageRouting" plain @click="routingDrawer?.openSettings()">转派配置</el-button>
        </div>
      </div>
      <div class="table-wrap">
      <el-table
        v-loading="loading && !rows.length"
        element-loading-text="加载中"
        :data="rows"
        border
        height="100%"
        class="ticket-table"
        :class="{ 'is-refreshing': loading && rows.length }"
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
        <el-table-column label="工单类型" min-width="100" show-overflow-tooltip>
          <template #default="{ row }">{{ bizCategoryText(row) }}</template>
        </el-table-column>
        <el-table-column label="工单主题" min-width="120" show-overflow-tooltip>
          <template #default="{ row }">{{ row.bizTopicLabel || row.bizTopic || '-' }}</template>
        </el-table-column>
        <el-table-column label="联系电话" prop="callerNumber" min-width="130" />
        <el-table-column label="办理部门" min-width="120" show-overflow-tooltip>
          <template #default="{ row }">{{ formatAssignDept(row) }}</template>
        </el-table-column>
        <el-table-column label="城区" min-width="100" show-overflow-tooltip>
          <template #default="{ row }">{{ districtLabel(row.district) }}</template>
        </el-table-column>
        <el-table-column label="当前节点" width="100" align="center">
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
        <el-table-column v-if="activeTab === 'ALL'" label="办理类型" width="100" align="center">
          <template #default="{ row }">
            <el-tag size="small" :type="ticketKindTagType(row.ticketKind)" effect="light">{{ ticketKindLabel(row.ticketKind) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column
          v-if="activeTab === 'ALL' || activeTab === 'gov'"
          label="办理路径"
          width="100"
          align="center"
        >
          <template #default="{ row }">
            <el-tag
              v-if="isFormalTicket(row)"
              size="small"
              effect="plain"
              :type="handlePathTagType(row.handlePath)"
            >{{ handlePathLabel(row.handlePath) }}</el-tag>
            <span v-else class="text-muted">—</span>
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
        <el-table-column label="户号" min-width="120" show-overflow-tooltip>
          <template #default="{ row }">{{ row.accountNo || '-' }}</template>
        </el-table-column>
        <el-table-column label="回访方式" width="100" align="center" show-overflow-tooltip>
          <template #default="{ row }">
            <el-tag size="small" effect="plain" :type="visitModeTagType(row.visitMode)">
              {{ visitModeLabel(row.visitMode) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="回访状态" min-width="120" align="center">
          <template #default="{ row }">
            <el-tag size="small" effect="light" :type="visitStatusTagType(row.visitStatus)">{{
              visitStatusWithSatisfaction(row.visitStatus, row.aiSatisfaction)
            }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column v-for="field in listVisibleTicketFields" :key="field.fieldCode" :label="field.fieldName" min-width="110" show-overflow-tooltip>
          <template #default="{ row }">{{ formatDynamicFieldValue(row.formData?.[field.fieldCode], field) }}</template>
        </el-table-column>
        <el-table-column label="创建时间" prop="createTime" min-width="160" />
        <el-table-column label="操作" fixed="right" min-width="150" width="180" class-name="ticket-operation-column">
          <template #default="{ row }">
            <el-button link type="primary" @click="showDetail(row)">
              {{ ticketActionLabel(row) }}
            </el-button>
            <el-button v-if="showVisitAction(row)" link type="warning" @click="openVisitAction(row)">
              {{ visitActionLabel(row) }}
            </el-button>
            <el-button
              v-if="isFormalTicket(row) && !row.assignDeptName && row.ticketStatus === 'OPEN'"
              link
              type="primary"
              @click="routingDrawer?.openTicket(row.id)"
            >改部门</el-button>
          </template>
        </el-table-column>
      </el-table>
      </div>
      <div class="ticket-pager">
        <pagination :total="total" v-model:page="query.pageNum" v-model:limit="query.pageSize" @pagination="load" />
      </div>
    </el-card>
    <TicketUrgencyManager v-model="urgencyManagerVisible" @changed="handleUrgencyConfigChanged" />
    </template>
    <AiTicketDraftReview v-else-if="activeTab === 'aiDrafts' && canViewAiDrafts" @open-ticket="openCreatedTicket" />
    <el-empty v-else-if="activeTab === 'aiDrafts'" description="暂无智能体草稿权限" />
    <TicketRoutingDrawer ref="routingDrawer" :templates="ticketTemplates" @department-changed="load" />
  </div>
</template>

<script setup name="TicketManagement" lang="ts">
import {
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
import { ElMessage } from 'element-plus';
import AiTicketDraftReview from './AiTicketDraftReview.vue';
import FileSaver from 'file-saver';
import TicketUrgencyManager from './TicketUrgencyManager.vue';
import TicketRoutingDrawer from './TicketRoutingDrawer.vue';
import { checkPermi } from '@/utils/permission';
import { WATER_DISPATCH_STEPS } from '@/api/callcenter/water-integration';
import {
  districtLabel,
  ticketKindLabel,
  visitModeLabel,
  visitNeedsFollowUp,
  visitStatusTagType,
  visitStatusWithSatisfaction
} from '@/utils/callcenter/ticketLabels';
import { resolveWaterBizCategory, WATER_BIZ_CATEGORY_OPTIONS } from '@/utils/callcenter/water-taxonomy';
import { listDept } from '@/api/system/dept';
import {
  INTERNAL_DISPATCH_STEPS,
  TICKET_HANDLE_INTERNAL,
  TICKET_HANDLE_SECONDARY,
  canAccessInternalTicket,
  canCloseInternalTicket,
  handlePathLabel,
  handlePathTagType,
  isPipeNetworkDept,
  normalizeInternalNode
} from '@/utils/callcenter/ticketHandlePath';
import { useUserStore } from '@/store/modules/user';
import CollapsibleSearchToggle from '@/components/CollapsibleSearchToggle/index.vue';

const queryExpanded = ref(false);

const route = useRoute();
const router = useRouter();
const userStore = useUserStore();
/** 默认收起次要筛选项，下钻/高级条件时自动展开 */
const loading = ref(false);
const rows = ref<TicketVO[]>([]);
const total = ref(0);
const urgencyManagerVisible = ref(false);
const urgencyLevels = ref<TicketUrgencyLevelVO[]>([]);
const canChangeUrgency = checkPermi(['callcenter:ticket:update-urgency']);
const canManageRouting = checkPermi(['callcenter:ticket-routing:manage']);
const routingDrawer = ref<InstanceType<typeof TicketRoutingDrawer>>();
const query = reactive<TicketQuery>({ pageNum: 1, pageSize: 20, ticketKind: 'formal' });
const statusFilter = ref<string | undefined>();
const bizCategoryOptions = WATER_BIZ_CATEGORY_OPTIONS;
const districtOptions = ['城东区', '城西区', '城北区', '城南新区', '经开区', '海湖新区', '生物园区', '装备园区', '多巴', '其他'];
const callSourceOptions = [
  { label: '用户来电', value: 'USER' },
  { label: '内部人员', value: 'internalStaff' },
  { label: '市政府', value: 'municipalGovernment' },
  { label: '物业公司', value: 'propertyManagementCompany' },
  { label: '12345转办', value: 'GOV_12345' },
  { label: '媒体来电', value: 'MEDIA' },
  { label: '部门反馈', value: 'DEPT' }
];
const govCallSourceOptions = [
  { label: '市政府', value: 'municipalGovernment' },
  { label: '12345转办', value: 'GOV_12345' }
];
const visibleCallSourceOptions = computed(() => (activeTab.value === 'gov' ? govCallSourceOptions : callSourceOptions));
const isGovListSource = (value?: string) => {
  const source = String(value || '').trim();
  if (!source || source.toUpperCase() === 'GOV' || source.toUpperCase() === 'GOVERNMENT') return true;
  return govCallSourceOptions.some((item) => item.value === source);
};
const callSourceSelectValue = computed(() => {
  const value = query.callSource;
  if (activeTab.value === 'gov' && isGovListSource(value) && (!value || ['GOV', 'GOVERNMENT'].includes(String(value).toUpperCase()))) {
    return undefined;
  }
  return value;
});
const onCallSourceSelect = (value?: string) => {
  if (activeTab.value === 'gov') {
    query.callSource = value || 'GOV';
    return;
  }
  query.callSource = value || undefined;
};
const fallbackAssignDepts = [
  '管网管理部',
  '生产管理部',
  '营销管理部',
  '水质检测中心',
  '二次供水管理部',
  '多巴水司',
  '计量中心',
  '水务工程建设公司',
  '规划建设部',
  '客服中心'
];
const assignDeptOptions = ref<string[]>([...fallbackAssignDepts]);
const syncStatusFilter = () => {
  const value = statusFilter.value;
  if (value === 'TERMINATED' || value === 'RESENT') {
    query.ticketStatus = undefined;
    query.handleState = value;
    return;
  }
  query.handleState = undefined;
  query.ticketStatus = value ? (value as TicketQuery['ticketStatus']) : undefined;
};
const bizCategoryText = (row: TicketVO) => resolveWaterBizCategory(row.bizCategoryLabel || row.bizCategory) || '-';
/** 创建时间区间（日期）；查询时展开为起止时分秒 */
const createTimeRange = ref<[string, string] | undefined>();
const syncCreateTimeRange = () => {
  const range = createTimeRange.value;
  query.createTimeBegin = range?.[0] ? `${range[0]} 00:00:00` : undefined;
  query.createTimeEnd = range?.[1] ? `${range[1]} 23:59:59` : undefined;
};
watch(createTimeRange, syncCreateTimeRange);
let loadSeq = 0;
const ticketTemplates = ref<FormTemplate[]>([]);
const querySchemaFields = ref<FormQueryField[]>([]);
const dynamicQueryValues = ref<Record<string, unknown>>({});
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
/** formal | simple | ALL | gov | internal | aiDrafts（由独立菜单路由决定） */
type TicketViewMode = 'formal' | 'simple' | 'ALL' | 'gov' | 'internal' | 'aiDrafts';
const resolveViewMode = (): TicketViewMode => {
  const path = String(route.path || '').toLowerCase();
  if (path.includes('ticket-ai-draft') || path.includes('ai-draft')) return 'aiDrafts';
  if (path.includes('ticket-internal') || path.includes('tickets/internal')) return 'internal';
  if (path.includes('ticket-gov') || path.includes('ticket-government')) return 'gov';
  const handlePath = String(route.query.handlePath || '').trim().toUpperCase();
  if (handlePath === TICKET_HANDLE_INTERNAL) return 'internal';
  const callSource = String(route.query.callSource || '').trim().toUpperCase();
  if (callSource === 'GOV' || callSource === 'GOVERNMENT') return 'gov';
  const kind = String(route.query.ticketKind || '').trim();
  if (kind === 'aiDrafts' || kind === 'simple' || kind === 'ALL' || kind === 'formal' || kind === 'gov' || kind === 'internal') {
    return kind as TicketViewMode;
  }
  if (path.includes('ticket-simple') || path.endsWith('/simple')) return 'simple';
  if (path.includes('ticket-all') || path.endsWith('/all')) return 'ALL';
  return 'formal';
};
const activeTab = ref<TicketViewMode>(resolveViewMode());
const isInternalView = computed(() => activeTab.value === 'internal');
const showTicketList = computed(() => activeTab.value !== 'aiDrafts');
const canViewAiDrafts = checkPermi(['callcenter:ai-ticket-draft:list']);
const kindLabels: Record<TicketViewMode, string> = {
  formal: '正式工单（二级）',
  simple: '简易工单',
  ALL: '全部工单',
  gov: '政府工单',
  internal: '正式工单（内部）',
  aiDrafts: '智能体草稿'
};
const currentKindLabel = computed(() => kindLabels[activeTab.value] || '工单列表');
const kindHints: Record<TicketViewMode, string> = {
  formal: '正式·二级推送（管网管理部）；与内部正式单同属正式工单，列表按路径分开便于办理',
  simple: '简易办结（含原信息反馈）查询；建单请在来电弹屏完成',
  ALL: '全部工单合并查看（含正式二级/正式内部/简易）；建单请在来电弹屏完成',
  gov: '政府类来源工单（12345 / 市政府等）',
  internal: '正式·内部本地办理（非管网转办）；统计计入正式工单。转办部门办理本部门工单，业务管理员和超级管理员可查看全部',
  aiDrafts: '审核智能体根据通话自动生成的工单草稿，通过后写入正式业务单'
};
const kindHint = computed(() => kindHints[activeTab.value] || '');
const showDispatchNode = computed(
  () =>
    activeTab.value === 'formal' ||
    activeTab.value === 'ALL' ||
    activeTab.value === 'gov' ||
    activeTab.value === 'internal'
);
const applyViewMode = (mode: TicketViewMode, options?: { reload?: boolean }) => {
  activeTab.value = mode;
  if (mode === 'aiDrafts') return;
  if (mode === 'gov') {
    query.ticketKind = 'ALL';
    query.callSource = 'GOV';
    query.handlePath = undefined;
  } else if (mode === 'internal') {
    query.ticketKind = 'formal';
    query.handlePath = TICKET_HANDLE_INTERNAL;
    if (String(query.callSource || '').toUpperCase() === 'GOV') {
      query.callSource = undefined;
    }
  } else {
    query.ticketKind = mode === 'ALL' ? 'ALL' : mode;
    query.handlePath = mode === 'formal' ? TICKET_HANDLE_SECONDARY : undefined;
    if (String(query.callSource || '').toUpperCase() === 'GOV') {
      query.callSource = undefined;
    }
  }
  if (mode !== 'formal' && mode !== 'ALL' && mode !== 'gov' && mode !== 'internal') {
    query.dispatchStatus = undefined;
  }
  if (options?.reload) {
    query.pageNum = 1;
    void load();
  }
};
const ticketKindTagType = (kind?: string): 'primary' | 'success' | 'warning' | 'info' => {
  if (kind === 'simple' || kind === 'feedback') return 'success';
  return 'primary';
};
type ListCacheItem = { rows: TicketVO[]; total: number };
const listCache = new Map<string, ListCacheItem>();
const listCacheKey = () =>
  [
    query.ticketKind || 'ALL',
    query.handlePath || '',
    query.callSource || '',
    query.visitMode || '',
    query.visitStatus || '',
    query.visitOnly || '',
    query.pageNum,
    query.pageSize,
    query.ticketNo || '',
    query.callerNumber || '',
    query.ticketStatus || '',
    query.handleState || '',
    query.keyword || '',
    query.urgencyCode || '',
    query.dispatchStatus || '',
    query.createTimeBegin || '',
    query.createTimeEnd || '',
    query.bizCategory || '',
    query.bizTopic || '',
    query.district || '',
    query.assignDeptName || '',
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
const loadUrgencyLevels = async () => {
  const response = await listTicketUrgencyLevels();
  urgencyLevels.value = response.data || [];
};
/** 动态筛选用模板：多模板看下拉；单模板界面不展示，有动态条件时仍要带上 id */
const resolveQueryTemplateId = (dynamicFilters: ReturnType<typeof buildDynamicFilters>) => {
  if (query.templateId) return query.templateId;
  if (dynamicFilters.length && ticketTemplates.value.length === 1) {
    return ticketTemplates.value[0].id;
  }
  return undefined;
};
const load = async (options?: { soft?: boolean }) => {
  const seq = ++loadSeq;
  const soft = Boolean(options?.soft);
  if (!soft) loading.value = true;
  else if (!rows.value.length) loading.value = true;
  try {
    syncCreateTimeRange();
    syncStatusFilter();
    query.dynamicFilters = buildDynamicFilters(querySchemaFields.value, dynamicQueryValues.value);
    const searchQuery = {
      ...query,
      templateId: resolveQueryTemplateId(query.dynamicFilters || [])
    };
    const key = listCacheKey();
    const response = await searchTickets(searchQuery);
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
  syncStatusFilter();
  const dynamicFilters = buildDynamicFilters(querySchemaFields.value, dynamicQueryValues.value);
  const data = {
    ...query,
    dynamicFilters,
    templateId: resolveQueryTemplateId(dynamicFilters)
  };
  const blob = await exportTickets(data);
  FileSaver.saveAs(blob, `工单资料_${Date.now()}.xlsx`);
};
const handleSearch = () => {
  query.pageNum = 1;
  load();
};
const resetQuery = () => {
  query.pageNum = 1;
  query.ticketNo = '';
  query.callerNumber = '';
  query.ticketStatus = undefined;
  query.handleState = undefined;
  statusFilter.value = undefined;
  query.keyword = undefined;
  query.urgencyCode = undefined;
  query.dispatchStatus = undefined;
  // 保留字段模板与动态筛选项，只清空已填值，避免重置后条件行变少
  query.createTimeBegin = undefined;
  query.createTimeEnd = undefined;
  createTimeRange.value = undefined;
  query.bizCategory = undefined;
  query.bizTopic = undefined;
  query.district = undefined;
  query.assignDeptName = undefined;
  query.aiSource = undefined;
  query.visitMode = undefined;
  query.visitStatus = undefined;
  query.visitOnly = undefined;
  applyViewMode(resolveViewMode());
  // 政府工单菜单：重置后仍保留政府来源筛选
  if (activeTab.value !== 'gov') {
    query.callSource = undefined;
  }
  query.dynamicFilters = [];
  dynamicQueryValues.value = {};
  load();
};

const applyReportDrillQuery = () => {
  const q = route.query || {};
  if (q.beginDate && q.endDate) {
    createTimeRange.value = [String(q.beginDate), String(q.endDate)];
    syncCreateTimeRange();
  }
  // 首页看板：待办 / 状态 / 节点 / 来源 / 智能体 / 回访钻取
  const fromDashboardTodo = q.todo === '1' || q.todo === 'true';
  const fromDashboardStatus = !!q.ticketStatus;
  const fromDashboardNode = !!q.dispatchStatus;
  const fromDashboardSource = !!q.callSource || q.aiSource === '1' || q.aiSource === 'true';
  const fromDashboardVisit = !!q.visitMode || !!q.visitStatus || q.visitOnly === '1' || q.visitOnly === 'true';
  let mode = resolveViewMode();
  if (fromDashboardNode) {
    mode = 'formal';
    query.dispatchStatus = String(q.dispatchStatus);
  } else if (
    (fromDashboardTodo || fromDashboardStatus || fromDashboardSource || fromDashboardVisit) &&
    !q.ticketKind &&
    mode !== 'gov'
  ) {
    mode = 'ALL';
  }
  applyViewMode(mode);
  if (fromDashboardTodo) {
    query.ticketStatus = 'OPEN';
    statusFilter.value = 'OPEN';
  } else if (fromDashboardStatus) {
    const status = String(q.ticketStatus).toUpperCase();
    if (['OPEN', 'PROCESSING', 'RESOLVED', 'CLOSED'].includes(status)) {
      query.ticketStatus = status as TicketQuery['ticketStatus'];
      statusFilter.value = status;
    }
  }
  if (q.callSource) query.callSource = String(q.callSource);
  if (q.aiSource === '1' || q.aiSource === 'true') query.aiSource = true;
  if (q.visitMode) query.visitMode = String(q.visitMode);
  if (q.visitStatus) query.visitStatus = String(q.visitStatus);
  if (q.visitOnly === '1' || q.visitOnly === 'true') query.visitOnly = true;
  if (q.bizCategory) query.bizCategory = String(q.bizCategory);
  if (q.bizTopic) query.bizTopic = String(q.bizTopic);
  if (q.district) query.district = String(q.district);
  if (q.assignDeptName) query.assignDeptName = String(q.assignDeptName);
  // 下钻带了次要条件时自动展开，避免条件被收起看不见
  if (
    fromDashboardNode
    || fromDashboardVisit
    || q.beginDate
    || q.bizTopic
  ) {
    queryExpanded.value = true;
  }
};

const drillFilterTags = computed(() => {
  const tags: Array<{ key: string; label: string }> = [];
  if (query.visitOnly) tags.push({ key: 'visitOnly', label: '仅回访工单' });
  if (query.bizTopic) tags.push({ key: 'bizTopic', label: `主题：${query.bizTopic}` });
  return tags;
});

const clearDrillFilter = (key: string) => {
  if (key === 'visitOnly') query.visitOnly = undefined;
  if (key === 'bizCategory') query.bizCategory = undefined;
  if (key === 'bizTopic') query.bizTopic = undefined;
  if (key === 'district') query.district = undefined;
  if (key === 'assignDeptName') query.assignDeptName = undefined;
  query.pageNum = 1;
  void load();
};

const clearAllDrillFilters = () => {
  query.visitOnly = undefined;
  query.bizCategory = undefined;
  query.bizTopic = undefined;
  query.district = undefined;
  query.assignDeptName = undefined;
  query.pageNum = 1;
  void load();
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
const openProcessPage = (id: string | number, query?: Record<string, string>) => {
  router.push(query ? { path: `/callcenter/ticket/process/${id}`, query } : `/callcenter/ticket/process/${id}`);
};
const showDetail = (row: TicketVO) => openProcessPage(row.id);
const isTicketFinished = (row: TicketVO) => {
  const status = String(row.ticketStatus || '').toUpperCase();
  return status === 'RESOLVED' || status === 'CLOSED';
};
const canOperateTicketRow = (row: TicketVO) =>
  canAccessInternalTicket({
    handlePath: row.handlePath,
    assignDeptName: row.assignDeptName,
    assignDeptCode: row.assignDeptCode,
    createDept: row.createDept,
    createBy: row.createBy,
    roles: userStore.roles,
    deptId: userStore.deptId,
    deptName: userStore.deptName,
    userId: userStore.userId
  });
const canVisitTicketRow = (row: TicketVO) =>
  canCloseInternalTicket({
    handlePath: row.handlePath,
    assignDeptName: row.assignDeptName,
    assignDeptCode: row.assignDeptCode,
    createDept: row.createDept,
    createBy: row.createBy,
    roles: userStore.roles,
    deptId: userStore.deptId,
    deptName: userStore.deptName,
    userId: userStore.userId
  });
const ticketActionLabel = (row: TicketVO) => {
  if (isTicketFinished(row) || (isInternalTicket(row) && !canOperateTicketRow(row))) return '查看';
  return '处理';
};
/** 未办结：待回访/进行中/失败可点；已办结：仅失败/未完成保留「继续回访」 */
const showVisitAction = (row: TicketVO) => {
  const mode = String(row.visitMode || '').toUpperCase();
  if (mode !== 'MANUAL' && mode !== 'AI') return false;
  const status = String(row.visitStatus || '').toUpperCase();
  if (isInternalTicket(row) && !canVisitTicketRow(row)) return status === 'DONE';
  if (isTicketFinished(row)) return visitNeedsFollowUp(status);
  return status === 'PENDING' || status === 'IN_PROGRESS' || visitNeedsFollowUp(status) || status === 'DONE';
};
const visitActionLabel = (row: TicketVO) => {
  const status = String(row.visitStatus || '').toUpperCase();
  if (visitNeedsFollowUp(status)) return '继续回访';
  if (status === 'DONE') return '查看回访';
  if (status === 'IN_PROGRESS') return '继续回访';
  return '去回访';
};
const visitActionQuery = (row: TicketVO) => {
  const status = String(row.visitStatus || '').toUpperCase();
  const mode = String(row.visitMode || '').toUpperCase();
  if (status === 'DONE') return 'view';
  if (visitNeedsFollowUp(status) || status === 'IN_PROGRESS') {
    return mode === 'MANUAL' ? 'register' : 'continue';
  }
  if (mode === 'MANUAL') return 'register';
  return 'open';
};
const openVisitAction = (row: TicketVO) => {
  openProcessPage(row.id, {
    from: 'ticket',
    fromPath: route.fullPath,
    visitAction: visitActionQuery(row)
  });
};
const ticketStatusLabel = (status?: string) =>
  ({ OPEN: '待处理', PROCESSING: '处理中', RESOLVED: '已办结', CLOSED: '已关闭' } as Record<string, string>)[status || ''] || status || '-';
const ticketStatusTagType = (status?: string): 'primary' | 'success' | 'warning' | 'info' | 'danger' => {
  if (status === 'OPEN') return 'warning';
  if (status === 'PROCESSING') return 'primary';
  if (status === 'RESOLVED') return 'success';
  return 'info';
};
const visitModeTagType = (mode?: string): 'primary' | 'success' | 'warning' | 'info' | 'danger' => {
  const value = String(mode || '').toUpperCase();
  if (value === 'AI') return 'success';
  if (value === 'MANUAL') return 'warning';
  if (value === 'NONE') return 'info';
  return 'info';
};
const isFormalTicket = (row: TicketVO) => !row.ticketKind || row.ticketKind === 'formal';
const isInternalTicket = (row: TicketVO) => String(row.handlePath || '').toUpperCase() === TICKET_HANDLE_INTERNAL;
/** 内部列表：只展示已交办部门；推荐管网不展示（管网走二级） */
const formatAssignDept = (row: TicketVO) => {
  if (row.assignDeptName) return row.assignDeptName;
  if (!isFormalTicket(row) || !row.suggestedDeptName) return '-';
  if (isInternalTicket(row) && isPipeNetworkDept(row.suggestedDeptName)) return '-';
  return row.suggestedDeptName;
};
const dispatchStatusOf = (row: TicketVO) => {
  if (!isFormalTicket(row)) return '—';
  if (isInternalTicket(row)) {
    return normalizeInternalNode(row.dispatchStatus || row.currentNodeName || '待签收');
  }
  return row.dispatchStatus || (row.externalTicketNo ? '待签收' : '未推送');
};
const dispatchStatusTagType = (status: string): 'primary' | 'success' | 'warning' | 'info' | 'danger' => {
  if (status === '办结') return 'success';
  if (status === '终止' || status === '未推送') return 'info';
  if (status === '待签收' || status === '上报') return 'warning';
  if (status === '处理中' || status === '处理完毕' || status === '进场' || status === '派工' || status === '已签收') {
    return 'primary';
  }
  return 'info';
};
const nodeTitleOf = (row: TicketVO) => {
  const status = dispatchStatusOf(row);
  if (isInternalTicket(row)) {
    if (status === '办结') return `已完成 · ${INTERNAL_DISPATCH_STEPS.length}/${INTERNAL_DISPATCH_STEPS.length}`;
    const idx = INTERNAL_DISPATCH_STEPS.indexOf(status as (typeof INTERNAL_DISPATCH_STEPS)[number]);
    if (idx >= 0) {
      const handler = row.internalHandlerName
        ? ` · ${row.internalHandlerName}${row.responsiblePhone ? `（${row.responsiblePhone}）` : ''}`
        : '';
      return `第 ${idx + 1} 步 / 共 ${INTERNAL_DISPATCH_STEPS.length} 步${handler}`;
    }
    return status;
  }
  if (status === '未推送') return '尚未进入二级流程';
  if (status === '终止') return '已终止';
  if (status === '—' || !status) return '';
  if (status === '办结') return `已完成 · ${WATER_DISPATCH_STEPS.length}/${WATER_DISPATCH_STEPS.length} · 可回访`;
  if (status.includes('上报')) return `第 ${WATER_DISPATCH_STEPS.indexOf('上报') + 1} 步 / 共 ${WATER_DISPATCH_STEPS.length} 步 · 可办结/回访`;
  const index = WATER_DISPATCH_STEPS.indexOf(status as (typeof WATER_DISPATCH_STEPS)[number]);
  return index < 0 ? status : `第 ${index + 1} 步 / 共 ${WATER_DISPATCH_STEPS.length} 步`;
};
const openCreatedTicket = (id: string | number) => {
  openProcessPage(id);
};
const loadAssignDepts = async () => {
  try {
    const response = await listDept();
    const names = (response.data || [])
      .map((item) => String(item.deptName || '').trim())
      .filter((name) => name && name !== '西宁供水');
    if (names.length) {
      assignDeptOptions.value = [...new Set([...fallbackAssignDepts, ...names])];
    }
  } catch {
    assignDeptOptions.value = [...fallbackAssignDepts];
  }
};
onMounted(async () => {
  applyReportDrillQuery();
  applyViewMode(resolveViewMode());
  const [templates] = await Promise.all([listFormTemplates('TICKET'), loadUrgencyLevels(), loadAssignDepts(), load()]);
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
});
onBeforeUnmount(() => {
  loadSeq += 1;
});
watch(
  () => route.query.id,
  (id) => {
    if (!id) return;
    openProcessPage(String(id));
  }
);
watch(
  () => [route.path, route.query.ticketKind, route.query.callSource, route.query.handlePath],
  () => {
    const mode = resolveViewMode();
    const expectedKind =
      mode === 'gov' || mode === 'ALL' ? 'ALL' : mode === 'internal' ? 'formal' : mode;
    const expectedHandle =
      mode === 'internal' ? TICKET_HANDLE_INTERNAL : mode === 'formal' ? TICKET_HANDLE_SECONDARY : undefined;
    if (
      mode === activeTab.value &&
      mode !== 'aiDrafts' &&
      query.ticketKind === expectedKind &&
      (mode === 'gov' ? isGovListSource(query.callSource) : true) &&
      (expectedHandle ? query.handlePath === expectedHandle : true)
    ) {
      return;
    }
    applyViewMode(mode, { reload: mode !== 'aiDrafts' });
  }
);
watch(
  () => [
    route.query.beginDate,
    route.query.endDate,
    route.query.ticketStatus,
    route.query.dispatchStatus,
    route.query.todo,
    route.query.callSource,
    route.query.aiSource,
    route.query.visitMode,
    route.query.visitStatus,
    route.query.visitOnly,
    route.query.bizCategory,
    route.query.bizTopic,
    route.query.district,
    route.query.assignDeptName
  ],
  () => {
    if (
      !route.query.fromReport
      && !route.query.beginDate
      && !route.query.ticketStatus
      && !route.query.dispatchStatus
      && !route.query.todo
      && !route.query.callSource
      && !route.query.aiSource
      && !route.query.visitMode
      && !route.query.visitStatus
      && !route.query.visitOnly
    ) {
      return;
    }
    applyReportDrillQuery();
    query.pageNum = 1;
    if (activeTab.value !== 'aiDrafts') void load();
  }
);
</script>

<style scoped>
.ticket-page {
  --ticket-ink: #303133;
  --ticket-muted: #909399;
  --ticket-line: #ebeef5;
  --ticket-soft: #fafafa;
  --ticket-panel: #ffffff;
  --ticket-accent: var(--el-color-primary);
  --ticket-accent-soft: var(--el-color-primary-light-9);
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 8px;
  height: 100%;
  min-height: 0;
  padding: 10px 14px 12px;
  overflow: hidden;
  background: #ffffff;
}

.ticket-panel {
  margin-bottom: 0;
  border: 1px solid var(--ticket-line);
  border-radius: 6px;
  background: var(--ticket-panel);
  box-shadow: none;
}

.ticket-panel :deep(.el-card__body) {
  padding: 10px 14px;
}

.table-wrap :deep(.el-table th.el-table__cell) {
  color: #606266;
  font-weight: 600;
  background: #fafafa;
}

.table-wrap :deep(.el-table .el-table__cell) {
  padding: 7px 0;
  color: var(--ticket-ink);
}

.ticket-panel--filter {
  flex: none;
}

.ticket-panel--filter :deep(.el-card__body) {
  padding: 8px 14px 6px;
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
  flex: 1 1 auto;
  min-height: 0;
  height: 100%;
  padding-bottom: 8px;
  overflow: hidden;
}

.table-wrap {
  flex: 1 1 auto;
  width: 100%;
  min-height: 0;
  height: 0; /* 让子表 height:100% 吃满剩余高度，滚动落在表格内 */
  overflow: hidden;
}
.table-wrap :deep(.el-table) {
  --el-table-border-color: #ebeef5;
  height: 100%;
}

.ticket-pager {
  flex: 0 0 auto;
  margin-top: 6px;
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
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 8px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--ticket-line);
}

.filter-title {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 8px 12px;
  min-width: 0;

  strong {
    color: var(--ticket-ink);
    font-size: 15px;
    font-weight: 650;
  }

  span {
    color: var(--ticket-muted);
    font-size: 12px;
  }
}

.drill-filter-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-top: 10px;
  padding: 8px 10px;
  border-radius: 6px;
  background: #f5f9ff;
  border: 1px solid #e4eefc;
}

.drill-filter-bar__label {
  font-size: 12px;
  font-weight: 650;
  color: #409eff;
}

.ticket-query-form {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  column-gap: 12px;
  row-gap: 6px;
  align-items: center;
}

.ticket-query-form :deep(.el-form-item) {
  margin: 0;
  width: 100%;
  min-width: 0;
}

.ticket-query-form :deep(.el-form-item__label) {
  height: 30px;
  font-size: 12px;
  font-weight: 600;
  line-height: 30px;
  color: #606266;
}

.ticket-query-form :deep(.el-form-item__content) {
  min-width: 0;
}

.ticket-query-form :deep(.el-input),
.ticket-query-form :deep(.el-select),
.ticket-query-form :deep(.el-date-editor) {
  width: 100%;
}

.ticket-query-form :deep(.el-input__wrapper),
.ticket-query-form :deep(.el-select__wrapper),
.ticket-query-form :deep(.el-date-editor.el-input__wrapper) {
  min-height: 30px;
}

.ticket-query-form :deep(.el-button) {
  height: 30px;
  padding: 0 12px;
}

.ticket-query-form :deep(.query-date-range.el-date-editor--daterange) {
  width: 100%;
  padding-left: 8px;
  padding-right: 8px;
}

.ticket-query-form :deep(.query-date-range .el-range-input) {
  font-size: 14px;
}

.ticket-query-form :deep(.query-date-range .el-range-separator) {
  width: 14px;
  flex: none;
  padding: 0;
  font-size: 14px;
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
  margin-bottom: 6px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  flex-shrink: 0;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--ticket-line);
}

.table-toolbar__title {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  color: var(--ticket-ink);
}

.table-toolbar__badge {
  width: 3px;
  height: 14px;
  border-radius: 2px;
  background: var(--ticket-accent);
}

.table-toolbar__badge[data-kind='simple'] { background: #67c23a; }
.table-toolbar__badge[data-kind='feedback'] { background: #909399; }
.table-toolbar__badge[data-kind='ALL'] { background: var(--el-color-primary); }

.table-toolbar__count {
  color: var(--ticket-muted);
  font-size: 13px;
  font-weight: 400;
}

.table-toolbar__title strong {
  font-size: 14px;
  font-weight: 700;
  color: #303133;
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
  background: #fffaf9 !important;
  color: var(--ticket-ink) !important;
  font-weight: 400;
}
:deep(.ticket-critical-row td:first-child) {
  box-shadow: inset 3px 0 0 #f56c6c;
}
:deep(.ticket-critical-row .el-button.is-link) {
  color: var(--el-color-primary) !important;
}
:deep(.ticket-critical-row.hover-row > td) {
  background: #fff5f4 !important;
}

:deep(.ticket-operation-column .cell) {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  white-space: nowrap;
}

.ticket-table :deep(.el-table__body tr:hover > td) {
  background: #f5f7fa !important;
}

@media (max-width: 720px) {
  .ticket-page {
    padding: 6px;
  }
}

.text-muted {
  color: #909399;
}
</style>

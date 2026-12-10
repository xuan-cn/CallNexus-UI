<template>
  <div class="app-container visit-page">
    <el-card shadow="never" class="visit-panel visit-panel--filter">
      <el-form :model="query" :inline="true" label-width="80px" class="visit-query-form" @submit.prevent>
        <el-form-item label="工单编号" prop="ticketNo">
          <el-input v-model="query.ticketNo" clearable placeholder="请输入工单编号" style="width: 180px" @keyup.enter="handleSearch" />
        </el-form-item>
        <el-form-item label="来电号码" prop="callerNumber">
          <el-input v-model="query.callerNumber" clearable placeholder="请输入来电号码" style="width: 160px" @keyup.enter="handleSearch" />
        </el-form-item>
        <el-form-item label="回访方式" prop="visitMode">
          <el-select v-model="query.visitMode" clearable placeholder="全部" style="width: 140px">
            <el-option label="人工回访" value="MANUAL" />
            <el-option label="智能体回访" value="AI" />
          </el-select>
        </el-form-item>
        <el-form-item label="回访状态" prop="visitStatus">
          <el-select v-model="query.visitStatus" clearable placeholder="全部" style="width: 140px">
            <el-option label="待回访" value="PENDING" />
            <el-option label="回访中" value="IN_PROGRESS" />
            <el-option label="已回访" value="DONE" />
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
            style="width: 240px"
          />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" icon="Search" @click="handleSearch">查询</el-button>
          <el-button icon="Refresh" @click="resetQuery">重置</el-button>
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

    <el-card shadow="never" class="visit-panel visit-panel--list">
      <div class="table-toolbar">
        <span class="page-title">回访列表（共 {{ total }} 条）</span>
      </div>

      <div class="table-wrap">
        <el-table v-loading="loading" :data="rows" border height="100%" class="visit-table">
          <el-table-column label="工单编号" min-width="160" show-overflow-tooltip>
            <template #default="{ row }">
              <el-button link type="primary" @click="openProcess(row)">{{ row.ticketNo }}</el-button>
            </template>
          </el-table-column>
          <el-table-column label="工单类型" width="100" align="center">
            <template #default="{ row }">{{ ticketKindLabel(row.ticketKind) }}</template>
          </el-table-column>
          <el-table-column label="回访方式" width="100" align="center">
            <template #default="{ row }">{{ visitModeLabel(row.visitMode) }}</template>
          </el-table-column>
          <el-table-column label="回访状态" width="100" align="center">
            <template #default="{ row }">
              <el-tag size="small" :type="visitStatusTagType(row.visitStatus)">
                {{ visitStatusLabel(row.visitStatus) }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column label="满意度" width="90" align="center">
            <template #default="{ row }">{{ row.aiSatisfaction || '-' }}</template>
          </el-table-column>
          <el-table-column label="客户意见" min-width="140" show-overflow-tooltip>
            <template #default="{ row }">{{ row.aiCustomerOpinion || '-' }}</template>
          </el-table-column>
          <el-table-column label="工单状态" width="90" align="center">
            <template #default="{ row }">{{ ticketStatusLabel(row.ticketStatus) }}</template>
          </el-table-column>
          <el-table-column label="业务类型" prop="bizCategory" min-width="100" show-overflow-tooltip />
          <el-table-column label="业务主题" prop="bizTopic" min-width="120" show-overflow-tooltip />
          <el-table-column label="来电号码" prop="callerNumber" min-width="120" />
          <el-table-column label="户号" min-width="110" show-overflow-tooltip>
            <template #default="{ row }">{{ row.accountNo || '-' }}</template>
          </el-table-column>
          <el-table-column label="转办部门" prop="assignDeptName" min-width="120" show-overflow-tooltip />
          <el-table-column label="创建时间" prop="createTime" min-width="160" />
          <el-table-column label="操作" align="center" width="100" fixed="right" class-name="small-padding fixed-width">
            <template #default="{ row }">
              <el-button link type="primary" @click="handleVisitAction(row)">
                {{ visitActionLabel(row) }}
              </el-button>
            </template>
          </el-table-column>
        </el-table>
      </div>

      <div class="visit-pager">
        <pagination
          v-show="total > 0"
          v-model:page="query.pageNum"
          v-model:limit="query.pageSize"
          :total="total"
          @pagination="load"
        />
      </div>
    </el-card>
  </div>
</template>

<script setup lang="ts">
import { listTickets, type TicketQuery, type TicketVO } from '@/api/callcenter/ticket';
import {
  ticketKindLabel,
  ticketStatusLabel,
  visitModeLabel,
  visitStatusLabel,
  visitStatusTagType
} from '@/utils/callcenter/ticketLabels';

defineOptions({ name: 'TicketVisitList' });

const router = useRouter();
const route = useRoute();
const loading = ref(false);
const rows = ref<TicketVO[]>([]);
const total = ref(0);
const createTimeRange = ref<[string, string] | undefined>();
const query = reactive<TicketQuery>({
  pageNum: 1,
  pageSize: 20,
  ticketNo: '',
  callerNumber: '',
  visitMode: undefined,
  visitStatus: undefined,
  visitOnly: true,
  bizCategory: undefined,
  assignDeptName: undefined,
  createTimeBegin: undefined,
  createTimeEnd: undefined
});

const syncCreateTimeRange = () => {
  const range = createTimeRange.value;
  query.createTimeBegin = range?.[0] ? `${range[0]} 00:00:00` : undefined;
  query.createTimeEnd = range?.[1] ? `${range[1]} 23:59:59` : undefined;
};
watch(createTimeRange, syncCreateTimeRange);

const applyReportDrillQuery = () => {
  const q = route.query || {};
  if (q.beginDate && q.endDate) {
    createTimeRange.value = [String(q.beginDate), String(q.endDate)];
    syncCreateTimeRange();
  }
  if (q.bizCategory) query.bizCategory = String(q.bizCategory);
  if (q.assignDeptName) query.assignDeptName = String(q.assignDeptName);
  if (q.metric === 'visitDoneRate') query.visitStatus = 'DONE';
};

const drillFilterTags = computed(() => {
  const tags: Array<{ key: string; label: string }> = [];
  if (query.bizCategory) tags.push({ key: 'bizCategory', label: `类别：${query.bizCategory}` });
  if (query.assignDeptName) tags.push({ key: 'assignDeptName', label: `部门：${query.assignDeptName}` });
  return tags;
});

const clearDrillFilter = (key: string) => {
  if (key === 'bizCategory') query.bizCategory = undefined;
  if (key === 'assignDeptName') query.assignDeptName = undefined;
  query.pageNum = 1;
  load();
};

const clearAllDrillFilters = () => {
  query.bizCategory = undefined;
  query.assignDeptName = undefined;
  query.pageNum = 1;
  load();
};

const load = async () => {
  loading.value = true;
  try {
    syncCreateTimeRange();
    const response: any = await listTickets({
      ...query,
      visitOnly: true,
      ticketNo: query.ticketNo || undefined,
      callerNumber: query.callerNumber || undefined,
      visitMode: query.visitMode || undefined,
      visitStatus: query.visitStatus || undefined,
      bizCategory: query.bizCategory || undefined,
      assignDeptName: query.assignDeptName || undefined,
      createTimeBegin: query.createTimeBegin || undefined,
      createTimeEnd: query.createTimeEnd || undefined
    });
    rows.value = response.rows || [];
    total.value = response.total || 0;
  } finally {
    loading.value = false;
  }
};

const handleSearch = () => {
  query.pageNum = 1;
  load();
};

const resetQuery = () => {
  query.ticketNo = '';
  query.callerNumber = '';
  query.visitMode = undefined;
  query.visitStatus = undefined;
  query.bizCategory = undefined;
  query.assignDeptName = undefined;
  query.createTimeBegin = undefined;
  query.createTimeEnd = undefined;
  createTimeRange.value = undefined;
  query.pageNum = 1;
  load();
};

const visitActionLabel = (row: TicketVO) => {
  const status = String(row.visitStatus || '').toUpperCase();
  if (status === 'DONE' || status === 'FAILED') return '查看';
  if (status === 'IN_PROGRESS') return '继续回访';
  return '去回访';
};

const visitActionQuery = (row: TicketVO) => {
  const status = String(row.visitStatus || '').toUpperCase();
  const mode = String(row.visitMode || '').toUpperCase();
  const ticketStatus = String(row.ticketStatus || '').toUpperCase();
  const resolved = ticketStatus === 'RESOLVED' || ticketStatus === 'CLOSED';
  if (status === 'DONE' || status === 'FAILED') return 'view';
  if (mode === 'MANUAL') return 'register';
  if (mode === 'AI' && (status === 'IN_PROGRESS' || resolved)) return 'continue';
  return 'open';
};

const openProcess = (row: TicketVO, withVisitAction = false) => {
  router.push({
    path: `/callcenter/ticket/process/${row.id}`,
    query: {
      from: 'visit',
      fromPath: route.fullPath,
      ...(withVisitAction ? { visitAction: visitActionQuery(row) } : {})
    }
  });
};

const handleVisitAction = (row: TicketVO) => {
  openProcess(row, true);
};

onMounted(() => {
  applyReportDrillQuery();
  load();
});
watch(
  () => [route.query.beginDate, route.query.endDate, route.query.bizCategory, route.query.assignDeptName, route.query.metric],
  () => {
    if (!route.query.fromReport && !route.query.beginDate) return;
    applyReportDrillQuery();
    query.pageNum = 1;
    load();
  }
);
</script>

<style scoped>
.visit-page {
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 12px;
  height: calc(100vh - 84px);
  padding: 16px 18px 18px;
  overflow: hidden;
  background: #fff;
}

.visit-panel {
  margin-bottom: 0;
  border: 1px solid #ebeef5;
  border-radius: 6px;
  box-shadow: none;
}

.visit-panel--filter {
  flex-shrink: 0;
}

.visit-panel--filter :deep(.el-card__body) {
  padding: 12px 16px 4px;
}

.visit-query-form {
  margin-bottom: 0;
}

.drill-filter-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin: 0 0 8px;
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

.visit-panel--list {
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.visit-panel--list :deep(.el-card__body) {
  display: flex;
  flex-direction: column;
  flex: 1 1 auto;
  min-height: 0;
  height: 100%;
  padding: 12px 16px 8px;
  overflow: hidden;
}

.table-toolbar {
  flex-shrink: 0;
  margin-bottom: 10px;
}

.page-title {
  color: #303133;
  font-size: 14px;
  font-weight: 700;
}

.table-wrap {
  flex: 1 1 auto;
  width: 100%;
  min-height: 0;
  height: 0;
  overflow: hidden;
}

.table-wrap :deep(.el-table) {
  height: 100%;
}

.table-wrap :deep(.el-table th.el-table__cell) {
  color: #606266;
  font-weight: 600;
  background: #fafafa;
}

.visit-pager {
  flex: 0 0 auto;
  margin-top: 10px;
}

.visit-pager :deep(.pagination-container) {
  margin: 0 !important;
  padding: 4px 0 0 !important;
  overflow: hidden;
}

.visit-pager :deep(.el-pagination) {
  float: none !important;
  justify-content: flex-end;
}
</style>

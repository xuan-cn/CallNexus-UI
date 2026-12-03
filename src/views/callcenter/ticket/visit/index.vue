<template>
  <div class="visit-page">
    <el-card class="visit-panel" shadow="never">
      <el-form :model="query" inline size="small" class="visit-query">
        <el-form-item label="工单编号">
          <el-input v-model="query.ticketNo" clearable style="width: 150px" @keyup.enter="load" />
        </el-form-item>
        <el-form-item label="来电号码">
          <el-input v-model="query.callerNumber" clearable style="width: 140px" @keyup.enter="load" />
        </el-form-item>
        <el-form-item label="回访方式">
          <el-select v-model="query.visitMode" clearable style="width: 120px">
            <el-option label="人工回访" value="MANUAL" />
            <el-option label="智能体回访" value="AI" />
          </el-select>
        </el-form-item>
        <el-form-item label="回访状态">
          <el-select v-model="query.visitStatus" clearable style="width: 120px">
            <el-option label="待回访" value="PENDING" />
            <el-option label="回访中" value="IN_PROGRESS" />
            <el-option label="已回访" value="DONE" />
            <el-option label="回访失败" value="FAILED" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="handleSearch">查询</el-button>
          <el-button @click="resetQuery">重置</el-button>
        </el-form-item>
      </el-form>
    </el-card>

    <el-card class="visit-panel visit-list" shadow="never">
      <div class="toolbar">
        <strong>回访列表</strong>
        <span class="count">共 {{ total }} 条</span>
      </div>
      <el-table v-loading="loading" :data="rows" size="small" height="100%">
        <el-table-column label="工单编号" min-width="160">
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
            <el-tag size="small" effect="plain" :type="visitStatusTagType(row.visitStatus)">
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
        <el-table-column label="操作" fixed="right" width="100">
          <template #default="{ row }">
            <el-button link type="primary" @click="openProcess(row)">
              {{ visitActionLabel(row) }}
            </el-button>
          </template>
        </el-table-column>
      </el-table>
      <pagination v-show="total > 0" v-model:page="query.pageNum" v-model:limit="query.pageSize" :total="total" @pagination="load" />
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
const query = reactive<TicketQuery>({
  pageNum: 1,
  pageSize: 20,
  ticketNo: '',
  callerNumber: '',
  visitMode: undefined,
  visitStatus: undefined,
  visitOnly: true
});

const load = async () => {
  loading.value = true;
  try {
    const response: any = await listTickets({
      ...query,
      visitOnly: true,
      ticketNo: query.ticketNo || undefined,
      callerNumber: query.callerNumber || undefined,
      visitMode: query.visitMode || undefined,
      visitStatus: query.visitStatus || undefined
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
  // 人工：去登记结果；智能体：仅办结后才自动打开外呼抽屉，未办结只进处理页
  if (mode === 'MANUAL') return 'register';
  if (mode === 'AI' && (status === 'IN_PROGRESS' || resolved)) return 'continue';
  return 'open';
};

const openProcess = (row: TicketVO) => {
  router.push({
    path: `/callcenter/ticket/process/${row.id}`,
    query: {
      from: 'visit',
      // 记录侧栏菜单实际路径，避免返回时再开一个「回访列表」标签
      fromPath: route.fullPath,
      visitAction: visitActionQuery(row)
    }
  });
};

onMounted(load);
</script>

<style scoped lang="scss">
.visit-page {
  display: flex;
  flex-direction: column;
  gap: 10px;
  height: calc(100vh - 84px);
  min-height: 0;
  padding: 10px 12px;
  box-sizing: border-box;
}
.visit-panel {
  border-radius: 10px;
}
.visit-query {
  margin-bottom: 0;
}
.visit-list {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  :deep(.el-card__body) {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
  }
}
.toolbar {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 10px;
  strong {
    font-size: 15px;
  }
  .count {
    color: #64748b;
    font-size: 12px;
  }
}
</style>

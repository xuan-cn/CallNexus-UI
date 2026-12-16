<template>
  <div class="app-container assignment-page">
    <div class="workspace">
      <el-card class="task-panel" shadow="never">
        <template #header>
          <div class="panel-heading">
            <div class="panel-title">导入任务</div>
          </div>
        </template>
        <el-input v-model="taskQuery.taskName" clearable placeholder="搜索任务" class="task-search" @keyup.enter="searchTasks" @clear="searchTasks">
          <template #append><el-button :icon="Search" aria-label="搜索任务" @click="searchTasks" /></template>
        </el-input>
        <TaskDateFilter @change="changeTaskDates" />
        <div class="task-list-meta">
          <el-radio-group v-model="taskQuery.status" size="small" @change="searchTasks">
            <el-radio-button value="">全部</el-radio-button><el-radio-button value="ENABLED">启用</el-radio-button>
            <el-radio-button value="DISABLED">停用</el-radio-button>
          </el-radio-group>
          <span>{{ taskTotal }} 个</span>
        </div>
        <div v-loading="taskLoading" class="task-list">
          <TaskListItem
            v-for="task in tasks"
            :key="task.id"
            :task="task"
            :selected="`${task.id}` === `${selectedTaskId}`"
            mode="assignment"
            @select="selectTask"
          />
          <el-empty v-if="!taskLoading && !tasks.length" description="暂无导入任务" :image-size="64" />
        </div>
        <pagination
          v-show="taskTotal > 0"
          v-model:page="taskQuery.pageNum"
          v-model:limit="taskQuery.pageSize"
          :total="taskTotal"
          :page-sizes="[12, 24, 48]"
          :pager-count="5"
          :auto-scroll="false"
          layout="prev, pager, next"
          small
          class="task-pagination"
          @pagination="loadTasks"
        />
      </el-card>

      <el-card class="customer-panel" shadow="never">
        <template #header>
          <div class="panel-heading">
            <div class="panel-title">{{ selectedTask ? `资料分配 · ${selectedTask.taskName}` : '资料分配' }}</div>
            <div class="panel-desc">未分配资料仅管理员可见；重新分配会关闭原有效归属。</div>
          </div>
        </template>

        <el-empty v-if="!selectedTask" description="请选择导入任务" :image-size="80" />
        <template v-else>
          <el-form :model="query" :inline="true" label-width="68px" :class="{ 'is-search-collapsed': !queryExpanded }">
            <el-form-item label="分配状态">
              <el-select v-model="query.assignmentState" placeholder="全部状态" style="width: 140px" @change="search">
                <el-option v-for="option in stateOptions" :key="option.value" :label="option.label" :value="option.value" />
              </el-select>
            </el-form-item>
            <el-form-item label="客户电话">
              <el-input v-model="query.primaryPhone" clearable placeholder="手机号或电话" style="width: 160px" @keyup.enter="search" />
            </el-form-item>
            <el-form-item label="客户姓名">
              <el-input v-model="query.customerName" clearable placeholder="客户姓名" style="width: 140px" @keyup.enter="search" />
            </el-form-item>
            <el-form-item label="导入批次">
              <el-select v-model="query.importBatchId" clearable filterable placeholder="全部批次" style="width: 180px">
                <el-option v-for="batch in batches" :key="batch.batchId" :label="batch.fileName || '未命名批次'" :value="batch.batchId!" />
              </el-select>
            </el-form-item>
            <el-form-item label="客户类型">
              <el-input v-model="query.customerType" clearable placeholder="客户类型" style="width: 140px" @keyup.enter="search" />
            </el-form-item>
            <el-form-item label="标签">
              <el-input v-model="query.tags" clearable placeholder="标签关键字" style="width: 140px" @keyup.enter="search" />
            </el-form-item>
            <el-form-item>
              <el-button type="primary" icon="Search" @click="search">查询</el-button>
              <el-button icon="Refresh" @click="resetQuery">重置</el-button>
          <CollapsibleSearchToggle v-model="queryExpanded" />
            </el-form-item>
          </el-form>

          <el-row :gutter="10" class="mb8">
            <el-col :span="1.5">
              <el-button v-hasPermi="['callcenter:customer-assignment:assign']" type="primary" plain :disabled="!selectedRows.length" @click="openAssign()">
                分配选中{{ selectedRows.length ? `（${selectedRows.length}）` : '' }}
              </el-button>
            </el-col>
            <el-col :span="1.5">
              <el-button v-hasPermi="['callcenter:customer-assignment:assign']" plain :disabled="!total" @click="openAssignAll">
                平均分配筛选结果（{{ total }}）
              </el-button>
            </el-col>
            <el-col :span="1.5">
              <el-button icon="Refresh" @click="loadCustomers">刷新</el-button>
            </el-col>
          </el-row>

          <el-table v-loading="loading" :data="rows" class="assignment-table" row-key="id" @selection-change="selectedRows = $event">
            <el-table-column type="selection" width="46" />
            <el-table-column label="客户" min-width="140" show-overflow-tooltip>
              <template #default="{ row }">
                <span>{{ row.customerName || '未命名客户' }}</span>
              </template>
            </el-table-column>
            <el-table-column label="主号码" min-width="140">
              <template #default="{ row }">
                <span>{{ row.primaryPhone || '-' }}</span>
              </template>
            </el-table-column>
            <el-table-column label="客户类型" min-width="110">
              <template #default="{ row }">
                <el-tag v-if="row.customerType" size="small">{{ row.customerType }}</el-tag>
                <span v-else>-</span>
              </template>
            </el-table-column>
            <el-table-column label="来源渠道" min-width="110" show-overflow-tooltip>
              <template #default="{ row }">
                <span>{{ row.sourceChannel || '-' }}</span>
              </template>
            </el-table-column>
            <el-table-column label="标签" min-width="140" show-overflow-tooltip>
              <template #default="{ row }">
                <span>{{ row.tags || '-' }}</span>
              </template>
            </el-table-column>
            <el-table-column label="归属技能组" min-width="130">
              <template #default="{ row }">
                <el-tag v-if="row.skillGroupId" type="success" size="small">
                  {{ groupName(row.skillGroupId) }}
                </el-tag>
                <span v-else>-</span>
              </template>
            </el-table-column>
            <el-table-column label="归属坐席" min-width="140">
              <template #default="{ row }">
                <el-tag v-if="row.agentId" size="small">{{ agentName(row.agentId) }}</el-tag>
                <span v-else>-</span>
              </template>
            </el-table-column>
            <el-table-column label="创建时间" width="160" prop="createTime">
              <template #default="{ row }">
                <span>{{ row.createTime || '-' }}</span>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="88" fixed="right" align="center">
              <template #default="{ row }">
                <el-button link type="primary" @click="openAssign([row])">分配</el-button>
              </template>
            </el-table-column>
          </el-table>

          <pagination
            v-show="total > 0"
            v-model:page="query.pageNum"
            v-model:limit="query.pageSize"
            class="customer-pagination"
            :total="total"
            @pagination="loadCustomers"
          />
        </template>
      </el-card>
    </div>

    <el-drawer v-model="assignDrawer.visible" title="分配客户资料" size="560px" append-to-body @closed="resetAssign">
      <el-alert type="info" :closable="false" show-icon title="分配后只保留一条当前有效归属。坐席列表严格限定为所选技能组的有效成员。" />
      <el-form class="assign-form" :model="assignDrawer.form" label-width="100px">
        <el-form-item label="分配范围">
          <el-tag>{{ assignDrawer.form.selectAll ? `当前筛选结果 ${total} 个` : `${assignDrawer.form.customerIds.length} 个客户` }}</el-tag>
        </el-form-item>
        <el-form-item label="分配方式" required>
          <el-radio-group v-model="assignDrawer.form.allocationMode" @change="handleAllocationModeChange">
            <el-radio-button value="EVEN">组内平均分配</el-radio-button>
            <el-radio-button value="SPECIFIED_AGENT">指定坐席</el-radio-button>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="技能组" required>
          <el-select v-model="assignDrawer.form.skillGroupId" filterable class="w-full" placeholder="请选择技能组" @change="handleSkillGroupChange">
            <el-option v-for="group in enabledGroups" :key="group.id" :label="group.groupName" :value="group.id" />
          </el-select>
        </el-form-item>
        <el-form-item v-if="assignDrawer.form.allocationMode === 'SPECIFIED_AGENT'" label="具体坐席" required>
          <el-select
            v-model="assignDrawer.form.agentId"
            filterable
            class="w-full"
            :disabled="!assignDrawer.form.skillGroupId"
            placeholder="请选择具体坐席"
          >
            <el-option v-for="agent in availableAgents" :key="agent.id" :label="agent.agentName" :value="agent.id" />
          </el-select>
        </el-form-item>
        <template v-else>
          <el-form-item label="参与坐席" required>
            <div class="agent-selector">
              <div class="agent-selector-toolbar">
                <span>仅选择本次实际参与资料分配的坐席</span>
                <div>
                  <el-button link type="primary" :disabled="!availableAgents.length" @click="selectAllAvailableAgents">全选有效坐席</el-button>
                  <el-button link :disabled="!assignDrawer.form.agentIds?.length" @click="assignDrawer.form.agentIds = []">清空</el-button>
                </div>
              </div>
              <el-select
                v-model="assignDrawer.form.agentIds"
                multiple
                collapse-tags
                collapse-tags-tooltip
                filterable
                class="w-full"
                :disabled="!assignDrawer.form.skillGroupId"
                placeholder="请选择参与平均分配的坐席"
              >
                <el-option v-for="agent in availableAgents" :key="agent.id" :label="agent.agentName" :value="agent.id" />
              </el-select>
              <div v-if="assignDrawer.form.skillGroupId && !availableAgents.length" class="agent-selector-empty">当前技能组没有启用的坐席</div>
            </div>
          </el-form-item>
          <el-form-item label="分配预览">
            <el-alert :closable="false" :type="selectedAllocationAgents.length ? 'success' : 'warning'" :title="allocationPreview" show-icon />
          </el-form-item>
        </template>
        <el-form-item label="客户类型"><el-input v-model="assignDrawer.form.customerType" /></el-form-item>
        <el-form-item label="来源渠道"><el-input v-model="assignDrawer.form.sourceChannel" /></el-form-item>
        <el-form-item label="标签"><el-input v-model="assignDrawer.form.tags" /></el-form-item>
        <el-form-item label="分配备注">
          <el-input v-model="assignDrawer.form.remark" type="textarea" :rows="4" maxlength="500" show-word-limit />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="assignDrawer.visible = false">取消</el-button>
        <el-button type="primary" :loading="assignDrawer.loading" @click="submitAssign">确认分配</el-button>
      </template>
    </el-drawer>
  </div>
</template>

<script setup name="CustomerAssignment" lang="ts">
import { Search } from '@element-plus/icons-vue';
import TaskListItem from '../customer-import-task/components/TaskListItem.vue';
import TaskDateFilter from '../customer-import-task/components/TaskDateFilter.vue';
import { ElMessage } from 'element-plus';
import type { CustomerAssignmentForm, CustomerImportResultVO, CustomerQuery, CustomerVO } from '@/api/callcenter/customer';
import { listAgents } from '@/api/callcenter/agent';
import type { AgentVO } from '@/api/callcenter/agent/types';
import { listSkillGroups } from '@/api/callcenter/skill-group';
import type { SkillGroupVO } from '@/api/callcenter/skill-group/types';
import {
  assignImportTaskCustomers,
  pageImportTaskBatches,
  pageImportTaskCustomers,
  pageImportTasks,
  type CustomerImportTaskQuery,
  type CustomerImportTaskVO
} from '@/api/callcenter/customer-import-task';

import CollapsibleSearchToggle from '@/components/CollapsibleSearchToggle/index.vue';

const queryExpanded = ref(false);

const taskLoading = ref(false);
const tasks = ref<CustomerImportTaskVO[]>([]);
const taskTotal = ref(0);
const selectedTaskId = ref<string | number>();
const taskQuery = reactive<CustomerImportTaskQuery>({ pageNum: 1, pageSize: 12, taskName: '', status: '' });
let taskRequestId = 0;
const selectedTask = computed(() => tasks.value.find((item) => `${item.id}` === `${selectedTaskId.value}`));
const loading = ref(false);
const rows = ref<CustomerVO[]>([]);
const total = ref(0);
const selectedRows = ref<CustomerVO[]>([]);
const batches = ref<CustomerImportResultVO[]>([]);
const skillGroups = ref<SkillGroupVO[]>([]);
const agents = ref<AgentVO[]>([]);
const enabledGroups = computed(() => skillGroups.value.filter((item) => item.enabled));
const availableAgents = computed(() => {
  const group = skillGroups.value.find((item) => `${item.id}` === `${assignDrawer.form.skillGroupId}`);
  const ids = new Set((group?.agentIds || []).map(String));
  return agents.value.filter((item) => item.enabled && ids.has(String(item.id)));
});
const stateOptions = [
  { label: '全部', value: '' },
  { label: '未分配', value: 'UNASSIGNED' },
  { label: '已分配', value: 'ASSIGNED' }
];
const defaultQuery = (): CustomerQuery => ({ pageNum: 1, pageSize: 10, assignmentState: 'UNASSIGNED' });
const query = reactive<CustomerQuery>(defaultQuery());
const defaultAssign = (): CustomerAssignmentForm => ({
  customerIds: [],
  selectAll: false,
  allocationMode: 'EVEN',
  customerType: '',
  sourceChannel: '',
  tags: '',
  skillGroupId: undefined,
  agentId: undefined,
  agentIds: [],
  remark: ''
});
const assignDrawer = reactive({ visible: false, loading: false, form: defaultAssign() });
const assignmentTargetCount = computed(() => (assignDrawer.form.selectAll ? total.value : assignDrawer.form.customerIds.length));
const selectedAllocationAgents = computed(() => {
  const selectedIds = new Set((assignDrawer.form.agentIds || []).map(String));
  return availableAgents.value.filter((agent) => selectedIds.has(String(agent.id)));
});
const allocationPreview = computed(() => {
  if (!assignDrawer.form.skillGroupId) return '选择技能组后可查看平均分配结果';
  const agentCount = selectedAllocationAgents.value.length;
  if (!availableAgents.value.length) return '当前技能组没有启用的坐席，无法平均分配';
  if (!agentCount) return '请选择参与本次平均分配的坐席，也可以一键全选';
  const minimum = Math.floor(assignmentTargetCount.value / agentCount);
  const remainder = assignmentTargetCount.value % agentCount;
  if (!remainder) return `${assignmentTargetCount.value} 条资料将平均分给 ${agentCount} 位坐席，每人 ${minimum} 条`;
  return `${assignmentTargetCount.value} 条资料将分给 ${agentCount} 位坐席，每人 ${minimum}～${minimum + 1} 条，最多相差 1 条`;
});

const loadTasks = async () => {
  const requestId = ++taskRequestId;
  taskLoading.value = true;
  try {
    const response = await pageImportTasks(taskQuery);
    if (requestId !== taskRequestId) return;
    tasks.value = response.rows || [];
    taskTotal.value = response.total || 0;
    if (!tasks.value.some((task) => `${task.id}` === `${selectedTaskId.value}`)) {
      if (tasks.value.length) selectTask(tasks.value[0]);
      else {
        selectedTaskId.value = undefined;
        rows.value = [];
        total.value = 0;
        selectedRows.value = [];
        batches.value = [];
        loading.value = false;
      }
    }
  } finally {
    if (requestId === taskRequestId) taskLoading.value = false;
  }
};
const searchTasks = () => {
  taskQuery.pageNum = 1;
  loadTasks();
};
const changeTaskDates = (from?: string, to?: string) => {
  taskQuery.createdDateFrom = from;
  taskQuery.createdDateTo = to;
  searchTasks();
};
const selectTask = (task: CustomerImportTaskVO) => {
  selectedTaskId.value = task.id;
  Object.assign(query, defaultQuery());
  selectedRows.value = [];
  loadBatches();
  loadCustomers();
};
const loadBatches = async () => {
  if (!selectedTaskId.value) return;
  const taskId = selectedTaskId.value;
  const response = await pageImportTaskBatches(taskId, { pageNum: 1, pageSize: 200 });
  if (`${taskId}` !== `${selectedTaskId.value}`) return;
  batches.value = response.rows || [];
};
const loadCustomers = async () => {
  if (!selectedTaskId.value) return;
  const taskId = selectedTaskId.value;
  loading.value = true;
  try {
    const response = await pageImportTaskCustomers(taskId, query);
    if (`${taskId}` !== `${selectedTaskId.value}`) return;
    rows.value = response.rows || [];
    total.value = response.total || 0;
  } finally {
    if (`${taskId}` === `${selectedTaskId.value}`) loading.value = false;
  }
};
const search = () => {
  query.pageNum = 1;
  selectedRows.value = [];
  loadCustomers();
};
const resetQuery = () => {
  Object.assign(query, defaultQuery());
  loadCustomers();
};
const openAssign = (targets?: CustomerVO[]) => {
  const list = targets?.length ? targets : selectedRows.value;
  if (!list.length) return ElMessage.warning('请选择客户');
  const first = list[0];
  assignDrawer.form = {
    ...defaultAssign(),
    customerIds: list.map((item) => item.id),
    customerType: list.length === 1 ? first.customerType : '',
    sourceChannel: list.length === 1 ? first.sourceChannel : '',
    tags: list.length === 1 ? first.tags : '',
    skillGroupId: list.length === 1 ? first.skillGroupId : undefined,
    agentId: list.length === 1 ? first.agentId : undefined,
    remark: list.length === 1 ? first.assignmentRemark : ''
  };
  assignDrawer.visible = true;
};
const openAssignAll = () => {
  assignDrawer.form = {
    ...defaultAssign(),
    allocationMode: 'EVEN',
    selectAll: true,
    selectionQuery: { ...query, pageNum: undefined, pageSize: undefined }
  };
  assignDrawer.visible = true;
};
const resetAssign = () => {
  assignDrawer.loading = false;
  assignDrawer.form = defaultAssign();
};
const handleAllocationModeChange = () => {
  assignDrawer.form.agentId = undefined;
  assignDrawer.form.agentIds = [];
};
const handleSkillGroupChange = () => {
  assignDrawer.form.agentId = undefined;
  assignDrawer.form.agentIds = [];
};
const selectAllAvailableAgents = () => {
  assignDrawer.form.agentIds = availableAgents.value.map((agent) => agent.id);
};
const submitAssign = async () => {
  if (!selectedTaskId.value || !assignDrawer.form.skillGroupId) return ElMessage.warning('请选择技能组');
  if (assignDrawer.form.allocationMode === 'EVEN' && !selectedAllocationAgents.value.length) {
    return ElMessage.warning('请选择参与平均分配的坐席');
  }
  if (assignDrawer.form.allocationMode === 'SPECIFIED_AGENT' && !assignDrawer.form.agentId) return ElMessage.warning('请选择具体坐席');
  if (assignDrawer.form.agentId && !availableAgents.value.some((item) => `${item.id}` === `${assignDrawer.form.agentId}`)) {
    return ElMessage.warning('所选坐席不属于当前技能组');
  }
  if (
    assignDrawer.form.allocationMode === 'EVEN' &&
    (assignDrawer.form.agentIds || []).some((id) => !availableAgents.value.some((item) => `${item.id}` === `${id}`))
  ) {
    return ElMessage.warning('参与分配的坐席包含已停用或不属于当前技能组的坐席');
  }
  assignDrawer.loading = true;
  try {
    await assignImportTaskCustomers(selectedTaskId.value, assignDrawer.form);
    ElMessage.success(assignDrawer.form.allocationMode === 'EVEN' ? '平均分配成功' : '分配成功');
    assignDrawer.visible = false;
    selectedRows.value = [];
    await loadTasks();
    await loadCustomers();
  } finally {
    assignDrawer.loading = false;
  }
};
const groupName = (id?: string | number) => skillGroups.value.find((item) => `${item.id}` === `${id}`)?.groupName || `${id || '-'}`;
const agentName = (id?: string | number) => {
  const item = agents.value.find((agent) => `${agent.id}` === `${id}`);
  return item ? `${item.agentName}（${item.agentCode}）` : `${id || '-'}`;
};

onMounted(async () => {
  const [groups, agentPage] = await Promise.all([listSkillGroups(), listAgents({ pageNum: 1, pageSize: 1000, enabled: true })]);
  skillGroups.value = groups.data || [];
  agents.value = agentPage.rows || [];
  await loadTasks();
});
</script>

<style scoped>
.assignment-page,
.workspace {
  height: calc(100vh - 105px);
}

.workspace {
  display: grid;
  grid-template-columns: 260px minmax(0, 1fr);
  gap: 14px;
}

.task-panel,
.customer-panel {
  min-height: 0;
  min-width: 0;
}
.task-panel {
  display: flex;
  flex-direction: column;
}

.task-panel :deep(.el-card__header),
.customer-panel :deep(.el-card__header) {
  padding: 14px 16px !important;
}

.task-panel :deep(.el-card__body) {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
  padding: 12px 14px 10px !important;
}

.customer-panel :deep(.el-card__body) {
  display: flex;
  flex-direction: column;
  height: calc(100% - 70px);
  padding: 12px 14px 10px !important;
}

.panel-heading {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.panel-title {
  color: #303133;
  font-size: 16px;
  font-weight: 600;
  line-height: 1.3;
}

.panel-desc {
  color: #909399;
  font-size: 12px;
  line-height: 1.45;
}

.task-search {
  flex: none;
}

.task-list {
  flex: 1;
  min-height: 0;
  margin-top: 8px;
  overflow: auto;
}

.task-list-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: 10px;
  color: var(--el-text-color-secondary);
  font-size: 12px;
}

.task-pagination {
  flex: none;
  padding: 8px 0 0;
}

.assignment-table {
  width: 100%;
}

.customer-pagination {
  margin-top: 12px;
}

.assign-form {
  margin-top: 18px;
}

.agent-selector {
  width: 100%;
}

.agent-selector-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 8px;
  color: #909399;
  font-size: 12px;
}

.agent-selector-toolbar > div {
  display: flex;
  flex-shrink: 0;
  gap: 4px;
}

.agent-selector-empty {
  margin-top: 6px;
  color: #e6a23c;
  font-size: 12px;
}

.w-full {
  width: 100%;
}

@media (max-width: 1200px) {
  .workspace {
    grid-template-columns: 240px minmax(0, 1fr);
  }
}
@media (max-width: 800px) {
  .assignment-page,
  .workspace {
    height: auto;
  }
  .workspace {
    grid-template-columns: minmax(0, 1fr);
  }
  .task-panel {
    height: 340px;
  }
}
</style>

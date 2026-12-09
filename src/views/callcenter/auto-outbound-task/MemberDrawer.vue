<template>
  <el-drawer v-model="visible" class="member-drawer" :title="`名单管理 · ${task?.taskName || ''}`" size="920px">
    <div class="drawer-body">
      <el-alert
        class="drawer-alert"
        title="来源规则只决定下次生成哪些客户；生成后形成号码快照，客户资料变化不会自动改写已有名单。"
        type="info"
        :closable="false"
        show-icon
      />

      <section class="panel panel--source">
        <div class="panel-head">
          <div class="panel-title">
            <span class="panel-dot panel-dot--source" />
            <strong>客户资料来源</strong>
          </div>
          <el-button type="success" plain @click="openSourceDialog">添加来源</el-button>
        </div>
        <el-table v-loading="sourceLoading" :data="sources" class="panel-table" empty-text="尚未配置资料来源" max-height="220">
          <el-table-column label="导入任务" prop="importTaskName" min-width="150" />
          <el-table-column label="筛选条件" prop="filterSummary" min-width="360" show-overflow-tooltip />
          <el-table-column label="状态" width="90">
            <template #default="{ row }">
              <el-tag effect="light" round :type="row.enabled ? 'success' : 'info'">{{ row.enabled ? '启用' : '停用' }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="80">
            <template #default="{ row }">
              <el-button link type="danger" :disabled="(task?.totalCount || 0) > 0" @click="removeSource(row)">删除</el-button>
            </template>
          </el-table-column>
        </el-table>
      </section>

      <section class="panel panel--members">
        <div class="panel-head">
          <div class="panel-title">
            <span class="panel-dot panel-dot--members" />
            <strong>名单快照</strong>
            <span class="count-pill">共 {{ memberTotal }} 条</span>
          </div>
          <div class="panel-actions">
            <el-input v-model="memberQuery.phoneNumber" clearable placeholder="搜索号码" class="phone-search" @keyup.enter="loadMembers" />
            <el-select v-model="memberQuery.status" clearable placeholder="全部状态" class="status-select" @change="loadMembers">
              <el-option label="待拨打" value="PENDING" />
              <el-option label="已拦截" value="BLOCKED" />
              <el-option label="已完成" value="COMPLETED" />
              <el-option label="待重试" value="RETRY" />
              <el-option label="拨打中" value="DIALING" />
            </el-select>
            <el-button type="primary" :disabled="sources.length === 0" :loading="materializing" @click="materialize">生成名单</el-button>
          </div>
        </div>

        <el-table v-loading="memberLoading" :data="members" class="panel-table" empty-text="暂无名单，请先添加来源并生成" height="390">
          <el-table-column label="客户" min-width="140">
            <template #default="{ row }">
              <div class="customer-cell">
                <span class="customer-avatar">{{ (row.customerName || '客').slice(0, 1) }}</span>
                <span class="customer-name">{{ row.customerName || '未命名客户' }}</span>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="拨打号码" min-width="160">
            <template #default="{ row }">
              <div class="phone-cell">
                <span class="phone-chip">{{ row.phoneNumber }}</span>
                <small>{{ row.phoneLabel || '未设置标签' }}</small>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="来源任务" prop="sourceImportTaskId" min-width="140" show-overflow-tooltip />
          <el-table-column label="状态" width="100">
            <template #default="{ row }">
              <el-tag effect="light" round :type="memberStatusType(row.status)">{{ memberStatus(row.status) }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column label="最近结果" min-width="170">
            <template #default="{ row }">
              <div class="result-cell">
                <div>{{ row.lastResultLabel || row.blockedReason || '-' }}</div>
                <span v-if="row.failureCategoryLabel" class="result-pill" :class="row.retryable ? 'is-retry' : 'is-fail'">
                  {{ row.failureCategoryLabel }} · {{ row.retryable ? '可重试' : '不重试' }}
                </span>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="结果说明" min-width="180" show-overflow-tooltip>
            <template #default="{ row }">{{ row.lastResultRemark || row.blockedReason || '-' }}</template>
          </el-table-column>
          <el-table-column label="最近呼叫" width="168">
            <template #default="{ row }">
              <span class="time-text">{{ row.lastAttemptAt || '-' }}</span>
            </template>
          </el-table-column>
        </el-table>

        <pagination
          v-show="memberTotal > 0"
          v-model:page="memberQuery.pageNum"
          v-model:limit="memberQuery.pageSize"
          class="member-pagination"
          :total="memberTotal"
          @pagination="loadMembers"
        />
      </section>
    </div>

    <el-dialog v-model="sourceDialog" title="添加客户资料来源" width="820px" append-to-body destroy-on-close>
      <el-form :model="sourceForm" label-width="110px">
        <el-form-item label="导入任务" required>
          <el-select v-model="sourceForm.importTaskId" filterable class="full" @change="handleImportTaskChange">
            <el-option v-for="item in importTasks" :key="item.id" :label="item.taskName" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="限定批次">
          <el-select
            v-model="sourceForm.importBatchId"
            clearable
            filterable
            class="full"
            :loading="batchLoading"
            :disabled="!sourceForm.importTaskId"
            placeholder="留空表示该任务全部成功导入客户"
          >
            <el-option v-for="item in importBatches" :key="item.batchId" :label="batchLabel(item)" :value="item.batchId" />
            <template #empty>
              <el-empty :image-size="56" description="该任务暂无可用的成功导入批次" />
            </template>
          </el-select>
        </el-form-item>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="客户类型"><el-input v-model="sourceForm.customerType" clearable /></el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="标签包含"><el-input v-model="sourceForm.tags" clearable /></el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="归属技能组">
              <el-select v-model="sourceForm.skillGroupId" clearable class="full">
                <el-option v-for="item in skillGroups" :key="item.value" :label="item.label" :value="item.value" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="归属坐席">
              <el-select v-model="sourceForm.agentId" clearable class="full">
                <el-option v-for="item in agents" :key="item.value" :label="item.label" :value="item.value" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="归属状态">
              <el-select v-model="sourceForm.assignmentState" class="full">
                <el-option label="全部" value="ALL" />
                <el-option label="已分配" value="ASSIGNED" />
                <el-option label="未分配" value="UNASSIGNED" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="号码策略">
              <el-select v-model="sourceForm.phoneStrategy" class="full">
                <el-option label="主号码，没有则跳过" value="PRIMARY_ONLY" />
                <el-option label="主号码优先，没有则取首个有效号码" value="PRIMARY_OR_FIRST" />
                <el-option label="指定标签优先，没有则取主号码" value="LABEL_OR_PRIMARY" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>
        <el-form-item v-if="sourceForm.phoneStrategy === 'LABEL_OR_PRIMARY'" label="号码标签" required>
          <el-input v-model="sourceForm.phoneLabel" clearable placeholder="例如：本人、工作电话、备用号码" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="sourceDialog = false">取消</el-button>
        <el-button type="primary" :loading="sourceSaving" @click="saveSource">保存来源</el-button>
      </template>
    </el-dialog>
  </el-drawer>
</template>

<script setup lang="ts">
import { getCurrentInstance, reactive, ref } from 'vue';
import {
  addAutoOutboundSource,
  deleteAutoOutboundSource,
  listAutoOutboundSources,
  materializeAutoOutboundMembers,
  pageAutoOutboundMembers
} from '@/api/callcenter/auto-outbound-task';
import type {
  AutoOutboundMemberVO,
  AutoOutboundSourceForm,
  AutoOutboundSourceVO,
  AutoOutboundTaskVO
} from '@/api/callcenter/auto-outbound-task/types';
import { pageImportTaskBatches, pageImportTasks, type CustomerImportTaskVO } from '@/api/callcenter/customer-import-task';
import type { CustomerImportResultVO } from '@/api/callcenter/customer';
import { listSkillGroups } from '@/api/callcenter/skill-group';
import { listAgents } from '@/api/callcenter/agent';

const { proxy } = getCurrentInstance()!;
const visible = ref(false);
const task = ref<AutoOutboundTaskVO>();
const sources = ref<AutoOutboundSourceVO[]>([]);
const members = ref<AutoOutboundMemberVO[]>([]);
const memberTotal = ref(0);
const sourceLoading = ref(false);
const memberLoading = ref(false);
const materializing = ref(false);
const sourceDialog = ref(false);
const sourceSaving = ref(false);
const importTasks = ref<CustomerImportTaskVO[]>([]);
const importBatches = ref<CustomerImportResultVO[]>([]);
const batchLoading = ref(false);
const skillGroups = ref<Array<{ label: string; value: string | number }>>([]);
const agents = ref<Array<{ label: string; value: string | number }>>([]);
const memberQuery = reactive({ pageNum: 1, pageSize: 10, status: '', phoneNumber: '' });
const newSource = (): AutoOutboundSourceForm => ({ assignmentState: 'ALL', phoneStrategy: 'PRIMARY_OR_FIRST', enabled: true });
const sourceForm = reactive<AutoOutboundSourceForm>(newSource());
let openSequence = 0;
let batchLoadSequence = 0;
const resetSourceForm = () => {
  sourceForm.importTaskId = undefined;
  sourceForm.importBatchId = undefined;
  sourceForm.customerType = undefined;
  sourceForm.tags = undefined;
  sourceForm.skillGroupId = undefined;
  sourceForm.agentId = undefined;
  sourceForm.assignmentState = 'ALL';
  sourceForm.phoneStrategy = 'PRIMARY_OR_FIRST';
  sourceForm.phoneLabel = undefined;
  sourceForm.enabled = true;
  importBatches.value = [];
};
const loadOptions = async () => {
  const [taskPage, groups, agentRows] = await Promise.all([
    pageImportTasks({ pageNum: 1, pageSize: 1000, status: 'ENABLED' }),
    listSkillGroups(),
    listAgents({ enabled: true })
  ]);
  importTasks.value = taskPage.rows || [];
  skillGroups.value = groups.data.filter((item) => item.enabled).map((item) => ({ label: item.groupName, value: item.id }));
  agents.value = agentRows.data.filter((item) => item.enabled).map((item) => ({ label: `${item.agentName}（${item.agentCode}）`, value: item.id }));
};
const openSourceDialog = () => {
  resetSourceForm();
  sourceDialog.value = true;
};
const handleImportTaskChange = async (taskId?: string | number) => {
  sourceForm.importBatchId = undefined;
  importBatches.value = [];
  const sequence = ++batchLoadSequence;
  if (!taskId) return;
  batchLoading.value = true;
  try {
    const result = await pageImportTaskBatches(taskId, { pageNum: 1, pageSize: 1000 });
    if (sequence !== batchLoadSequence || String(sourceForm.importTaskId) !== String(taskId)) return;
    importBatches.value = (result.rows || []).filter((item) => ['SUCCESS', 'PARTIAL_SUCCESS'].includes(item.status || ''));
  } finally {
    if (sequence === batchLoadSequence) batchLoading.value = false;
  }
};
const batchLabel = (batch: CustomerImportResultVO) => {
  const status = batch.status === 'PARTIAL_SUCCESS' ? '部分成功' : '成功';
  return `${batch.fileName || `批次 ${batch.batchId}`} · ${status} · 导入 ${batch.importedCount || 0} 条${batch.createTime ? ` · ${batch.createTime}` : ''}`;
};
const fetchSources = async (taskId: string | number, sequence: number) => {
  sourceLoading.value = true;
  try {
    const result = await listAutoOutboundSources(taskId);
    if (sequence === openSequence && String(task.value?.id) === String(taskId)) {
      sources.value = result.data || [];
    }
  } finally {
    if (sequence === openSequence) sourceLoading.value = false;
  }
};
const fetchMembers = async (taskId: string | number, sequence: number) => {
  memberLoading.value = true;
  try {
    const result = await pageAutoOutboundMembers(taskId, memberQuery);
    if (sequence === openSequence && String(task.value?.id) === String(taskId)) {
      members.value = result.rows || [];
      memberTotal.value = result.total || 0;
    }
  } finally {
    if (sequence === openSequence) memberLoading.value = false;
  }
};
const loadSources = async () => {
  if (task.value?.id) await fetchSources(task.value.id, openSequence);
};
const loadMembers = async () => {
  if (task.value?.id) await fetchMembers(task.value.id, openSequence);
};

const open = async (row: AutoOutboundTaskVO) => {
  const sequence = ++openSequence;
  task.value = row;
  visible.value = true;
  resetSourceForm();
  memberQuery.pageNum = 1;
  sources.value = [];
  members.value = [];
  memberTotal.value = 0;

  // 主体数据独立加载，不能被下拉选项接口失败或变慢阻断。
  await Promise.allSettled([fetchSources(row.id, sequence), fetchMembers(row.id, sequence), loadOptions()]);
};
const saveSource = async () => {
  if (!task.value || !sourceForm.importTaskId) {
    proxy?.$modal.msgWarning('请选择客户资料导入任务');
    return;
  }
  if (sourceForm.phoneStrategy === 'LABEL_OR_PRIMARY' && !sourceForm.phoneLabel?.trim()) {
    proxy?.$modal.msgWarning('请输入优先使用的号码标签');
    return;
  }
  sourceSaving.value = true;
  try {
    await addAutoOutboundSource(task.value.id, sourceForm);
    sourceDialog.value = false;
    resetSourceForm();
    await loadSources();
  } finally {
    sourceSaving.value = false;
  }
};
const removeSource = async (row: AutoOutboundSourceVO) => {
  if (!task.value) return;
  await proxy?.$modal.confirm('确认删除该名单来源吗？');
  await deleteAutoOutboundSource(task.value.id, row.id);
  await loadSources();
};
const materialize = async () => {
  if (!task.value) return;
  materializing.value = true;
  try {
    const result = (await materializeAutoOutboundMembers(task.value.id)).data;
    proxy?.$modal.msgSuccess(
      `生成完成：新增 ${result.addedCount}，黑名单拦截 ${result.blacklistedCount}，重复 ${result.duplicateCount}，无效号码 ${result.invalidPhoneCount}`
    );
    await loadMembers();
  } finally {
    materializing.value = false;
  }
};
const memberStatus = (status: string) =>
  ({ PENDING: '待拨打', BLOCKED: '已拦截', COMPLETED: '已完成', RETRY: '待重试', DIALING: '拨打中', SKIPPED: '已跳过', CLAIMED: '已认领', SCHEDULED: '已排期' })[
    status
  ] || status;
const memberStatusType = (status: string) =>
  ({
    PENDING: 'success',
    RETRY: 'warning',
    DIALING: 'primary',
    CLAIMED: 'primary',
    SCHEDULED: 'warning',
    BLOCKED: 'danger',
    SKIPPED: 'info',
    COMPLETED: 'primary'
  }[status] || 'info');
defineExpose({ open });
</script>

<style scoped>
.member-drawer :deep(.el-drawer__header) {
  margin-bottom: 12px;
  padding: 16px 22px 12px;
  border-bottom: 1px solid #dbeafe;
  background: linear-gradient(90deg, #eff6ff, #ffffff 55%, #ecfeff);
}

.member-drawer :deep(.el-drawer__title) {
  color: #0f172a;
  font-size: 16px;
  font-weight: 700;
}

.member-drawer :deep(.el-drawer__body) {
  padding: 16px 22px 22px;
  background: #ffffff;
}

.drawer-body {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-height: 100%;
  background: #ffffff;
}

.drawer-alert {
  margin: 0;
  border: 1px solid #93c5fd;
  border-radius: 10px;
  background: #eff6ff;
}

.drawer-alert :deep(.el-alert__title) {
  color: #1e40af;
  font-size: 13px;
  line-height: 1.5;
}

.panel {
  padding: 0;
  overflow: hidden;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  background: #ffffff;
}

.panel--source {
  border-color: #99f6e4;
  box-shadow: 0 6px 16px rgba(15, 118, 110, 0.05);
}

.panel--members {
  border-color: #bfdbfe;
  box-shadow: 0 6px 16px rgba(37, 99, 235, 0.05);
}

.panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 14px;
}

.panel--source .panel-head {
  background: linear-gradient(90deg, #f0fdfa, #ffffff);
  border-bottom: 1px solid #ccfbf1;
}

.panel--members .panel-head {
  background: linear-gradient(90deg, #eff6ff, #ffffff);
  border-bottom: 1px solid #dbeafe;
}

.panel-title {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  color: #0f172a;
}

.panel-title strong {
  font-size: 14px;
  font-weight: 700;
}

.panel-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
}

.panel-dot--source {
  background: #14b8a6;
  box-shadow: 0 0 0 4px rgba(20, 184, 166, 0.18);
}

.panel-dot--members {
  background: #3b82f6;
  box-shadow: 0 0 0 4px rgba(59, 130, 246, 0.18);
}

.count-pill {
  padding: 2px 9px;
  border-radius: 999px;
  background: #dbeafe;
  color: #1d4ed8;
  font-size: 12px;
  font-weight: 700;
}

.panel-actions {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
}

.panel-table {
  width: calc(100% - 28px);
  margin: 0 14px 14px;
  overflow: hidden;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
}

.panel-table :deep(.el-table th.el-table__cell) {
  color: #475569;
  font-size: 13px;
  font-weight: 600;
  background: #f8fafc;
}

.panel-table :deep(.el-table .el-table__cell) {
  padding: 11px 0;
}

.panel-table :deep(.el-table__cell .cell) {
  padding-right: 12px;
  padding-left: 12px;
}

.panel-table :deep(.el-table__row:hover > td.el-table__cell) {
  background: #f0f9ff !important;
}

.panel-table :deep(.el-table__empty-text) {
  color: #94a3b8;
}

.customer-cell {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  max-width: 100%;
}

.customer-avatar {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border-radius: 8px;
  background: linear-gradient(135deg, #2dd4bf, #2563eb);
  color: #fff;
  font-size: 12px;
  font-weight: 700;
}

.customer-name {
  overflow: hidden;
  color: #0f172a;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.phone-cell {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.phone-chip {
  display: inline-flex;
  align-self: flex-start;
  padding: 2px 8px;
  border: 1px solid #bfdbfe;
  border-radius: 999px;
  background: #eff6ff;
  color: #1d4ed8;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 12px;
  font-weight: 700;
}

.result-cell {
  display: flex;
  flex-direction: column;
  gap: 6px;
  color: #334155;
}

.result-pill {
  display: inline-flex;
  align-self: flex-start;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 650;
  line-height: 18px;
}

.result-pill.is-retry {
  border: 1px solid #fdba74;
  background: #fff7ed;
  color: #c2410c;
}

.result-pill.is-fail {
  border: 1px solid #fda4af;
  background: #fff1f2;
  color: #be123c;
}

.time-text,
small {
  color: #94a3b8;
  font-size: 12px;
  font-weight: 400;
}

.phone-search {
  width: 150px;
}

.status-select {
  width: 118px;
}

.member-pagination {
  margin: 0 14px 12px;
}

.full {
  width: 100%;
}
</style>

<template>
  <section class="workflow-library" aria-label="AI 编排列表">
    <el-card shadow="never" class="mb-2">
      <el-form inline :model="filters" class="library-filters" @submit.prevent="search">
        <el-form-item label="编排名称">
          <el-input v-model="filters.keyword" clearable placeholder="请输入编排名称" style="width: 220px" @clear="search" />
        </el-form-item>
        <el-form-item label="场景">
          <el-select v-model="filters.scene" clearable placeholder="全部场景" style="width: 150px" @change="search">
            <el-option v-for="item in scenes" :key="item.value" :label="item.label" :value="item.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="状态">
          <el-select v-model="filters.status" clearable placeholder="全部状态" style="width: 130px" @change="search">
            <el-option label="启用" value="enabled" />
            <el-option label="停用" value="disabled" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" icon="Search" native-type="submit">查询</el-button>
          <el-button icon="Refresh" @click="reset">重置</el-button>
        </el-form-item>
      </el-form>
    </el-card>
    <el-card shadow="never">
      <div class="toolbar">
        <el-button v-hasPermi="['callcenter:ai-workflow:create']" type="primary" plain icon="Plus" @click="emit('create')">新增编排</el-button>
        <el-button circle icon="Refresh" title="刷新" aria-label="刷新" :loading="loading" @click="emit('refresh')" />
      </div>
      <el-table v-loading="loading" :data="pageRows" row-key="id">
        <el-table-column label="编排名称" prop="workflowName" min-width="220" show-overflow-tooltip />
        <el-table-column label="场景" width="100"
          ><template #default="{ row }">{{ sceneName(row.sceneType) }}</template></el-table-column
        >
        <el-table-column label="草稿" width="80"
          ><template #default="{ row }">{{ row.draftVersionNo ? `v${row.draftVersionNo}` : '-' }}</template></el-table-column
        >
        <el-table-column label="已发布" width="95"
          ><template #default="{ row }"
            ><el-tag v-if="row.publishedVersionNo" size="small" type="success">v{{ row.publishedVersionNo }}</el-tag
            ><span v-else class="muted">未发布</span></template
          ></el-table-column
        >
        <el-table-column label="绑定助手" width="90" align="center"
          ><template #default="{ row }">{{ row.bindingCount ?? 0 }}</template></el-table-column
        >
        <el-table-column label="状态" width="85"
          ><template #default="{ row }"
            ><el-tag size="small" :type="row.enabled ? 'success' : 'info'">{{ row.enabled ? '启用' : '停用' }}</el-tag></template
          ></el-table-column
        >
        <el-table-column label="更新时间" min-width="165"
          ><template #default="{ row }">{{ row.updateTime || '-' }}</template></el-table-column
        >
        <el-table-column label="操作" width="135" fixed="right">
          <template #default="{ row }">
            <div class="row-actions">
              <el-button v-if="canEdit" link type="primary" size="small" @click="emit('design', row)">设计</el-button>
              <el-dropdown trigger="click" @command="(command) => handleCommand(command, row)">
                <el-button link size="small" :aria-label="`${row.workflowName}的更多操作`"
                  >更多 <el-icon><ArrowDown /></el-icon
                ></el-button>
                <template #dropdown
                  ><el-dropdown-menu>
                    <el-dropdown-item command="versions">版本记录</el-dropdown-item>
                    <el-dropdown-item v-if="canEdit" command="edit">修改信息</el-dropdown-item>
                    <el-dropdown-item v-if="canEdit" command="toggle">{{ row.enabled ? '停用编排' : '启用编排' }}</el-dropdown-item>
                    <el-dropdown-item v-if="canDelete" command="remove" divided class="delete-command">删除编排</el-dropdown-item>
                  </el-dropdown-menu></template
                >
              </el-dropdown>
            </div>
          </template>
        </el-table-column>
        <template #empty><el-empty :description="workflows.length ? '没有符合条件的编排，请调整筛选条件' : '暂无编排'" :image-size="70" /></template>
      </el-table>
      <pagination v-if="visibleWorkflows.length" v-model:page="page" v-model:limit="pageSize" :total="visibleWorkflows.length" :auto-scroll="false" />
    </el-card>
  </section>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import type { AiWorkflowVO } from '@/api/callcenter/ai-workflow/types';
import { filterWorkflows } from './workflowLibrary';
import { checkPermi } from '@/utils/permission';
const props = defineProps<{ workflows: AiWorkflowVO[]; loading: boolean }>();
const emit = defineEmits<{
  create: [];
  refresh: [];
  design: [item: AiWorkflowVO];
  edit: [item: AiWorkflowVO];
  versions: [item: AiWorkflowVO];
  toggle: [item: AiWorkflowVO];
  remove: [item: AiWorkflowVO];
}>();
const filters = reactive({ keyword: '', scene: '', status: '' });
const keyword = ref('');
const page = ref(1);
const pageSize = ref(10);
const search = () => {
  keyword.value = filters.keyword;
  page.value = 1;
};
const reset = () => {
  filters.keyword = filters.scene = filters.status = '';
  search();
};
const canEdit = computed(() => checkPermi(['callcenter:ai-workflow:edit']));
const canDelete = computed(() => checkPermi(['callcenter:ai-workflow:delete']));
const scenes = [
  { value: 'VOICE_INBOUND', label: '呼入语音' },
  { value: 'VOICE_OUTBOUND', label: '外呼语音' },
  { value: 'ONLINE_CHAT', label: '在线客服' },
  { value: 'COMMON', label: '通用' }
];
const sceneName = (value: string) => scenes.find((item) => item.value === value)?.label || value;
const visibleWorkflows = computed(() => filterWorkflows(props.workflows, keyword.value, filters.scene, filters.status));
const pageRows = computed(() => {
  const start = (page.value - 1) * pageSize.value;
  return visibleWorkflows.value.slice(start, start + pageSize.value);
});
watch(pageSize, () => {
  page.value = 1;
});
watch(
  () => visibleWorkflows.value.length,
  (total) => {
    page.value = Math.min(page.value, Math.max(1, Math.ceil(total / pageSize.value)));
  }
);
const handleCommand = (command: string, item: AiWorkflowVO) => {
  if (command === 'versions') emit('versions', item);
  if (command === 'edit' && canEdit.value) emit('edit', item);
  if (command === 'toggle' && canEdit.value) emit('toggle', item);
  if (command === 'remove' && canDelete.value) emit('remove', item);
};
</script>

<style scoped>
.library-filters,
.toolbar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px 20px;
}
.library-filters :deep(.el-form-item) {
  margin: 0;
}
.toolbar {
  margin-bottom: 12px;
}
.toolbar > :last-child {
  margin-left: auto;
}
.row-actions {
  display: flex;
  align-items: center;
  gap: 14px;
  white-space: nowrap;
}
.muted {
  color: var(--el-text-color-secondary);
}
.delete-command {
  color: var(--el-color-danger);
}
@media (max-width: 600px) {
  .library-filters :deep(.el-form-item) {
    width: 100%;
  }
  .library-filters :deep(.el-form-item__label) {
    width: 76px;
  }
  .library-filters :deep(.el-form-item__content) {
    flex: 1;
    min-width: 0;
  }
  .pagination-container {
    overflow-x: auto;
  }
}
</style>

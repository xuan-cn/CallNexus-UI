<template>
  <section class="business-capability" v-loading="loading">
    <div class="capability-header">
      <h4>已绑定的子流程能力（{{ rows.length }}/10）</h4>
      <el-button v-hasPermi="['callcenter:ai-agent:update']" type="primary" plain size="small"
        :disabled="loading || saving || editing || rows.length >= 10" @click="open()">绑定子流程</el-button>
    </div>
    <el-alert type="info" :closable="false"
      title="配置触发条件并绑定已发布子流程。对话办事开启后，助手可按用户诉求调用已启用的绑定。" />
    <el-table :data="rows" row-key="id" size="small" empty-text="还未配置业务能力">
      <el-table-column prop="capabilityName" label="能力名称" min-width="125" show-overflow-tooltip />
      <el-table-column label="子流程版本" min-width="145" show-overflow-tooltip>
        <template #default="{ row }">{{ row.workflowName || '原绑定' }} · v{{ row.workflowVersionNo ?? '?' }}</template>
      </el-table-column>
      <el-table-column label="状态" width="84">
        <template #default="{ row }"><el-tag :type="row.enabled ? 'success' : 'info'" size="small">{{ row.enabled ? '已启用' : '未启用' }}</el-tag></template>
      </el-table-column>
      <el-table-column label="操作" width="120">
        <template #default="{ row }">
          <el-button v-hasPermi="['callcenter:ai-agent:update']" link type="primary" :disabled="saving || editing" @click="open(row)">编辑</el-button>
        </template>
      </el-table-column>
    </el-table>
    <div v-if="editing" class="capability-editor">
    <el-form-item label="能力名称">
      <el-input v-model="form.capabilityName" maxlength="120" />
    </el-form-item>
    <el-form-item label="绑定版本">
      <el-select v-model="form.workflowVersionId" filterable placeholder="请选择已发布的业务子流程">
        <el-option v-for="option in versionOptions" :key="option.id" :value="option.id" :label="option.label" />
      </el-select>
    </el-form-item>
    <el-form-item label="什么情况下调用">
      <el-input v-model="form.triggerGuidance" type="textarea" :rows="3" maxlength="2000" show-word-limit
        placeholder="描述应调用和不应调用的诉求" />
      <div class="el-text el-text--info el-text--small">
        电话中可另起一行写「直接触发：查进度、查询进度」。仅整句唯一命中时直接启动，其他说法仍由模型判断。需先判断条件的业务请勿配置直接触发。
        可另起一行写「业务路径：业务咨询 > 进度查询」，用于通话记录展示，不改变调用条件。
      </div>
    </el-form-item>
    <el-form-item label="参数说明">
      <el-input v-model="form.inputGuidance" type="textarea" :rows="2" maxlength="2000" show-word-limit
        placeholder="可选；例如哪些字段可以任选、原话如何识别。流程变量仍由子流程定义。" />
    </el-form-item>
    <el-form-item label="失败后处理">
      <el-select v-model="form.fallbackAction">
        <el-option label="回主对话" value="RETURN_TO_DIALOGUE" />
        <el-option label="转人工（电话执行，网页仅预览）" value="HANDOFF_REQUIRED" />
      </el-select>
    </el-form-item>
    <el-form-item label="启用已保存能力">
      <el-switch v-model="form.enabled" />
    </el-form-item>
    <div class="capability-actions">
      <el-button v-if="saved" v-hasPermi="['callcenter:ai-agent:update']" :disabled="saving || loading" @click="remove">解除绑定</el-button>
      <el-button :disabled="saving" @click="close()">取消</el-button>
      <el-button v-hasPermi="['callcenter:ai-agent:update']" type="primary" :loading="saving" :disabled="!canSave" @click="save">保存业务能力</el-button>
    </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { ElMessage, ElMessageBox } from 'element-plus';
import { deleteAiBusinessCapability, listAiBusinessCapabilities, saveAiBusinessCapability } from '@/api/callcenter/ai-workflow';
import type { AiBusinessCapabilityForm, AiBusinessCapabilityVO } from '@/api/callcenter/ai-workflow';
import type { AiWorkflowVO, Id } from '@/api/callcenter/ai-workflow/types';

const props = defineProps<{ agentId: Id; workflows: AiWorkflowVO[] }>();
const saved = ref<AiBusinessCapabilityVO>();
const rows = ref<AiBusinessCapabilityVO[]>([]);
const editing = ref(false);
const loading = ref(true);
const saving = ref(false);
const empty = (): Omit<AiBusinessCapabilityForm, 'workflowVersionId'> & { workflowVersionId?: string } => ({
  capabilityName: '', triggerGuidance: '', inputGuidance: '', fallbackAction: 'RETURN_TO_DIALOGUE', enabled: false
});
const form = ref(empty());
const versionOptions = computed(() => {
  const items = props.workflows.filter((flow) => flow.sceneType === 'BUSINESS_SUBFLOW' && flow.publishedVersionId).map((flow) => ({
    id: String(flow.publishedVersionId), label: `${flow.workflowName} · v${flow.publishedVersionNo}`
  }));
  if (saved.value && !items.some((item) => item.id === String(saved.value?.workflowVersionId))) {
    items.unshift({ id: String(saved.value.workflowVersionId), label: `${saved.value.workflowName || '原绑定'} · v${saved.value.workflowVersionNo ?? '?'}（已绑定）` });
  }
  return items;
});
const canSave = computed(() => !loading.value && Boolean(form.value.workflowVersionId && form.value.capabilityName.trim() && form.value.triggerGuidance.trim()));
function open(config?: AiBusinessCapabilityVO) {
  saved.value = config;
  form.value = config ? { ...config, workflowVersionId: String(config.workflowVersionId) } : empty();
  editing.value = true;
}
function close() {
  editing.value = false;
  saved.value = undefined;
}
onMounted(async () => {
  try {
    rows.value = (await listAiBusinessCapabilities(props.agentId)).data || [];
  } finally {
    loading.value = false;
  }
});
async function save() {
  if (!canSave.value || saving.value || !form.value.workflowVersionId) return;
  saving.value = true;
  try {
    const { workflowVersionId, capabilityName, triggerGuidance, inputGuidance, fallbackAction, enabled } = form.value;
    const { data } = await saveAiBusinessCapability(props.agentId, {
      workflowVersionId, capabilityName, triggerGuidance, inputGuidance, fallbackAction, enabled
    }, saved.value?.id);
    const index = rows.value.findIndex((row) => String(row.id) === String(data.id));
    if (index < 0) rows.value.push(data);
    else rows.value[index] = data;
    close();
    ElMessage.success('业务能力已保存');
  } finally {
    saving.value = false;
  }
}
async function remove() {
  const id = saved.value?.id;
  if (id == null || saving.value) return;
  try {
    await ElMessageBox.confirm('解除后不再启动新的已保存能力联调。', '解除业务能力绑定', { type: 'warning' });
  } catch {
    return;
  }
  saving.value = true;
  try {
    await deleteAiBusinessCapability(props.agentId, id);
    rows.value = rows.value.filter((row) => String(row.id) !== String(id));
    close();
    ElMessage.success('业务能力已解除绑定');
  } finally {
    saving.value = false;
  }
}
</script>

<style scoped>
.business-capability { margin-top: 16px; padding: 14px; border: 1px solid var(--el-border-color-lighter); border-radius: 8px; }
.business-capability h4 { margin: 0; }
.capability-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; }
.capability-editor { margin-top: 12px; }
.business-capability :deep(.el-alert) { margin-bottom: 14px; }
.capability-actions { display: flex; justify-content: flex-end; }
</style>

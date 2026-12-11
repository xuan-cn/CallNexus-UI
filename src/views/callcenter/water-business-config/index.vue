<template>
  <div v-loading="loading" class="app-container biz-config-page">
    <div class="biz-shell">
      <div class="biz-shell__header">
        <div class="page-heading">
          <h3>回访分流</h3>
        </div>
        <div class="page-actions">
          <el-button @click="reloadAll">刷新</el-button>
          <el-button type="primary" :loading="saving" @click="saveVisitTab">保存配置</el-button>
        </div>
      </div>

      <div class="status-strip">
        <el-tag size="small" effect="plain" :type="policy.aiEnabled ? 'primary' : 'info'">
          智能体回访 · {{ policy.aiEnabled ? '开' : '关' }}
        </el-tag>
        <el-tag size="small" effect="plain" :type="policy.simpleDefaultCallback ? 'primary' : 'info'">
          简易自动回访 · {{ policy.simpleDefaultCallback ? '开' : '关' }}
        </el-tag>
        <el-tag size="small" effect="plain" type="info">
          AI条件 {{ policy.conditions.length }} 条
        </el-tag>
      </div>

      <div class="visit-layout">
        <!-- 正式工单 -->
        <section class="lane">
          <div class="lane-head">
            <span class="lane-mark">正式</span>
            <div>
              <h4>正式工单分流</h4>
            </div>
          </div>

          <div class="formal-stack">
            <div class="panel panel--switches">
              <div class="switch-grid switch-grid--inline">
                <div class="switch-row" :class="{ on: policy.aiEnabled }">
                  <div>
                    <strong>智能体回访</strong>
                  </div>
                  <el-switch v-model="policy.aiEnabled" />
                </div>

                <div class="switch-row" :class="{ on: policy.requireVisitBeforeClose }">
                  <div>
                    <strong>关单前需回访</strong>
                  </div>
                  <el-switch v-model="policy.requireVisitBeforeClose" />
                </div>
              </div>

              <div class="setup-grid">
                <div v-if="policy.aiEnabled" class="field-block">
                  <label>判定用智能体</label>
                  <el-select
                    v-model="policy.aiAgentId"
                    class="w-full"
                    filterable
                    clearable
                    placeholder="请选择智能体"
                  >
                    <el-option
                      v-for="agent in enabledAiAgents"
                      :key="agent.id"
                      :label="agentOptionLabel(agent)"
                      :value="agent.id"
                    />
                  </el-select>
                </div>

                <div class="field-block">
                  <label>分流触发节点</label>
                  <el-radio-group v-model="policy.triggerStatus" class="stage-radio">
                    <el-radio-button
                      v-for="item in triggerStatusOptions"
                      :key="item"
                      :value="item"
                    >{{ item }}</el-radio-button>
                  </el-radio-group>
                </div>

                <div class="field-block">
                  <label>判定依据字段</label>
                  <el-select
                    v-model="policy.judgeFields"
                    class="w-full"
                    multiple
                    collapse-tags
                    collapse-tags-tooltip
                    placeholder="可多选二级字段"
                  >
                    <el-option
                      v-for="item in judgeFieldOptions"
                      :key="item.value"
                      :label="item.label"
                      :value="item.value"
                    />
                  </el-select>
                </div>

                <div class="field-block field-block--wide">
                  <label>可走智能体的紧急程度</label>
                  <el-select
                    v-model="policy.formalUrgencyCodes"
                    class="w-full"
                    multiple
                    collapse-tags
                    collapse-tags-tooltip
                    :disabled="!policy.aiEnabled"
                    placeholder="勾选后可进智能体，其余走人工"
                  >
                    <el-option
                      v-for="item in formalUrgencyOptions"
                      :key="item.value"
                      :label="item.label"
                      :value="item.value"
                    >
                      <span class="urgency-opt">
                        <i class="urgency-dot" :style="{ background: item.color || '#909399' }" />
                        {{ item.label }}
                      </span>
                    </el-option>
                  </el-select>
                </div>
              </div>
            </div>

            <div class="panel panel--conditions" :class="{ 'is-empty': !policy.conditions.length }">
              <div class="cond-hero">
                <div class="cond-hero__main">
                  <h3>分流条件</h3>
                  <p>对照「{{ judgeFieldsLabel }}」：全符合 → 智能体，否则人工</p>
                </div>
                <div class="cond-hero__meta">
                  <div class="cond-count">
                    <strong>{{ policy.conditions.length }}</strong>
                    <span>条</span>
                  </div>
                </div>
              </div>

              <div class="cond-toolbar">
                <el-input
                  v-model="conditionKeyword"
                  clearable
                  class="cond-search"
                  placeholder="搜索条件内容"
                />
                <div class="cond-actions">
                  <el-dropdown v-if="availableSamples.length" trigger="click" @command="appendSample">
                    <el-button plain>快捷添加</el-button>
                    <template #dropdown>
                      <el-dropdown-menu>
                        <el-dropdown-item v-for="sample in availableSamples" :key="sample" :command="sample">
                          {{ sample }}
                        </el-dropdown-item>
                      </el-dropdown-menu>
                    </template>
                  </el-dropdown>
                  <el-button plain @click="openBatchImport">批量导入</el-button>
                  <el-button
                    v-if="policy.conditions.length"
                    plain
                    type="danger"
                    @click="clearEmptyConditions"
                  >清除空行</el-button>
                  <el-button type="primary" @click="addCondition">添加一条</el-button>
                </div>
              </div>

              <div v-if="!policy.conditions.length" class="empty-rule empty-rule--hero">
                <strong>暂无条件</strong>
                <div class="empty-actions">
                  <el-button type="primary" @click="addCondition">添加</el-button>
                  <el-button @click="openBatchImport">批量导入</el-button>
                </div>
              </div>
              <div v-else-if="!filteredConditionRows.length" class="empty-rule">无匹配</div>
              <div v-else class="rule-list rule-list--tall">
                <div
                  v-for="row in filteredConditionRows"
                  :key="row.item.id || row.index"
                  class="rule-row"
                >
                  <em>{{ row.index + 1 }}</em>
                  <el-input
                    v-model="row.item.text"
                    maxlength="120"
                    show-word-limit
                    placeholder="例如：非常紧急的先人工"
                  />
                  <div class="rule-ops">
                    <el-button
                      link
                      :disabled="row.index === 0"
                      @click="moveCondition(row.index, -1)"
                    >上移</el-button>
                    <el-button
                      link
                      :disabled="row.index >= policy.conditions.length - 1"
                      @click="moveCondition(row.index, 1)"
                    >下移</el-button>
                    <el-button link type="danger" @click="removeCondition(row.index)">删除</el-button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <!-- 正式 + 简易：同一个已选外呼任务 -->
        <section class="lane">
          <div class="lane-head">
            <span class="lane-mark">共用</span>
            <div>
              <h4>来电受理与外呼</h4>
            </div>
          </div>

          <div class="panel panel--shared">
            <div class="shared-hero">
              <div class="field-block intake-template-block">
                <label>来电受理模板</label>
                <el-select
                  v-model="policy.intakeTemplateId"
                  class="intake-template-select"
                  filterable
                  clearable
                  placeholder="弹屏统一使用"
                >
                  <el-option
                    v-for="item in enabledTicketTemplates"
                    :key="String(item.id)"
                    :label="item.templateName"
                    :value="item.id"
                  />
                </el-select>
              </div>
              <div class="shared-simple-ops">
                <label class="shared-switch-line">
                  <span>简易自动回访</span>
                  <el-switch v-model="policy.simpleDefaultCallback" />
                </label>
                <div v-if="policy.simpleDefaultCallback" class="reconcile-days">
                  <span>纠偏办结窗口</span>
                  <el-input-number
                    v-model="policy.simpleReconcileDays"
                    :min="1"
                    :max="30"
                    :step="1"
                    controls-position="right"
                  />
                  <span>天</span>
                </div>
              </div>
            </div>

            <div v-loading="templateLoading" class="shared-list">
              <p v-if="templateBindings.length > 1" class="field-hint template-multi-hint">
                {{ templateBindings.length }} 个模板，请绑同一外呼任务；多余可停用。
              </p>
              <div v-if="!templateBindings.length" class="empty-rule">暂无工单模板</div>
              <div v-for="row in templateBindings" :key="String(row.template.id)" class="shared-card">
                <div class="shared-card__name">
                  <strong>{{ row.template.templateName || '工单模板' }}</strong>
                  <el-tag size="small" effect="light" :type="row.template.enabled ? 'success' : 'info'">
                    {{ row.template.enabled ? '启用' : '停用' }}
                  </el-tag>
                  <el-tag
                    v-if="isIntakeTemplate(row.template)"
                    size="small"
                    effect="plain"
                    type="warning"
                  >来电受理</el-tag>
                </div>
                <div class="shared-card__row">
                  <div class="shared-card__task" :class="{ 'is-on': !!row.taskLabel, 'is-off': !row.taskLabel }">
                    <span class="task-label">已选任务</span>
                    <strong>{{ row.taskLabel || '未选择' }}</strong>
                    <el-tag v-if="row.modeLabel" size="small" effect="plain" type="info">{{ row.modeLabel }}</el-tag>
                  </div>
                  <div class="shared-card__actions">
                    <el-button
                      v-if="canEditCallbackPolicy"
                      type="primary"
                      plain
                      @click="openCallbackPolicy(row.template)"
                    >{{ row.taskLabel ? '更换任务' : '选择任务' }}</el-button>
                    <span v-else class="no-perm">无权限</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>

    <TicketCallbackPolicyDialog ref="callbackPolicyDialog" @saved="loadTemplates" />

    <el-dialog v-model="batchImportVisible" title="批量导入分流条件" width="520px" destroy-on-close>
      <p class="batch-hint">每行一条，重复自动跳过。</p>
      <el-input
        v-model="batchImportText"
        type="textarea"
        :rows="12"
        maxlength="8000"
        show-word-limit
        placeholder="例如：&#10;非常紧急的先人工&#10;12345的单子先人工&#10;媒体来电先人工"
      />
      <template #footer>
        <el-button @click="batchImportVisible = false">取消</el-button>
        <el-button type="primary" @click="submitBatchImport">导入</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts" name="WaterBusinessConfig">
import { getWaterVisitPolicy, saveWaterVisitPolicy, type WaterVisitPolicy } from '@/api/callcenter/water-visit-policy';
import { getTicketCallbackPolicy, listFormTemplates } from '@/api/callcenter/form-template';
import type { FormTemplate, TicketCallbackPolicy } from '@/api/callcenter/form-template/types';
import { listAiAgents } from '@/api/callcenter/ai-knowledge';
import type { AiAgentVO } from '@/api/callcenter/ai-knowledge/types';
import TicketCallbackPolicyDialog from '@/views/callcenter/form-template/TicketCallbackPolicyDialog.vue';
import { checkPermi } from '@/utils/permission';
import { ElMessage } from 'element-plus';

type TemplateBinding = {
  template: FormTemplate;
  taskLabel?: string;
  modeLabel?: string;
};

const loading = ref(false);
const saving = ref(false);
const templateLoading = ref(false);
const ticketTemplates = ref<FormTemplate[]>([]);
const templateBindings = ref<TemplateBinding[]>([]);
const aiAgents = ref<AiAgentVO[]>([]);
const callbackPolicyDialog = ref<InstanceType<typeof TicketCallbackPolicyDialog>>();
const conditionKeyword = ref('');
const batchImportVisible = ref(false);
const batchImportText = ref('');
/** 模板回访策略：自动外呼修改 或 业务配置 任一即可 */
const canEditCallbackPolicy = checkPermi(['callcenter:auto-outbound-task:update', 'callcenter:water:biz-config']);

const taskStatusLabel = (status?: string) =>
  ({ RUNNING: '运行中', DRAFT: '草稿', COMPLETED: '已完成' })[String(status || '').toUpperCase()] || status || '';

const bindingFromPolicy = (template: FormTemplate, data?: TicketCallbackPolicy): TemplateBinding => {
  const mode = String(data?.mode || '').toUpperCase();
  if (!data || mode === 'OFF' || !data.taskId) {
    return {
      template,
      taskLabel: undefined,
      modeLabel: mode === 'OFF' ? '已关闭' : '未选择'
    };
  }
  const task = (data.tasks || []).find((item) => String(item.id) === String(data.taskId));
  const status = taskStatusLabel(task?.status);
  return {
    template,
    taskLabel: task ? `${task.name}${status ? `（${status}）` : ''}` : `任务 #${data.taskId}`,
    modeLabel: '正式+简易共用'
  };
};

const fallbackSamples = ['非常紧急的先人工', '12345的单子先人工', '媒体来电先人工', '联系电话必须是手机号'];
const sampleConditions = ref<string[]>([...fallbackSamples]);
const fallbackTriggerOptions = ['处理中', '上报', '办结'];
const triggerStatusOptions = ref<string[]>([...fallbackTriggerOptions]);
const fallbackJudgeOptions = [
  { value: 'handleResult', label: '处理结果' },
  { value: 'handleMeasure', label: '处置措施' },
  { value: 'eventCause', label: '事件原因' },
  { value: 'userOpinion', label: '用户意见' },
  { value: 'remark', label: '备注' }
];
const judgeFieldOptions = ref([...fallbackJudgeOptions]);
const fallbackFormalUrgencyOptions = [
  { value: 'URGENT', label: '紧急', color: '#E6A23C' },
  { value: 'CRITICAL', label: '非常紧急', color: '#F56C6C' }
];
const formalUrgencyOptions = ref([...fallbackFormalUrgencyOptions]);

const normalizeTriggerStatus = (value?: string, legacyStage?: string) => {
  const raw = (value || '').trim();
  if (raw === '办结' || raw === '已办结' || legacyStage === 'RESOLVED') return '办结';
  if (raw === '处理中') return '处理中';
  if (raw === '上报' || legacyStage === 'REPORT' || !raw) return '上报';
  return fallbackTriggerOptions.includes(raw) ? raw : '上报';
};

const normalizeJudgeFields = (fields?: string[], legacy?: string) => {
  const allowed = new Set(judgeFieldOptions.value.map((item) => item.value));
  const next: string[] = [];
  for (const item of fields || []) {
    const value = (item || '').trim();
    if (value && allowed.has(value) && !next.includes(value)) next.push(value);
  }
  if (!next.length) {
    const legacyValue = (legacy || '').trim();
    if (legacyValue && allowed.has(legacyValue)) next.push(legacyValue);
  }
  return next.length ? next : ['handleResult'];
};

const normalizeFormalUrgencyCodes = (codes?: string[]) => {
  const allowed = new Set(formalUrgencyOptions.value.map((item) => item.value));
  const next: string[] = [];
  for (const item of codes || []) {
    const value = String(item || '')
      .trim()
      .toUpperCase();
    if (value && allowed.has(value) && !next.includes(value)) next.push(value);
  }
  return next.length ? next : ['URGENT'];
};

const defaultPolicy = (): WaterVisitPolicy => ({
  aiEnabled: true,
  aiAgentId: undefined,
  conditions: sampleConditions.value.map((text, index) => ({ id: `c${index + 1}`, text })),
  triggerStatus: '上报',
  triggerStage: 'REPORT',
  triggerStatusOptions: [...fallbackTriggerOptions],
  judgeField: 'handleResult',
  judgeFields: ['handleResult'],
  judgeFieldOptions: [...fallbackJudgeOptions],
  formalUrgencyCodes: ['URGENT'],
  formalUrgencyOptions: [...fallbackFormalUrgencyOptions],
  simpleDefaultCallback: false,
  requireVisitBeforeClose: false,
  sampleConditions: [...sampleConditions.value],
  intakeTemplateId: undefined,
  simpleReconcileDays: 2
});

const policy = reactive<WaterVisitPolicy>(defaultPolicy());
const enabledTicketTemplates = computed(() => ticketTemplates.value.filter((item) => item.enabled !== false));
const isIntakeTemplate = (template?: FormTemplate) =>
  template?.id != null && policy.intakeTemplateId != null && String(template.id) === String(policy.intakeTemplateId);
const availableSamples = computed(() =>
  sampleConditions.value.filter((sample) => !policy.conditions.some((item) => item.text === sample))
);
const filteredConditionRows = computed(() => {
  const keyword = conditionKeyword.value.trim().toLowerCase();
  return policy.conditions
    .map((item, index) => ({ item, index }))
    .filter(({ item }) => !keyword || String(item.text || '').toLowerCase().includes(keyword));
});
const enabledAiAgents = computed(() => aiAgents.value.filter((agent) => agent.enabled !== false));
const agentOptionLabel = (agent: AiAgentVO) => agent.agentName || agent.agentCode || String(agent.id);
const judgeFieldsLabel = computed(() => {
  const labels = (policy.judgeFields || [])
    .map((value) => judgeFieldOptions.value.find((item) => item.value === value)?.label || value)
    .filter(Boolean);
  return labels.length ? labels.join('、') : '处理结果';
});

const applyPolicy = (data?: WaterVisitPolicy) => {
  const next = data || defaultPolicy();
  if (next.sampleConditions?.length) {
    sampleConditions.value = [...next.sampleConditions];
  }
  if (next.triggerStatusOptions?.length) {
    triggerStatusOptions.value = [...next.triggerStatusOptions];
  }
  if (next.judgeFieldOptions?.length) {
    judgeFieldOptions.value = next.judgeFieldOptions.map((item) => ({
      value: item.value,
      label: item.label
    }));
  }
  if (next.formalUrgencyOptions?.length) {
    formalUrgencyOptions.value = next.formalUrgencyOptions.map((item) => ({
      value: String(item.value || '')
        .trim()
        .toUpperCase(),
      label: item.label || item.value,
      color: item.color
    }));
  }
  policy.aiEnabled = next.aiEnabled !== false;
  const agentId = next.aiAgentId;
  policy.aiAgentId =
    agentId != null && enabledAiAgents.value.some((agent) => String(agent.id) === String(agentId))
      ? agentId
      : undefined;
  policy.conditions = (next.conditions || []).map((item, index) => ({
    id: item.id || `c${index + 1}`,
    text: item.text || ''
  }));
  policy.triggerStatus = normalizeTriggerStatus(next.triggerStatus, next.triggerStage);
  policy.triggerStage = policy.triggerStatus === '办结' ? 'RESOLVED' : 'REPORT';
  policy.triggerStatusOptions = [...triggerStatusOptions.value];
  policy.judgeFields = normalizeJudgeFields(next.judgeFields, next.judgeField);
  policy.judgeField = policy.judgeFields[0] || 'handleResult';
  policy.judgeFieldOptions = [...judgeFieldOptions.value];
  policy.simpleDefaultCallback = next.simpleDefaultCallback === true;
  policy.requireVisitBeforeClose = next.requireVisitBeforeClose === true;
  policy.formalUrgencyCodes = normalizeFormalUrgencyCodes(next.formalUrgencyCodes);
  policy.formalUrgencyOptions = [...formalUrgencyOptions.value];
  policy.sampleConditions = [...sampleConditions.value];
  policy.intakeTemplateId = next.intakeTemplateId ?? undefined;
  const days = Number(next.simpleReconcileDays);
  policy.simpleReconcileDays = Number.isFinite(days) && days >= 1 ? Math.min(Math.floor(days), 30) : 2;
};

const loadAiAgents = async () => {
  try {
    const { data } = await listAiAgents({ silent: true });
    aiAgents.value = data || [];
  } catch {
    aiAgents.value = [];
  }
};

const reload = async () => {
  loading.value = true;
  try {
    await loadAiAgents();
    const { data } = await getWaterVisitPolicy();
    applyPolicy(data);
  } catch (error: any) {
    ElMessage.error(error?.message || '加载回访策略失败');
  } finally {
    loading.value = false;
  }
};

const loadTemplates = async () => {
  templateLoading.value = true;
  try {
    const { data } = await listFormTemplates('TICKET');
    const list = data || [];
    ticketTemplates.value = list;
    const bindings = await Promise.all(
      list.map(async (template) => {
        if (template.id == null) return { template } as TemplateBinding;
        try {
          const { data: policyData } = await getTicketCallbackPolicy(template.id);
          return bindingFromPolicy(template, policyData);
        } catch {
          return { template, modeLabel: '策略加载失败' } as TemplateBinding;
        }
      })
    );
    templateBindings.value = bindings;
  } finally {
    templateLoading.value = false;
  }
};

const reloadAll = async () => {
  await Promise.all([reload(), loadTemplates()]);
};

const newConditionId = () => `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

const addCondition = () => {
  policy.conditions.push({ id: newConditionId(), text: '' });
  conditionKeyword.value = '';
};

const appendSample = (text: string) => {
  if (policy.conditions.some((item) => item.text === text)) return;
  policy.conditions.push({ id: newConditionId(), text });
};

const removeCondition = (index: number) => {
  policy.conditions.splice(index, 1);
};

const moveCondition = (index: number, delta: number) => {
  const target = index + delta;
  if (target < 0 || target >= policy.conditions.length) return;
  const list = policy.conditions;
  const [row] = list.splice(index, 1);
  list.splice(target, 0, row);
};

const clearEmptyConditions = () => {
  const before = policy.conditions.length;
  policy.conditions = policy.conditions.filter((item) => String(item.text || '').trim());
  const removed = before - policy.conditions.length;
  if (removed) ElMessage.success(`已清除 ${removed} 条空行`);
  else ElMessage.info('没有空行');
};

const openBatchImport = () => {
  batchImportText.value = '';
  batchImportVisible.value = true;
};

const submitBatchImport = () => {
  const lines = String(batchImportText.value || '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (!lines.length) {
    ElMessage.warning('请先粘贴条件，每行一条');
    return;
  }
  const existing = new Set(policy.conditions.map((item) => String(item.text || '').trim()).filter(Boolean));
  let added = 0;
  let skipped = 0;
  for (const line of lines) {
    const text = line.slice(0, 120);
    if (existing.has(text)) {
      skipped += 1;
      continue;
    }
    existing.add(text);
    policy.conditions.push({ id: newConditionId(), text });
    added += 1;
  }
  batchImportVisible.value = false;
  conditionKeyword.value = '';
  if (added) ElMessage.success(`已导入 ${added} 条${skipped ? `，跳过重复 ${skipped} 条` : ''}`);
  else ElMessage.info(skipped ? `全部 ${skipped} 条已存在，未新增` : '未导入');
};

const saveVisitTab = async () => {
  if (policy.aiEnabled && policy.aiAgentId == null) {
    ElMessage.warning('开启智能体回访时请选择判定用智能体');
    return;
  }
  const formalCodes = normalizeFormalUrgencyCodes(policy.formalUrgencyCodes);
  if (policy.aiEnabled && !formalCodes.length) {
    ElMessage.warning('开启智能体回访时请至少选择一个正式单紧急程度');
    return;
  }
  saving.value = true;
  try {
    const payload: WaterVisitPolicy = {
      aiEnabled: policy.aiEnabled,
      aiAgentId: policy.aiAgentId,
      conditions: policy.conditions
        .map((item) => ({ id: item.id, text: (item.text || '').trim() }))
        .filter((item) => item.text),
      triggerStatus: policy.triggerStatus || '上报',
      triggerStage: (policy.triggerStatus || '上报') === '办结' ? 'RESOLVED' : 'REPORT',
      judgeFields: normalizeJudgeFields(policy.judgeFields, policy.judgeField),
      judgeField: (policy.judgeFields && policy.judgeFields[0]) || 'handleResult',
      formalUrgencyCodes: formalCodes,
      simpleDefaultCallback: policy.simpleDefaultCallback,
      requireVisitBeforeClose: policy.requireVisitBeforeClose,
      intakeTemplateId: policy.intakeTemplateId,
      simpleReconcileDays: policy.simpleReconcileDays
    };
    const { data } = await saveWaterVisitPolicy(payload);
    applyPolicy(data);
    ElMessage.success('回访分流已保存');
  } catch (error: any) {
    ElMessage.error(error?.message || '保存失败');
  } finally {
    saving.value = false;
  }
};

const openCallbackPolicy = (row: FormTemplate) => {
  callbackPolicyDialog.value?.open(row.id, row.templateName || '工单模板');
};

onMounted(() => {
  reloadAll();
});
</script>

<style scoped lang="scss">
.biz-config-page {
  --ink: #303133;
  --muted: #909399;
  --line: #ebeef5;
  --brand: var(--el-color-primary);
  --brand-soft: var(--el-color-primary-light-9);
  --brand-deep: var(--el-color-primary-dark-2);
  background: transparent;
}

.biz-shell {
  border: 1px solid var(--line);
  border-radius: 6px;
  background: #fff;
  padding: 16px 18px 18px;
}

.biz-shell__header {
  position: sticky;
  top: 0;
  z-index: 20;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin: -16px -18px 12px;
  padding: 14px 18px 12px;
  border-bottom: 1px solid var(--line);
  background: #fff;
  box-shadow: 0 1px 0 rgba(15, 23, 42, 0.04);
}

.page-heading {
  min-width: 0;

  h3 {
    margin: 0 0 4px;
    color: var(--ink);
    font-size: 16px;
    font-weight: 700;
    line-height: 1.3;
  }

  p {
    margin: 0;
    color: var(--muted);
    font-size: 13px;
    line-height: 1.55;
  }
}

.page-actions {
  display: flex;
  flex-shrink: 0;
  gap: 8px;
  align-items: center;
}

.status-strip {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 16px;
}

.visit-layout {
  display: flex;
  flex-direction: column;
  gap: 22px;
}

.lane-head {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  margin-bottom: 12px;

  h4 {
    margin: 0 0 2px;
    color: var(--ink);
    font-size: 14px;
    font-weight: 700;
    line-height: 1.35;
  }

  p {
    margin: 0;
    color: var(--muted);
    font-size: 12px;
    line-height: 1.5;
  }
}

.lane-mark {
  flex-shrink: 0;
  min-width: 36px;
  padding: 3px 8px;
  border-radius: 3px;
  background: var(--brand);
  color: #fff;
  font-size: 12px;
  font-weight: 700;
  line-height: 1.4;
  text-align: center;

  &--soft {
    background: #606266;
  }
}

.formal-stack {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.panel {
  padding: 16px;
  border: 1px solid var(--line);
  border-radius: 6px;
  background: #fff;
}

.panel--shared {
  padding: 0;
  overflow: hidden;
  border-color: var(--el-color-primary-light-5);
}

.shared-hero {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px 24px;
  padding: 14px 18px;
  border-bottom: 1px solid var(--el-color-primary-light-7);
  background: linear-gradient(180deg, var(--el-color-primary-light-9) 0%, #fff 100%);
}

.shared-simple-ops {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px 20px;
}

.shared-switch-line {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  gap: 10px;
  margin: 0;
  padding: 0;
  color: var(--ink);
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
}

.reconcile-days {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  color: var(--ink);
  font-size: 13px;
  font-weight: 600;

  .el-input-number {
    width: 110px;
  }
}

.shared-flow {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.shared-chip {
  padding: 4px 10px;
  border-radius: 4px;
  background: #fff;
  border: 1px solid var(--line);
  color: #606266;
  font-size: 12px;
  font-weight: 600;

  &--task {
    border-color: var(--el-color-primary-light-5);
    background: var(--brand-soft);
    color: var(--brand-deep);
  }
}

.shared-join {
  color: var(--muted);
  font-size: 13px;
  font-weight: 700;
}

.shared-list {
  padding: 12px 18px 16px;
  min-height: 72px;
}

.shared-card {
  padding: 14px 16px;
  border: 1px solid var(--line);
  border-radius: 6px;
  background: #fff;

  & + & {
    margin-top: 10px;
  }
}

.shared-card__name {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;

  strong {
    color: var(--ink);
    font-size: 14px;
  }
}

.shared-card__row {
  display: flex;
  align-items: center;
  gap: 12px;
}

.shared-card__task {
  display: flex;
  flex: 1;
  min-width: 0;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  min-height: 40px;
  padding: 8px 12px;
  border-radius: 4px;
  border: 1px dashed var(--line);
  background: #fafafa;

  .task-label {
    color: var(--muted);
    font-size: 12px;
  }

  strong {
    color: var(--ink);
    font-size: 14px;
    font-weight: 700;
  }

  &.is-on {
    border-style: solid;
    border-color: var(--el-color-primary-light-5);
    background: var(--brand-soft);

    strong {
      color: var(--brand-deep);
    }
  }

  &.is-off strong {
    color: var(--muted);
    font-weight: 600;
  }
}

.shared-card__actions {
  display: flex;
  flex-shrink: 0;
  align-items: center;
}

.panel--conditions {
  padding: 0;
  overflow: hidden;
  border-color: var(--el-color-primary-light-5);
  box-shadow: 0 1px 0 rgba(64, 158, 255, 0.08);

  &.is-empty {
    border-style: dashed;
  }
}


.cond-hero {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding: 16px 18px 14px;
  border-bottom: 1px solid var(--el-color-primary-light-7);
  background:
    linear-gradient(180deg, var(--el-color-primary-light-9) 0%, #fff 100%);
}

.cond-kicker {
  margin-bottom: 4px;
  color: var(--brand);
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.04em;
}

.cond-hero__main {
  min-width: 0;

  h3 {
    margin: 0 0 6px;
    color: var(--ink);
    font-size: 18px;
    font-weight: 700;
    line-height: 1.3;
  }

  p {
    margin: 0;
    max-width: 46em;
    color: #606266;
    font-size: 13px;
    line-height: 1.6;

    b {
      color: var(--ink);
      font-weight: 700;
    }
  }
}

.cond-hero__meta {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 8px;
  flex-shrink: 0;
}

.cond-count {
  display: flex;
  align-items: baseline;
  gap: 6px;
  padding: 6px 12px;
  border-radius: 4px;
  background: #fff;
  border: 1px solid var(--el-color-primary-light-5);

  strong {
    color: var(--brand-deep);
    font-size: 22px;
    font-weight: 700;
    line-height: 1;
  }

  span {
    color: var(--muted);
    font-size: 12px;
  }
}

.cond-flow {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 6px;
}

.flow-pill {
  padding: 3px 8px;
  border-radius: 3px;
  font-size: 12px;
  font-weight: 600;
  line-height: 1.4;

  &--ai {
    color: var(--brand-deep);
    background: var(--brand-soft);
  }

  &--manual {
    color: #606266;
    background: #f0f2f5;
  }
}

.setup-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
  margin-top: 12px;
}

.panel-head {
  margin-bottom: 14px;

  &.row {
    display: flex;
    justify-content: space-between;
    gap: 12px;
    align-items: flex-start;
  }

  h3 {
    margin: 0 0 4px;
    color: var(--ink);
    font-size: 14px;
    font-weight: 700;
  }

  p {
    margin: 0;
    max-width: 52em;
    color: var(--muted);
    font-size: 13px;
    line-height: 1.55;
  }
}

.switch-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 10px;
  margin-bottom: 0;

  &--inline {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.switch-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  min-height: 64px;
  margin-bottom: 0;
  padding: 12px 14px;
  border: 1px solid var(--line);
  border-radius: 4px;
  background: #fafafa;

  &.on {
    border-color: var(--el-color-primary-light-5);
    background: var(--el-color-primary-light-9);
  }

  strong {
    display: block;
    color: var(--ink);
    font-size: 13px;
    font-weight: 700;
  }

  p {
    margin: 4px 0 0;
    color: var(--muted);
    font-size: 12px;
    line-height: 1.45;
  }
}

.field-block {
  margin-bottom: 12px;

  &:last-child {
    margin-bottom: 0;
  }

  &--wide {
    grid-column: 1 / -1;
  }

  label {
    display: block;
    margin-bottom: 8px;
    color: #606266;
    font-size: 13px;
    font-weight: 700;
  }
}

.field-hint {
  margin: 6px 0 0;
  color: var(--muted, #909399);
  font-size: 12px;
  line-height: 1.45;
}

.intake-template-block {
  width: 280px;
  max-width: 100%;
  margin: 0;
}

.intake-template-select {
  width: 100%;
}

.template-multi-hint {
  margin: 0 0 10px;
}

.urgency-opt {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.urgency-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
}

.cond-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  justify-content: flex-end;
}

.cond-toolbar {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 18px;
  border-bottom: 1px solid var(--line);
  background: #fff;
}

.cond-search {
  flex: 1;
  min-width: 160px;
}

.rule-list {
  max-height: 220px;
  overflow-y: auto;
  margin: 0;
  border: none;
  border-radius: 0;
  background: #f7f9fc;

  &--tall {
    max-height: min(560px, 62vh);
  }
}

.rule-row {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 0;
  padding: 10px 18px;
  border-bottom: 1px solid var(--line);
  background: #fff;

  &:hover {
    background: var(--el-color-primary-light-9);
  }

  &:last-child {
    border-bottom: none;
  }

  em {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 28px;
    height: 28px;
    border-radius: 4px;
    background: var(--brand-soft);
    color: var(--brand-deep);
    font-style: normal;
    font-weight: 700;
    font-size: 12px;
    flex-shrink: 0;
  }
}

.rule-ops {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 2px;
}

.empty-rule {
  margin: 16px 18px 18px;
  padding: 18px 14px;
  border: 1px dashed var(--el-border-color);
  border-radius: 4px;
  color: var(--muted);
  font-size: 13px;
  text-align: center;
  background: var(--el-fill-color-lighter);

  &--hero {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    padding: 28px 16px;
    border-color: var(--el-color-primary-light-5);
    background: var(--brand-soft);

    strong {
      color: var(--ink);
      font-size: 14px;
    }

    span {
      max-width: 28em;
      line-height: 1.55;
    }
  }
}

.empty-actions {
  display: flex;
  gap: 8px;
  margin-top: 8px;
}

.batch-hint {
  margin: 0 0 10px;
  color: var(--muted);
  font-size: 13px;
  line-height: 1.55;
}

.app-hint {
  margin-top: 6px;
  color: var(--muted);
  font-size: 12px;
  line-height: 1.45;
}

.w-full {
  width: 100%;
}

.no-perm {
  color: var(--muted);
  font-size: 12px;
}

@media (max-width: 1100px) {
  .setup-grid,
  .switch-grid--inline {
    grid-template-columns: 1fr;
  }

  .shared-card__row {
    flex-direction: column;
    align-items: stretch;
  }

  .shared-card__actions {
    justify-content: flex-end;
  }

  .cond-hero {
    flex-direction: column;
  }

  .cond-hero__meta {
    align-items: flex-start;
  }

  .cond-flow {
    justify-content: flex-start;
  }

  .cond-toolbar {
    flex-direction: column;
    align-items: stretch;
  }

  .cond-actions {
    justify-content: flex-start;
  }
}

@media (max-width: 720px) {
  .biz-shell__header {
    flex-direction: column;
  }

  .page-actions {
    width: 100%;
    justify-content: flex-start;
  }

  .rule-row {
    flex-wrap: wrap;
  }

  .rule-ops {
    width: 100%;
    justify-content: flex-end;
  }
}
</style>

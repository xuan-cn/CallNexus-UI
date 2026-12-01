<template>
  <div v-loading="loading" class="biz-config-page">
    <header class="page-banner">
      <div class="page-banner__copy">
        <span class="eyebrow">供水热线</span>
        <h2>业务配置</h2>
        <p>回访分流、咨询/简易自动回访、模板外呼；有权限时可直接维护对接配置。</p>
      </div>
      <div class="page-banner__actions">
        <el-button @click="reloadAll">刷新</el-button>
        <el-button
          v-if="activeTab !== 'integration'"
          type="primary"
          class="save-btn"
          :loading="saving"
          @click="saveVisitTab"
        >保存配置</el-button>
      </div>
    </header>

    <div class="status-strip">
      <span class="status-chip" :data-on="policy.aiEnabled">
        智能体回访 · {{ policy.aiEnabled ? '开' : '关' }}
      </span>
      <span class="status-chip" :data-on="policy.simpleDefaultCallback">
        简易自动回访 · {{ policy.simpleDefaultCallback ? '开' : '关' }}
      </span>
      <span class="status-chip">
        分流时机 · {{ policy.triggerStage === 'RESOLVED' ? '办结后' : '上报后' }}
      </span>
      <span class="status-chip muted">
        条件 {{ policy.conditions.length }} 条
      </span>
    </div>

    <el-tabs v-model="activeTab" class="biz-tabs">
      <el-tab-pane label="回访分流" name="visit">
        <div class="tab-grid">
          <section class="panel">
            <div class="panel-head">
              <h3>总开关</h3>
              <p>控制正式工单是否按条件进入智能体回访。</p>
            </div>

            <div class="switch-row" :class="{ on: policy.aiEnabled }">
              <div>
                <strong>智能体回访</strong>
                <p>{{ policy.aiEnabled ? '符合条件走智能体，否则人工' : '待回访工单都先人工' }}</p>
              </div>
              <el-switch v-model="policy.aiEnabled" />
            </div>

            <div class="field-block">
              <label>分流时机</label>
              <el-radio-group v-model="policy.triggerStage" class="stage-radio">
                <el-radio-button value="REPORT">上报后（推荐）</el-radio-button>
                <el-radio-button value="RESOLVED">办结后</el-radio-button>
              </el-radio-group>
            </div>

            <div class="switch-row" :class="{ on: policy.requireVisitBeforeClose }">
              <div>
                <strong>关单前需回访</strong>
                <p>正式单办结/关闭前须完成回访分流；人工须先登记结果，智能体办结后外呼</p>
              </div>
              <el-switch v-model="policy.requireVisitBeforeClose" />
            </div>
          </section>

          <section class="panel">
            <div class="panel-head row">
              <div>
                <h3>动态条件</h3>
                <p>全部符合 → 智能体；任一条不符合 → 人工。</p>
              </div>
              <el-button type="primary" plain class="add-btn" @click="addCondition">添加一条</el-button>
            </div>

            <div v-if="!policy.conditions.length" class="empty-rule">暂无条件，点击「添加一条」填写。</div>
            <div v-for="(item, index) in policy.conditions" :key="item.id || index" class="rule-row">
              <em>{{ index + 1 }}</em>
              <el-input
                v-model="item.text"
                maxlength="80"
                show-word-limit
                placeholder="例如：非常紧急的先人工"
              />
              <el-button link type="danger" @click="policy.conditions.splice(index, 1)">删除</el-button>
            </div>

            <div v-if="sampleConditions.length" class="chip-row">
              <button
                v-for="sample in sampleConditions"
                :key="sample"
                type="button"
                class="sample-chip"
                @click="appendSample(sample)"
              >{{ sample }}</button>
            </div>
          </section>
        </div>
      </el-tab-pane>

      <el-tab-pane label="咨询/简易" name="simple">
        <section class="panel panel--narrow">
          <div class="panel-head">
            <h3>统一开关</h3>
            <p>全租户生效，坐席弹屏不再单独选择。</p>
          </div>
          <div class="switch-row" :class="{ on: policy.simpleDefaultCallback }">
            <div>
              <strong>简易办结自动回访</strong>
              <p>
                {{
                  policy.simpleDefaultCallback
                    ? '开启：咨询/简易办结自动进入智能体回访'
                    : '关闭：咨询/简易办结一律不回访'
                }}
              </p>
            </div>
            <el-switch v-model="policy.simpleDefaultCallback" />
          </div>
          <ul class="bullet-list">
            <li>只影响简易办结，不影响正式交办工单</li>
            <li>开启时需已配置可用的智能体外呼任务</li>
            <li>改完后点右上角「保存配置」立即生效</li>
          </ul>
        </section>
      </el-tab-pane>

      <el-tab-pane label="模板自动外呼" name="template">
        <section class="panel">
          <div class="panel-head">
            <h3>工单模板回访策略</h3>
            <p>控制「工单回访」能否入队、是否办结后自动外呼（与上方分流条件互补）。</p>
          </div>
          <el-table v-loading="templateLoading" :data="ticketTemplates" empty-text="暂无工单模板" class="tpl-table">
            <el-table-column prop="templateName" label="模板名称" min-width="200" />
            <el-table-column prop="enabled" label="状态" width="100">
              <template #default="{ row }">
                <el-tag size="small" effect="light" :type="row.enabled ? 'success' : 'info'">
                  {{ row.enabled ? '启用' : '停用' }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="140" fixed="right">
              <template #default="{ row }">
                <el-button
                  v-if="canEditCallbackPolicy"
                  link
                  type="primary"
                  @click="openCallbackPolicy(row)"
                >配置回访策略</el-button>
                <span v-else class="no-perm">无权限</span>
              </template>
            </el-table-column>
          </el-table>
        </section>
      </el-tab-pane>

      <el-tab-pane v-if="canViewIntegration" label="供水对接" name="integration" lazy>
        <div class="integration-embed">
          <WaterIntegrationPage />
        </div>
      </el-tab-pane>
    </el-tabs>

    <TicketCallbackPolicyDialog ref="callbackPolicyDialog" />
  </div>
</template>

<script setup lang="ts" name="WaterBusinessConfig">
import { getWaterVisitPolicy, saveWaterVisitPolicy, type WaterVisitPolicy } from '@/api/callcenter/water-visit-policy';
import { listFormTemplates } from '@/api/callcenter/form-template';
import type { FormTemplate } from '@/api/callcenter/form-template/types';
import TicketCallbackPolicyDialog from '@/views/callcenter/form-template/TicketCallbackPolicyDialog.vue';
import { checkPermi } from '@/utils/permission';
import { ElMessage } from 'element-plus';

const WaterIntegrationPage = defineAsyncComponent(() => import('../water-integration/index.vue'));

const loading = ref(false);
const saving = ref(false);
const templateLoading = ref(false);
const activeTab = ref('visit');
const ticketTemplates = ref<FormTemplate[]>([]);
const callbackPolicyDialog = ref<InstanceType<typeof TicketCallbackPolicyDialog>>();
/** 无对接权限则不展示「供水对接」Tab */
const canViewIntegration = checkPermi(['callcenter:water:view', 'callcenter:water:config:query']);
/** 模板回访策略：自动外呼修改 或 业务配置 任一即可 */
const canEditCallbackPolicy = checkPermi(['callcenter:auto-outbound-task:update', 'callcenter:water:biz-config']);

const fallbackSamples = ['非常紧急的先人工', '12345的单子先人工', '媒体来电先人工', '联系电话必须是手机号'];
const sampleConditions = ref<string[]>([...fallbackSamples]);

const defaultPolicy = (): WaterVisitPolicy => ({
  aiEnabled: true,
  conditions: sampleConditions.value.map((text, index) => ({ id: `c${index + 1}`, text })),
  triggerStage: 'REPORT',
  simpleDefaultCallback: false,
  requireVisitBeforeClose: false,
  sampleConditions: [...sampleConditions.value]
});

const policy = reactive<WaterVisitPolicy>(defaultPolicy());

const applyPolicy = (data?: WaterVisitPolicy) => {
  const next = data || defaultPolicy();
  if (next.sampleConditions?.length) {
    sampleConditions.value = [...next.sampleConditions];
  }
  policy.aiEnabled = next.aiEnabled !== false;
  policy.conditions = (next.conditions || []).map((item, index) => ({
    id: item.id || `c${index + 1}`,
    text: item.text || ''
  }));
  policy.triggerStage = next.triggerStage === 'RESOLVED' ? 'RESOLVED' : 'REPORT';
  policy.simpleDefaultCallback = next.simpleDefaultCallback === true;
  policy.requireVisitBeforeClose = next.requireVisitBeforeClose === true;
  policy.sampleConditions = [...sampleConditions.value];
};

const reload = async () => {
  loading.value = true;
  try {
    const { data } = await getWaterVisitPolicy();
    applyPolicy(data);
  } catch (error: any) {
    ElMessage.error(error?.message || '加载回访策略失败');
  } finally {
    loading.value = false;
  }
};

const reloadAll = async () => {
  await reload();
  if (activeTab.value === 'template') {
    await loadTemplates();
  }
  if (!canViewIntegration && activeTab.value === 'integration') {
    activeTab.value = 'visit';
  }
};

const loadTemplates = async () => {
  templateLoading.value = true;
  try {
    const { data } = await listFormTemplates('TICKET');
    ticketTemplates.value = data || [];
  } finally {
    templateLoading.value = false;
  }
};

const newConditionId = () => `c${Date.now().toString(36)}`;

const addCondition = () => {
  policy.conditions.push({ id: newConditionId(), text: '' });
};

const appendSample = (text: string) => {
  if (policy.conditions.some((item) => item.text === text)) return;
  policy.conditions.push({ id: newConditionId(), text });
};

const saveVisitTab = async () => {
  saving.value = true;
  try {
    const payload: WaterVisitPolicy = {
      aiEnabled: policy.aiEnabled,
      conditions: policy.conditions
        .map((item) => ({ id: item.id, text: (item.text || '').trim() }))
        .filter((item) => item.text),
      triggerStage: policy.triggerStage,
      simpleDefaultCallback: policy.simpleDefaultCallback,
      requireVisitBeforeClose: policy.requireVisitBeforeClose
    };
    const { data } = await saveWaterVisitPolicy(payload);
    applyPolicy(data);
    ElMessage.success('业务配置已保存');
  } catch (error: any) {
    ElMessage.error(error?.message || '保存失败');
  } finally {
    saving.value = false;
  }
};

const openCallbackPolicy = (row: FormTemplate) => {
  callbackPolicyDialog.value?.open(row.id, row.templateName || '工单模板');
};

watch(activeTab, (tab) => {
  if (tab === 'template' && !ticketTemplates.value.length) {
    loadTemplates();
  }
  if (tab === 'integration' && !canViewIntegration) {
    activeTab.value = 'visit';
  }
});

const route = useRoute();
const applyTabFromRoute = () => {
  const tab = String(route.query.tab || '');
  if (tab === 'integration' && canViewIntegration) {
    activeTab.value = 'integration';
  } else if (tab === 'template' || tab === 'visit') {
    activeTab.value = tab;
  }
};
watch(
  () => route.query.tab,
  () => applyTabFromRoute()
);

onMounted(() => {
  applyTabFromRoute();
  reloadAll();
});
</script>

<style scoped lang="scss">
.biz-config-page {
  --ink: #0f3a4d;
  --muted: #4f6b7a;
  --line: #c9e0ea;
  --brand: #0e8fad;
  --brand-soft: #e6f6fa;
  --brand-deep: #087a96;
  --panel: #ffffff;
  box-sizing: border-box;
  min-height: calc(100vh - 84px);
  padding: 12px 14px 18px;
  background:
    radial-gradient(900px 260px at 0% -20%, rgba(14, 143, 173, 0.16), transparent 55%),
    radial-gradient(700px 220px at 100% 0%, rgba(26, 154, 92, 0.08), transparent 50%),
    linear-gradient(180deg, #e8f4f8 0%, #eef3f6 100%);
}

.page-banner {
  position: relative;
  display: flex;
  justify-content: space-between;
  gap: 12px;
  align-items: flex-start;
  margin-bottom: 10px;
  padding: 12px 14px 12px 16px;
  overflow: hidden;
  border: 1px solid color-mix(in srgb, var(--brand) 22%, #fff);
  border-radius: 10px;
  background: linear-gradient(115deg, rgba(14, 143, 173, 0.12) 0%, rgba(255, 255, 255, 0.95) 42%, #fff 100%);
  box-shadow: 0 1px 6px rgba(14, 90, 110, 0.05);

  &::before {
    content: '';
    position: absolute;
    inset: 0 auto 0 0;
    width: 4px;
    background: linear-gradient(180deg, var(--brand), color-mix(in srgb, var(--brand) 40%, #1a9a5c));
  }
}

.eyebrow {
  display: inline-block;
  margin-bottom: 4px;
  padding: 1px 8px;
  border-radius: 4px;
  background: color-mix(in srgb, var(--brand) 16%, #fff);
  color: var(--brand-deep);
  font-size: 12px;
  font-weight: 700;
}

.page-banner__copy h2 {
  margin: 0 0 4px;
  color: var(--ink);
  font-size: 18px;
  font-weight: 700;
  line-height: 1.3;
}

.page-banner__copy p {
  margin: 0;
  color: var(--muted);
  font-size: 12px;
  line-height: 1.45;
}

.page-banner__actions {
  display: flex;
  gap: 8px;
  flex-shrink: 0;
}

.save-btn {
  background: linear-gradient(180deg, #12a0c0 0%, #0e8fad 100%) !important;
  border-color: #0e8fad !important;
}

.status-strip {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 12px;
}

.status-chip {
  display: inline-flex;
  align-items: center;
  padding: 4px 10px;
  border: 1px solid var(--line);
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.88);
  color: var(--ink);
  font-size: 12px;
  font-weight: 600;

  &[data-on='true'] {
    border-color: color-mix(in srgb, var(--brand) 35%, #fff);
    background: var(--brand-soft);
    color: var(--brand-deep);
  }

  &[data-on='false'] {
    color: #7a93a0;
  }

  &.muted {
    color: var(--muted);
    font-weight: 500;
  }
}

.biz-tabs {
  :deep(.el-tabs__header) {
    margin-bottom: 12px;
  }

  :deep(.el-tabs__item) {
    color: var(--muted);
    font-weight: 600;
  }

  :deep(.el-tabs__item.is-active) {
    color: var(--brand-deep);
  }

  :deep(.el-tabs__active-bar) {
    background: var(--brand);
  }

  :deep(.el-tabs__nav-wrap::after) {
    background: var(--line);
  }
}

.tab-grid {
  display: grid;
  grid-template-columns: minmax(280px, 0.9fr) minmax(320px, 1.1fr);
  gap: 12px;
}

.panel {
  padding: 14px;
  border: 1px solid color-mix(in srgb, var(--brand) 18%, #d7e8ef);
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.94);
  box-shadow: 0 1px 4px rgba(14, 90, 110, 0.04);

  &--narrow {
    max-width: 560px;
  }
}

.panel-head {
  margin-bottom: 12px;

  &.row {
    display: flex;
    justify-content: space-between;
    gap: 10px;
    align-items: flex-start;
  }

  h3 {
    margin: 0 0 2px;
    color: var(--ink);
    font-size: 14px;
    font-weight: 700;
  }

  p {
    margin: 0;
    color: var(--muted);
    font-size: 12px;
    line-height: 1.45;
  }
}

.add-btn {
  --el-button-bg-color: var(--brand-soft);
  --el-button-text-color: var(--brand-deep);
  --el-button-border-color: color-mix(in srgb, var(--brand) 28%, #fff);
  --el-button-hover-bg-color: #d7f0f6;
  --el-button-hover-text-color: var(--brand-deep);
  --el-button-hover-border-color: var(--brand);
}

.switch-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  margin-bottom: 10px;
  padding: 10px 12px;
  border: 1px solid var(--line);
  border-radius: 8px;
  background: #f7fbfd;

  &.on {
    border-color: color-mix(in srgb, var(--brand) 36%, #fff);
    background: linear-gradient(180deg, #eaf7fb 0%, #f7fcfd 100%);
  }

  strong {
    display: block;
    color: var(--ink);
    font-size: 13px;
  }

  p {
    margin: 2px 0 0;
    color: var(--muted);
    font-size: 12px;
    line-height: 1.4;
  }

  :deep(.el-switch.is-checked .el-switch__core) {
    background: var(--brand);
    border-color: var(--brand);
  }
}

.field-block {
  margin-bottom: 10px;

  label {
    display: block;
    margin-bottom: 6px;
    color: #3d5a68;
    font-size: 12px;
    font-weight: 700;
  }
}

.stage-radio {
  :deep(.el-radio-button__inner) {
    border-radius: 0;
  }

  :deep(.el-radio-button:first-child .el-radio-button__inner) {
    border-radius: 6px 0 0 6px;
  }

  :deep(.el-radio-button:last-child .el-radio-button__inner) {
    border-radius: 0 6px 6px 0;
  }

  :deep(.el-radio-button__original-radio:checked + .el-radio-button__inner) {
    background: var(--brand);
    border-color: var(--brand);
    box-shadow: -1px 0 0 0 var(--brand);
  }
}

.rule-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;

  em {
    width: 18px;
    color: var(--brand-deep);
    font-style: normal;
    font-weight: 700;
    font-size: 12px;
    text-align: center;
  }
}

.empty-rule {
  margin-bottom: 10px;
  padding: 16px 12px;
  border: 1px dashed #b7d5e0;
  border-radius: 8px;
  color: #6b8290;
  font-size: 13px;
  text-align: center;
  background: #f5fbfd;
}

.chip-row {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 6px;
}

.sample-chip {
  padding: 3px 9px;
  border: 1px solid color-mix(in srgb, var(--brand) 28%, #fff);
  border-radius: 6px;
  background: var(--brand-soft);
  color: var(--brand-deep);
  font-size: 12px;
  cursor: pointer;

  &:hover {
    border-color: var(--brand);
    background: #d7f0f6;
  }
}

.bullet-list {
  margin: 10px 0 0;
  padding-left: 1.1em;
  color: var(--muted);
  font-size: 12px;
  line-height: 1.7;
}

.tpl-table {
  --el-table-border-color: var(--line);
  border-radius: 8px;
  overflow: hidden;
}

.no-perm {
  color: var(--muted);
  font-size: 12px;
}

.integration-embed {
  border: 1px solid color-mix(in srgb, var(--brand) 18%, #d7e8ef);
  border-radius: 10px;
  overflow: hidden;
  background: #fff;

  :deep(.water-integration-page) {
    padding: 0;
  }

  :deep(.el-card) {
    border: none;
    border-radius: 0;
    box-shadow: none;
  }

  :deep(.el-card__header) {
    padding: 12px 14px;
    border-bottom: 1px solid var(--line);
    background: linear-gradient(180deg, #f3fafc 0%, #fff 100%);
  }

  :deep(.page-title) {
    font-size: 14px;
    color: var(--ink);
  }
}

@media (max-width: 1100px) {
  .tab-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 720px) {
  .page-banner {
    flex-direction: column;
  }
}
</style>

<template>
  <el-drawer v-model="visible" :title="mode === 'settings' ? '工单转派配置' : '修改转派部门'" size="min(720px, 100vw)" append-to-body>
    <div v-loading="loading">
      <el-tabs v-if="mode === 'settings'">
        <el-tab-pane label="转派部门">
          <p class="app-hint">从系统部门选择参与工单推荐的部门。部门名称和状态在系统管理中维护，这里只维护推荐规则。</p>
          <el-table :data="departments" max-height="260">
            <el-table-column prop="name" label="部门" />
            <el-table-column prop="region" label="片区" />
            <el-table-column label="状态" min-width="148">
              <template #default="{ row }">
                {{ !row.systemDeptId ? '待关联' : !row.systemDeptActive ? '系统部门停用或已删除' : row.enabled ? '参与推荐' : '不参与推荐' }}
              </template>
            </el-table-column>
            <el-table-column label="操作" width="68">
              <template #default="{ row }">
                <el-button link type="primary" @click="editDepartment(row)">{{ row.systemDeptId ? '编辑' : '关联' }}</el-button>
              </template>
            </el-table-column>
          </el-table>
          <el-button class="mt-3" @click="editDepartment()">添加转派规则</el-button>
          <el-form v-if="departmentForm" label-position="top" class="mt-3">
            <el-form-item label="系统部门">
              <span v-if="departmentBindingLocked">{{ departmentForm.name }}</span>
              <el-select v-else v-model="departmentForm.systemDeptId" filterable placeholder="请选择系统部门" no-data-text="没有可关联的启用部门">
                <el-option v-for="item in availableSystemDepartments" :key="item.id" :label="item.label" :value="item.id" />
              </el-select>
            </el-form-item>
            <el-form-item label="参与推荐"><el-switch v-model="departmentForm.enabled" /></el-form-item>
            <el-form-item label="第三方部门编码">
              <el-input v-model="departmentForm.externalDepartmentCode" maxlength="64" clearable placeholder="按第三方提供的编码填写；仅推荐可留空" />
            </el-form-item>
            <el-form-item label="匹配的子主题（每行一条，填写工单保存的值）">
              <el-input v-model="departmentForm.topics" type="textarea" :rows="3" />
            </el-form-item>
            <el-form-item label="片区（留空不限）"><el-input v-model="departmentForm.region" /></el-form-item>
            <el-form-item label="判定说明（本期供人工查看，不参与模型推理）">
              <el-input v-model="departmentForm.guidance" type="textarea" :rows="3" placeholder="例如：关键词：主管道、路边冒水" />
              <p class="routing-help">以「关键词：」开头，多个词用逗号分隔。命中时给有审核样本的部门适度加权；其他说明仅供人工参考。</p>
            </el-form-item>
            <el-button type="primary" :loading="saving" :disabled="!departmentForm.systemDeptId" @click="saveDepartment">保存规则</el-button>
          </el-form>
        </el-tab-pane>
        <el-tab-pane label="推荐范围">
          <el-alert
            type="info"
            :closable="false"
            title="业务字段以表单设计器为准；这里只配置「哪些 fieldCode 投影到工单系统列」供列表筛选、转派、供水使用。详情会自动展示模板全部字段，无需改代码。"
          />
          <p class="app-hint mt-2">加字段三步：① 表单设计器新增并保存 → ②（可选）在此勾选投影到系统列 → ③ 详情/草稿自动出现。</p>
          <el-form label-position="top" class="mt-3">
            <el-form-item label="工单模板">
              <el-select :model-value="policyForm.templateId" filterable @change="selectPolicy">
                <el-option v-for="template in templates" :key="template.id" :label="template.templateName" :value="String(template.id)" />
              </el-select>
            </el-form-item>
            <template v-if="policyForm.templateId">
              <el-form-item label="启用规则推荐"><el-switch v-model="policyForm.enabled" /></el-form-item>
              <el-form-item label="自动派单">
                <el-switch v-model="policyForm.autoDispatchEnabled" :disabled="!policyForm.enabled" />
                <p class="routing-help">默认只给建议。仅在真实接口已联测、服务端已启用自动派单时，为明确允许的正式工单类别开启。</p>
                <p class="routing-help">只处理开启后新建的正式工单；样本相似度至少 90%，与其他候选至少相差 5 个百分点。手动重算不会派单。</p>
              </el-form-item>
              <el-form-item label="工单类别字段 → 业务类别">
                <el-select
                  v-model="policyForm.categoryField"
                  filterable
                  clearable
                  placeholder="选择用于区分是否推荐的字段"
                  @change="policyForm.categoryValues = []"
                >
                  <el-option
                    v-for="field in premiseFields.filter((item) => item.fieldType === 'SELECT' && item.enabled !== false)"
                    :key="field.fieldCode"
                    :label="`${field.fieldName} (${field.fieldCode})`"
                    :value="field.fieldCode"
                  />
                </el-select>
              </el-form-item>
              <el-form-item v-if="policyForm.categoryField" label="需要建议部门的类别">
                <el-select v-model="policyForm.categoryValues" multiple filterable collapse-tags placeholder="未勾选的类别只登记">
                  <el-option v-for="option in routingCategories" :key="option.value" :label="option.label" :value="option.value" />
                </el-select>
              </el-form-item>
              <p class="app-hint">按人工审核后的类别执行；对话办事工单只有勾选的类别才生成推荐。</p>
              <el-form-item label="子主题字段 → 业务主题">
                <el-select v-model="policyForm.topicField" filterable>
                  <el-option
                    v-for="field in premiseFields"
                    :key="field.fieldCode"
                    :label="`${field.fieldName} (${field.fieldCode})`"
                    :value="field.fieldCode"
                  />
                </el-select>
              </el-form-item>
              <el-form-item label="片区字段 → 所属区域（可选）">
                <el-select v-model="policyForm.regionField" filterable clearable>
                  <el-option
                    v-for="field in premiseFields"
                    :key="field.fieldCode"
                    :label="`${field.fieldName} (${field.fieldCode})`"
                    :value="field.fieldCode"
                  />
                </el-select>
              </el-form-item>
              <el-form-item label="问题描述字段 → 问题描述（可选）">
                <el-select v-model="policyForm.reasonField" filterable clearable>
                  <el-option
                    v-for="field in premiseFields"
                    :key="field.fieldCode"
                    :label="`${field.fieldName} (${field.fieldCode})`"
                    :value="field.fieldCode"
                  />
                </el-select>
              </el-form-item>
              <el-form-item label="户号字段 → 户号（可选）">
                <el-select v-model="policyForm.accountField" filterable clearable>
                  <el-option
                    v-for="field in premiseFields"
                    :key="field.fieldCode"
                    :label="`${field.fieldName} (${field.fieldCode})`"
                    :value="field.fieldCode"
                  />
                </el-select>
              </el-form-item>
              <el-form-item label="联系电话字段 → 来电号码（可选）">
                <el-select v-model="policyForm.phoneField" filterable clearable>
                  <el-option
                    v-for="field in premiseFields"
                    :key="field.fieldCode"
                    :label="`${field.fieldName} (${field.fieldCode})`"
                    :value="field.fieldCode"
                  />
                </el-select>
              </el-form-item>
              <el-button type="primary" :loading="saving" @click="savePolicy">保存策略</el-button>
            </template>
          </el-form>
        </el-tab-pane>
        <el-tab-pane label="样本试算" lazy>
          <TicketRoutingTrial :templates="templates" :policies="policies" :departments="systemDepartments" />
        </el-tab-pane>
      </el-tabs>
      <template v-else-if="result">
        <section class="routing-overview" aria-label="智能体推荐">
          <div class="routing-overview__top">
            <div>
              <span class="routing-kicker">智能体推荐</span>
              <h2>{{ recommendedCandidate?.name || (result.state && routingStateLabels[result.state]) || '尚无可用建议' }}</h2>
            </div>
            <el-tag v-if="recommendedCandidate?.sampleSimilarity != null" effect="light" size="small" round>
              相似度 {{ Math.round(recommendedCandidate.sampleSimilarity * 100) }}%
            </el-tag>
          </div>
          <p class="routing-overview__reason">{{ result.reason || '暂无分析记录' }}</p>
          <p v-if="result.searchInputs" class="routing-help">
            本次重算：类别 {{ result.searchInputs.category || '未填写' }} ·
            子主题 {{ result.searchInputs.topic || '未填写' }} ·
            片区 {{ result.searchInputs.region || '未填写' }}
            <template v-if="result.searchInputs.regionValue && result.searchInputs.regionValue !== result.searchInputs.region">
              （原值 {{ result.searchInputs.regionValue }}）
            </template>
          </p>
          <p v-if="result.autoDispatchState" class="routing-help">{{ autoDispatchLabels[result.autoDispatchState] }}</p>
          <div v-if="result.confirmedName || recommendedCandidate?.sampleSourceKey" class="routing-overview__meta">
            <span v-if="result.confirmedName"><strong>人工修改后</strong> {{ result.confirmedName }}</span>
            <span v-if="recommendedCandidate?.sampleSourceKey"><strong>参考样本</strong> {{ recommendedCandidate.sampleSourceKey }}</span>
          </div>
        </section>
        <section v-if="result.candidates.length" class="routing-evidence" aria-labelledby="routing-evidence-title">
          <div class="routing-evidence__heading">
            <h3 id="routing-evidence-title">候选部门与样本</h3>
            <span>{{ result.candidates.length }} 个候选</span>
          </div>
          <p class="routing-help">最多展示 5 个。样本相似度用于排序，不代表派单正确率。</p>
          <details v-for="(candidate, index) in result.candidates" :key="candidate.code" class="routing-candidate" :open="index === 0">
            <summary class="routing-candidate__summary">
              <span class="routing-candidate__rank">{{ index + 1 }}</span>
              <span class="routing-candidate__name">{{ candidate.name }}</span>
              <el-tag v-if="candidate.sampleSimilarity != null" effect="plain" size="small">
                相似度 {{ Math.round(candidate.sampleSimilarity * 100) }}%
              </el-tag>
              <el-tag v-else type="info" effect="plain" size="small">规则分 {{ candidate.score }}</el-tag>
              <span class="routing-candidate__chevron" aria-hidden="true"></span>
            </summary>
            <div class="routing-candidate__body">
              <p class="routing-candidate__reason">{{ candidate.reason }}</p>
              <div v-if="candidate.sampleSourceKey" class="routing-sample">
                <div class="routing-sample__meta">
                  <strong>脱敏参考样本</strong>
                  <span>{{ candidate.sampleSourceKey }}</span>
                </div>
                <p v-if="result.samplePreviews?.[candidate.code]?.currentVersionOnly" class="routing-help">显示当前审核版本，非推荐时的版本。</p>
                <p v-if="result.samplePreviews?.[candidate.code]" class="routing-sample__text">{{ result.samplePreviews[candidate.code].content }}</p>
                <p v-else class="routing-help">样本正文不可用，可能已修订、撤回或不再匹配该部门。</p>
              </div>
            </div>
          </details>
        </section>
        <p v-if="!result.canConfirm" class="routing-help routing-readonly">当前工单不可修改转派部门。</p>
      </template>
      <el-empty v-else-if="!loading" description="该工单未配置转派建议或暂无推荐记录" />
    </div>
    <template v-if="mode === 'ticket' && result?.canConfirm" #footer>
      <el-form class="routing-actions" label-position="top" @submit.prevent>
        <div class="routing-actions__field">
          <el-form-item label="转派部门">
            <el-select v-model="selectedDepartment" filterable placeholder="选择启用的部门" class="routing-actions__select">
              <el-option v-for="item in result.departments" :key="item.code" :label="item.name" :value="item.code" />
            </el-select>
          </el-form-item>
          <p class="routing-help">
            保存后同步转办部门。选内部部门→内部签收/派工；选「管网管理部」→改为二级推送（无内部签收派工），请到正式工单推送二级。
          </p>
          <el-button
            v-if="result.canTestSample && canTestRoutingSample"
            link
            type="warning"
            :disabled="!selectedDepartment || saving || refreshing"
            :loading="testingSample"
            @click="submitSampleTest"
          >测试样本回流</el-button>
        </div>
        <div class="routing-actions__buttons">
          <el-button @click="visible = false">关闭</el-button>
          <el-button
            v-if="result.canRefresh"
            v-hasPermi="['callcenter:ticket:create']"
            :disabled="saving"
            :loading="refreshing"
            @click="refreshRecommendation"
          >重新推荐</el-button>
          <el-button
            v-hasPermi="['callcenter:ticket:create']"
            type="primary"
            :disabled="!selectedDepartment || refreshing"
            :loading="saving"
            @click="confirmDepartment"
          >
            保存修改
          </el-button>
        </div>
      </el-form>
    </template>
  </el-drawer>
</template>

<script setup lang="ts">
import { ElMessage, ElMessageBox } from 'element-plus';
import { checkPermi } from '@/utils/permission';
import type { FormTemplate } from '@/api/callcenter/form-template/types';
import TicketRoutingTrial from './TicketRoutingTrial.vue';
import {
  confirmRoutingDepartment,
  getRoutingResult,
  refreshRoutingResult,
  listRoutingDepartments,
  listRoutingPolicies,
  listRoutingSystemDepartments,
  saveRoutingDepartment,
  saveRoutingPolicy,
  testRoutingSample,
  type RoutingDepartment,
  type RoutingPolicy,
  type RoutingResult,
  type SystemRoutingDepartment
} from '@/api/callcenter/ticket/routing';

const props = defineProps<{ templates: FormTemplate[] }>();
const emit = defineEmits<{ 'department-changed': [] }>();
const visible = ref(false);
const mode = ref<'settings' | 'ticket'>('settings');
const loading = ref(false);
const saving = ref(false);
const refreshing = ref(false);
const departments = ref<RoutingDepartment[]>([]);
const systemDepartments = ref<SystemRoutingDepartment[]>([]);
const policies = ref<RoutingPolicy[]>([]);
const departmentForm = ref<RoutingDepartment>();
const departmentBindingLocked = ref(false);
const emptyPolicy = (templateId = ''): RoutingPolicy => ({
  templateId,
  enabled: false,
  topicField: '',
  regionField: '',
  categoryField: '',
  categoryValues: [],
  autoDispatchEnabled: false,
  reasonField: '',
  accountField: '',
  phoneField: ''
});
const policyForm = ref<RoutingPolicy>(emptyPolicy());
const result = ref<RoutingResult>();
const ticketId = ref<string | number>();
const selectedDepartment = ref('');
const autoDispatchLabels = {
  SENDING: '自动派单正在发送或等待确认，请先核对第三方状态，不要重复推送。',
  SENT: '已自动派单，第三方已接收。',
  VERIFY_REQUIRED: '自动派单回执不明确，请先核对第三方状态，系统不会自动重试。',
  REJECTED: '第三方明确拒绝自动派单，请人工核对后处理。'
};
const testingSample = ref(false);
const canTestRoutingSample = computed(() => checkPermi(['callcenter:ticket:create']) && checkPermi(['callcenter:ticket-sample:manage']));
const routingStateLabels = {
  RECOMMENDED: '已生成推荐',
  PENDING: '等待推荐计算',
  MANUAL_REQUIRED: '需要手动推荐',
  NOT_ELIGIBLE: '不参与推荐',
  NO_MATCH: '无可用部门样本',
  SEARCH_FAILED: '样本检索失败',
  INDEX_NOT_READY: '样本索引未就绪',
  NO_CONTENT: '缺少工单内容'
};
const recommendedCandidate = computed(() => {
  const current = result.value;
  return current?.recommendedCode ? current.candidates.find((item) => item.code === current.recommendedCode) : undefined;
});
const premiseFields = computed(() => props.templates.find((item) => String(item.id) === policyForm.value.templateId)?.fields || []);
const routingCategories = computed(() => premiseFields.value.find((field) => field.fieldCode === policyForm.value.categoryField)?.options || []);
const availableSystemDepartments = computed(() => {
  const byId = new Map(systemDepartments.value.map((item) => [item.id, item]));
  const bound = new Set(departments.value.map((item) => item.systemDeptId));
  return systemDepartments.value
    .filter((item) => !bound.has(item.id))
    .map((item) => {
      const names = [item.name];
      const visited = new Set([item.id]);
      let parent = byId.get(item.parentId);
      while (parent && !visited.has(parent.id)) {
        visited.add(parent.id);
        names.unshift(parent.name);
        parent = byId.get(parent.parentId);
      }
      return { id: item.id, label: names.join(' / ') };
    });
});

const loadSettings = async () => {
  const [departmentResponse, policyResponse, systemResponse] = await Promise.all([
    listRoutingDepartments(),
    listRoutingPolicies(),
    listRoutingSystemDepartments()
  ]);
  departments.value = departmentResponse.data || [];
  policies.value = policyResponse.data || [];
  systemDepartments.value = systemResponse.data || [];
};
const openSettings = async () => {
  mode.value = 'settings';
  departmentForm.value = undefined;
  visible.value = true;
  loading.value = true;
  try {
    await loadSettings();
  } finally {
    loading.value = false;
  }
};
const editDepartment = (department?: RoutingDepartment) => {
  departmentBindingLocked.value = !!department?.systemDeptId;
  departmentForm.value = department ? { ...department } : { code: '', name: '', enabled: true, topics: '', region: '', guidance: '' };
};
const saveDepartment = async () => {
  if (!departmentForm.value?.systemDeptId || saving.value) return;
  saving.value = true;
  try {
    await saveRoutingDepartment(departmentForm.value);
    departmentForm.value = undefined;
    await loadSettings();
    ElMessage.success('转派规则已保存');
  } finally {
    saving.value = false;
  }
};
const selectPolicy = (id: string) => {
  const found = policies.value.find((item) => item.templateId === id);
  policyForm.value = { ...emptyPolicy(id), ...(found || {}) };
};
const savePolicy = async () => {
  if (saving.value) return;
  saving.value = true;
  try {
    await saveRoutingPolicy(policyForm.value);
    await loadSettings();
    ElMessage.success('推荐策略已保存');
  } finally {
    saving.value = false;
  }
};
const openTicket = async (id: string | number) => {
  ticketId.value = id;
  result.value = undefined;
  selectedDepartment.value = '';
  mode.value = 'ticket';
  visible.value = true;
  loading.value = true;
  try {
    const response = await getRoutingResult(id);
    if (ticketId.value !== id || mode.value !== 'ticket') return;
    result.value = response.data || undefined;
    selectedDepartment.value = preferredDepartment();
  } finally {
    loading.value = false;
  }
};
const preferredDepartment = () => {
  const preferred = result.value?.confirmedCode || result.value?.recommendedCode;
  return result.value?.departments.find((item) => item.code === preferred)?.code || '';
};
const refreshRecommendation = async () => {
  if (ticketId.value === undefined || !result.value?.canRefresh || refreshing.value || saving.value) return;
  const id = ticketId.value;
  const previousDefault = preferredDepartment();
  refreshing.value = true;
  try {
    const response = await refreshRoutingResult(id);
    emit('department-changed');
    if (ticketId.value !== id || mode.value !== 'ticket' || !visible.value) return;
    result.value = response.data;
    if (selectedDepartment.value === previousDefault || !result.value.departments.some((item) => item.code === selectedDepartment.value)) {
      selectedDepartment.value = preferredDepartment();
    }
    if (!result.value.recommendedCode) {
      const reason = result.value.reason || '没有找到符合条件的部门样本';
      ElMessage.warning(`本次未推荐部门：${reason}`);
    } else {
      ElMessage.success('推荐结果已更新，未提交派单');
    }
  } finally {
    refreshing.value = false;
  }
};
const submitSampleTest = async () => {
  const id = ticketId.value;
  const code = selectedDepartment.value;
  const name = result.value?.departments.find((item) => item.code === code)?.name;
  if (id === undefined || !name || testingSample.value || saving.value || refreshing.value) return;
  testingSample.value = true;
  try {
    const confirmed = await ElMessageBox.confirm(
      `以「${name}」生成待审测试样本，不会派单或改动工单。重复测试不会覆盖上一次的样本。`,
      '测试样本回流',
      { type: 'warning', confirmButtonText: '生成测试样本', cancelButtonText: '取消' }
    ).then(() => true, () => false);
    if (!confirmed || !visible.value || ticketId.value !== id || selectedDepartment.value !== code) return;
    const { data } = await testRoutingSample(id, code);
    ElMessage.success(`请在工单样本库查询 ${data}`);
  } finally {
    testingSample.value = false;
  }
};
const confirmDepartment = async () => {
  if (ticketId.value === undefined || !selectedDepartment.value || saving.value || refreshing.value) return;
  const id = ticketId.value;
  saving.value = true;
  try {
    await confirmRoutingDepartment(id, selectedDepartment.value);
    visible.value = false;
    emit('department-changed');
    ElMessage.success('部门已修改，未提交派单');
  } finally {
    saving.value = false;
  }
};

defineExpose({ openSettings, openTicket });
</script>

<style scoped>
.routing-overview {
  padding: 11px 14px;
  border: 1px solid var(--el-color-primary-light-7);
  border-radius: 9px;
  background: var(--el-color-primary-light-9);
}

.routing-overview__top,
.routing-evidence__heading,
.routing-sample__meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.routing-kicker,
.routing-help,
.routing-evidence__heading > span,
.routing-sample__meta > span {
  color: var(--el-text-color-secondary);
  font-size: 12px;
}

.routing-overview h2 {
  margin: 3px 0 0;
  font-size: 16px;
  line-height: 1.35;
}

.routing-overview__reason {
  margin: 5px 0 0;
  color: var(--el-text-color-regular);
  font-size: 13px;
  line-height: 1.5;
}

.routing-candidate__reason {
  margin: 10px 0 0;
  color: var(--el-text-color-secondary);
  font-size: 13px;
  font-weight: 400;
  line-height: 1.6;
}

.routing-overview__meta {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 20px;
  margin-top: 7px;
  color: var(--el-text-color-regular);
  font-size: 12px;
  overflow-wrap: anywhere;
}

.routing-overview__meta strong {
  margin-right: 4px;
  color: var(--el-text-color-primary);
}

.routing-evidence {
  margin-top: 22px;
}

.routing-evidence__heading h3 {
  margin: 0;
  font-size: 16px;
}

.routing-help {
  margin: 5px 0 0;
  line-height: 1.55;
}

.routing-candidate {
  margin-top: 10px;
  border: 1px solid var(--el-border-color-light);
  border-radius: 10px;
  background: var(--el-bg-color);
}

.routing-candidate__summary {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto auto;
  align-items: center;
  gap: 10px;
  padding: 11px 14px;
  border-radius: 9px;
  cursor: pointer;
  list-style: none;
}

.routing-candidate__summary::-webkit-details-marker {
  display: none;
}

.routing-candidate__summary:hover {
  background: var(--el-fill-color-light);
}

.routing-candidate__summary:focus-visible {
  outline: 2px solid var(--el-color-primary);
  outline-offset: -2px;
}

.routing-candidate__rank {
  display: grid;
  width: 26px;
  height: 26px;
  place-items: center;
  border-radius: 8px;
  background: var(--el-fill-color);
  font-size: 12px;
  font-weight: 600;
}

.routing-candidate:first-of-type .routing-candidate__rank {
  background: var(--el-color-primary-light-9);
  color: var(--el-color-primary);
}

.routing-candidate__name {
  font-weight: 600;
  overflow-wrap: anywhere;
}

.routing-candidate__chevron {
  width: 7px;
  height: 7px;
  margin: 0 3px 3px;
  border-right: 1.5px solid var(--el-text-color-secondary);
  border-bottom: 1.5px solid var(--el-text-color-secondary);
  transform: rotate(-45deg);
}

.routing-candidate[open] .routing-candidate__chevron {
  transform: rotate(45deg);
}

.routing-candidate__body {
  padding: 0 14px 14px;
  border-top: 1px solid var(--el-border-color-lighter);
}

.routing-sample {
  margin-top: 10px;
  padding: 12px;
  border-radius: 8px;
  background: var(--el-fill-color-light);
}

.routing-sample__meta {
  flex-wrap: wrap;
  justify-content: flex-start;
  gap: 4px 12px;
  overflow-wrap: anywhere;
  font-size: 12px;
}

.routing-sample__meta strong {
  color: var(--el-text-color-regular);
  font-weight: 500;
}

.routing-sample__text {
  margin: 6px 0 0;
  color: var(--el-text-color-regular);
  font-size: 14px;
  font-weight: 400;
  line-height: 1.8;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.routing-readonly {
  margin-top: 16px;
}

.routing-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: flex-end;
  gap: 10px 16px;
  padding-top: 10px;
  border-top: 1px solid var(--el-border-color-light);
  text-align: left;
}

.routing-actions__field {
  flex: 1 1 260px;
  min-width: 0;
}

.routing-actions__field :deep(.el-form-item) {
  margin-bottom: 0;
}

.routing-actions__select {
  width: 100%;
}

.routing-actions__buttons {
  display: flex;
}
</style>

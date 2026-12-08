<template>
  <el-alert type="info" :closable="false" title="试算只对比规则推荐和样本辅助结果，不创建工单、不保存推荐、不派单。" />
  <el-form label-position="top" class="mt-3" :disabled="busy">
    <el-form-item label="工单模板">
      <el-select v-model="templateId" filterable :disabled="busy" placeholder="选择已启用的模板">
        <el-option v-for="item in availableTemplates" :key="item.id" :label="item.templateName" :value="String(item.id)" />
      </el-select>
    </el-form-item>
    <template v-if="templateId">
      <section v-loading="indexBusy" class="mb-4">
        <template v-if="indexStatus">
          <p class="app-hint mb-1">
            {{ indexStatus.enabled ? '样本索引已开启' : '样本索引已关闭' }}，已同步 {{ indexStatus.indexed }} /
            {{ indexStatus.eligible }} 条审核样本。
            <el-button link type="primary" :disabled="busy" @click="refreshIndex">刷新进度</el-button>
          </p>
          <el-alert v-if="indexStatus.lastError" class="mb-2" type="warning" :closable="false" :title="indexStatus.lastError" />
          <template v-if="!indexStatus.enabled || indexStatus.requiresApproval">
            <p class="app-hint">开启后，已审核样本的描述会发送给当前租户的默认 Embedding 模型。请先检查脱敏和模型的数据使用范围。</p>
            <el-checkbox v-model="indexReviewed">已确认样本脱敏，且允许使用该向量模型</el-checkbox>
            <el-button v-if="indexStatus.requiresApproval" size="small" :disabled="busy || !indexReviewed" @click="changeIndex(true)">
              重新确认模型
            </el-button>
          </template>
          <el-button size="small" :disabled="busy || (!indexStatus.enabled && !indexReviewed)" @click="changeIndex(!indexStatus.enabled)">{{
            indexStatus.enabled ? '关闭索引' : '开启索引'
          }}</el-button>
        </template>
        <el-button v-else link type="primary" :disabled="busy" @click="refreshIndex">读取索引状态</el-button>
      </section>
      <section v-if="indexStatus?.enabled" v-loading="indexBusy" class="app-container border rounded">
        <p class="mb-2 font-medium">草稿自动分类：{{ indexStatus.classification ? '已开启' : '已关闭' }}</p>
        <p class="app-hint">后台用脱敏摘要检索样本，再由助手聊天模型判断。请确认模型可处理这类数据，建议使用内网模型。结果仅供人工审核。</p>
        <el-form-item label="自动填写的类别字段">
          <el-select v-model="draftConfig.categoryField" @change="draftConfig.topicField = ''">
            <el-option v-for="item in classificationCategories" :key="item.fieldCode" :label="item.fieldName" :value="item.fieldCode" />
          </el-select>
        </el-form-item>
        <el-form-item label="自动填写的子主题字段">
          <el-select v-model="draftConfig.topicField">
            <el-option v-for="item in classificationTopics" :key="item.fieldCode" :label="item.fieldName" :value="item.fieldCode" />
          </el-select>
        </el-form-item>
        <el-checkbox v-model="draftConfig.dataReviewed">允许模型处理脱敏草稿摘要</el-checkbox>
        <el-button
          size="small"
          type="primary"
          :disabled="indexBusy || !draftConfig.categoryField || !draftConfig.topicField || !draftConfig.dataReviewed"
          @click="saveClassification(true)"
          >保存并开启</el-button
        >
        <el-button v-if="indexStatus.classification" size="small" :disabled="indexBusy" @click="saveClassification(false)">关闭自动分类</el-button>
      </section>
      <p v-if="!policy" class="app-hint">先到「推荐范围」保存此模板的子主题及适用类别，再进行试算。</p>
      <template v-else>
        <el-form-item v-if="categoryOptions.length" label="工单类别">
          <el-select v-model="form.category" @change="form.topic = ''">
            <el-option v-for="item in categoryOptions" :key="item.value" :label="item.label" :value="item.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="子主题">
          <el-select v-if="topicField?.fieldType === 'SELECT'" v-model="form.topic" filterable>
            <el-option v-for="item in topicOptions" :key="item.value" :label="item.label" :value="item.value" />
          </el-select>
          <el-input v-else v-model="form.topic" maxlength="64" placeholder="填写规则中保存的子主题值" />
        </el-form-item>
        <el-form-item label="片区（选填）">
          <el-input v-model="form.region" maxlength="128" placeholder="填写与规则一致的片区；留空不假定片区" />
        </el-form-item>
        <el-form-item label="工单内容（先脱敏）">
          <el-input
            v-model="form.text"
            type="textarea"
            :rows="4"
            maxlength="1500"
            show-word-limit
            placeholder="输入问题、设施和可用于区分归属的线索，不填姓名、电话、户号或完整门牌"
          />
        </el-form-item>
        <el-checkbox v-model="form.dataReviewed">已确认试算内容脱敏</el-checkbox>
        <el-button
          type="primary"
          :loading="busy"
          :disabled="!form.topic.trim() || !form.text.trim() || !form.dataReviewed || (!!categoryOptions.length && !form.category)"
          @click="runTrial"
          >运行试算</el-button
        >
      </template>
    </template>
  </el-form>
  <template v-if="result">
    <el-descriptions :column="1" border>
      <el-descriptions-item label="规则推荐">{{ summary(result.rules) }}</el-descriptions-item>
      <el-descriptions-item label="样本辅助">{{ summary(result.combined) }}</el-descriptions-item>
      <el-descriptions-item label="检索状态">{{ result.searchStatus }}</el-descriptions-item>
    </el-descriptions>
    <el-table v-if="result.combined.candidates.length" :data="result.combined.candidates" class="mt-3" size="small">
      <el-table-column prop="name" label="候选部门" min-width="115" />
      <el-table-column label="样本相似度" width="100">
        <template #default="{ row }">{{ row.sampleSimilarity == null ? '-' : Math.round(row.sampleSimilarity * 100) + '%' }}</template>
      </el-table-column>
      <el-table-column prop="reason" label="判断依据" min-width="190" />
    </el-table>
    <el-table v-if="result.samples.length" :data="result.samples" class="mt-3" size="small">
      <el-table-column prop="sourceKey" label="相似案例来源" min-width="140" />
      <el-table-column prop="region" label="片区" min-width="80" />
      <el-table-column label="确认主办部门" min-width="125">
        <template #default="{ row }">{{ departments.find((dept) => dept.id === row.departmentId)?.name || '未确认或未启用' }}</template>
      </el-table-column>
      <el-table-column label="相似度" width="80">
        <template #default="{ row }">{{ Math.round(row.similarity * 100) }}%</template>
      </el-table-column>
    </el-table>
    <p class="app-hint mt-2">相似度只表示描述的接近程度，不是派单准确率。主办部门未确认的样本不参与部门排序。</p>
  </template>
</template>

<script setup lang="ts">
import type { FormTemplate } from '@/api/callcenter/form-template/types';
import {
  configureDraftSampleClassification,
  configureTicketSampleIndex,
  getTicketSampleIndex,
  trialTicketRouting,
  type RoutingPolicy,
  type RoutingTrialRecommendation,
  type RoutingTrialResult,
  type SystemRoutingDepartment,
  type TicketSampleIndexStatus
} from '@/api/callcenter/ticket/routing';

const props = defineProps<{ templates: FormTemplate[]; policies: RoutingPolicy[]; departments: SystemRoutingDepartment[] }>();
const templateId = ref('');
const indexBusy = ref(false);
const busy = ref(false);
const indexReviewed = ref(false);
const indexStatus = ref<TicketSampleIndexStatus>();
const result = ref<RoutingTrialResult>();
const form = reactive({ category: '', topic: '', region: '', text: '', dataReviewed: false });
const draftConfig = reactive({ categoryField: '', topicField: '', dataReviewed: false });
const availableTemplates = computed(() => props.templates.filter((item) => item.enabled));
const fields = computed(() => availableTemplates.value.find((item) => String(item.id) === templateId.value)?.fields || []);
const classificationFields = computed(() =>
  fields.value.filter((field) => field.fieldType === 'SELECT' && field.enabled !== false && field.aiFillEnabled !== false)
);
const classificationCategories = computed(() =>
  classificationFields.value.filter(
    (field) => !field.parentFieldCode && classificationFields.value.some((child) => child.parentFieldCode === field.fieldCode)
  )
);
const classificationTopics = computed(() => classificationFields.value.filter((field) => field.parentFieldCode === draftConfig.categoryField));
const policy = computed(() => props.policies.find((item) => String(item.templateId) === templateId.value));
const topicField = computed(() => fields.value.find((item) => item.fieldCode === policy.value?.topicField));
const categoryField = computed(() =>
  fields.value.find((item) => item.fieldCode === (policy.value?.categoryField || topicField.value?.parentFieldCode))
);
const categoryOptions = computed(() =>
  (categoryField.value?.options || []).filter((item) => !policy.value?.categoryValues?.length || policy.value.categoryValues.includes(item.value))
);
const topicOptions = computed(() =>
  (topicField.value?.options || []).filter((item) => !topicField.value?.parentFieldCode || item.parentOptionValues?.includes(form.category))
);

let latestIndexRequest = 0;
const refreshIndex = async () => {
  const requestId = ++latestIndexRequest;
  if (!templateId.value) return;
  indexBusy.value = true;
  try {
    const { data } = await getTicketSampleIndex(templateId.value);
    if (requestId === latestIndexRequest) {
      indexStatus.value = data;
      if (data.classification) Object.assign(draftConfig, data.classification);
    }
  } finally {
    if (requestId === latestIndexRequest) indexBusy.value = false;
  }
};
watch(templateId, () => {
  Object.assign(form, { category: '', topic: '', region: '', text: '', dataReviewed: false });
  result.value = undefined;
  indexStatus.value = undefined;
  indexReviewed.value = false;
  Object.assign(draftConfig, { categoryField: '', topicField: '', dataReviewed: false });
  void refreshIndex();
});
watch(
  () => form.text,
  () => {
    form.dataReviewed = false;
  }
);
const changeIndex = async (enabled: boolean) => {
  if (!templateId.value || indexBusy.value) return;
  const id = templateId.value;
  indexBusy.value = true;
  try {
    await configureTicketSampleIndex(id, enabled, indexReviewed.value);
    if (id === templateId.value) {
      indexReviewed.value = false;
      await refreshIndex();
    }
  } finally {
    if (id === templateId.value) indexBusy.value = false;
  }
};
const saveClassification = async (enabled: boolean) => {
  if (!templateId.value || indexBusy.value) return;
  const id = templateId.value;
  indexBusy.value = true;
  try {
    await configureDraftSampleClassification(id, { ...draftConfig, enabled });
    if (id === templateId.value) {
      draftConfig.dataReviewed = false;
      await refreshIndex();
    }
  } finally {
    if (id === templateId.value) indexBusy.value = false;
  }
};
const runTrial = async () => {
  if (!templateId.value || busy.value) return;
  busy.value = true;
  result.value = undefined;
  try {
    const { data } = await trialTicketRouting({ ...form, templateId: templateId.value });
    result.value = data;
  } finally {
    busy.value = false;
  }
};
const summary = (recommendation: RoutingTrialRecommendation) => {
  const department = recommendation.candidates.find((item) => item.code === recommendation.code);
  return `${department?.name || '待人工核验补齐'}：${recommendation.reason}`;
};
</script>

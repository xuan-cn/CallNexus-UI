<template>
  <el-card shadow="never">
    <div class="flex items-center justify-between mb-3">
      <span class="app-hint">样本用于后续匹配，不是正式工单。历史办理部门仅供核对。</span>
      <div>
        <el-button :disabled="!selectedSamples.length" @click="openBatchReview()">
          审核选中{{ selectedSamples.length ? `（${selectedSamples.length}）` : '' }}
        </el-button>
        <el-button :disabled="loading" @click="openBatchReview(true)">按筛选批量审核</el-button>
        <el-button type="primary" @click="importVisible = true">导入历史样本</el-button>
      </div>
    </div>
    <el-form inline size="small" @submit.prevent="search">
      <el-form-item label="模板">
        <el-select v-model="query.templateId" style="width: 170px" clearable filterable placeholder="全部模板">
          <el-option v-for="item in templates" :key="item.id" :label="item.templateName" :value="String(item.id)" />
        </el-select>
      </el-form-item>
      <el-form-item label="来源工单号">
        <el-input v-model="query.sourceKey" style="width: 160px" clearable placeholder="输入完整编号" />
      </el-form-item>
      <el-form-item label="审核状态">
        <el-select v-model="query.status" style="width: 145px" clearable placeholder="全部状态">
          <el-option label="分类待审核" value="PENDING_CLASSIFICATION" />
          <el-option label="部门待审核" value="PENDING_DEPARTMENT" />
          <el-option label="全部已审核" value="APPROVED" />
          <el-option label="已撤回" value="WITHDRAWN" />
        </el-select>
      </el-form-item>
      <el-form-item>
        <el-button type="primary" native-type="submit">查询</el-button>
        <el-button @click="resetFilters">重置</el-button>
      </el-form-item>
    </el-form>
    <el-table v-loading="loading" :data="samples" row-key="id" size="small" @selection-change="selectedSamples = $event">
      <el-table-column type="selection" width="48" :selectable="canSelectSample" />
      <el-table-column prop="sourceKey" label="来源编号" min-width="155" show-overflow-tooltip />
      <el-table-column prop="sampleText" label="样本内容" min-width="230" show-overflow-tooltip />
      <el-table-column label="原始类别" min-width="90" show-overflow-tooltip>
        <template #default="{ row }">{{ originalLabels(row).category || '-' }}</template>
      </el-table-column>
      <el-table-column label="原始主题" min-width="90" show-overflow-tooltip>
        <template #default="{ row }">{{ originalLabels(row).topic || '-' }}</template>
      </el-table-column>
      <el-table-column prop="originalDepartment" label="原办理部门" min-width="110" show-overflow-tooltip />
      <el-table-column label="审核状态" min-width="160">
        <template #default="{ row }">
          <el-tag v-if="row.withdrawn" size="small" type="info">已撤回</el-tag>
          <template v-else>
            <el-tag size="small" :type="row.classificationApproved ? 'success' : 'info'">{{
              row.classificationApproved ? '分类已审核' : '分类待审核'
            }}</el-tag>
            <el-tag v-if="classificationOnly(row)" size="small" class="ml-1" type="info">仅分类</el-tag>
            <el-tag v-else size="small" class="ml-1" :type="row.departmentApproved ? 'success' : 'info'">{{
              row.departmentApproved ? '部门已审核' : '部门待审核'
            }}</el-tag>
          </template>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="85" fixed="right">
        <template #default="{ row }"><el-button link type="primary" @click="edit(row)">查看 / 审核</el-button></template>
      </el-table-column>
    </el-table>
    <pagination v-show="total > 0" v-model:page="query.pageNum" v-model:limit="query.pageSize" :total="total" @pagination="load" />
  </el-card>

  <el-dialog
    v-model="batchVisible"
    title="批量审核工单样本"
    width="min(740px, 96vw)"
    append-to-body
    :close-on-click-modal="!batchBusy"
    :close-on-press-escape="!batchBusy"
    :show-close="!batchBusy"
  >
    <el-form v-if="!batchResult && !scopeProgress" label-position="top">
      <p v-if="batchScope" class="app-hint mb-3">{{ scopeLabel }}。范围包括所有分页，仅审核符合当前操作的待审核样本。</p>
      <p v-else class="app-hint mb-3">将审核选中的 {{ batchSamples.length }} 条样本，使用它们已经保存的内容和标签，不会自动修改字段。</p>
      <el-form-item label="审核操作">
        <el-radio-group v-model="batchAction">
          <el-radio value="CLASSIFY">审核类别和主题</el-radio>
          <el-radio value="DEPARTMENT">确认实际主办部门</el-radio>
        </el-radio-group>
      </el-form-item>
      <div v-if="batchScope" class="mb-3">
        <span v-if="scopeLoading">正在统计待审核数量…</span>
        <span v-else-if="scopePreview">预计审核 {{ scopePreview.total }} 条，不会自动补填标签或部门。</span>
        <el-button v-else link type="primary" @click="loadScopePreview">统计失败，重新统计</el-button>
      </div>
      <el-checkbox v-if="batchAction === 'CLASSIFY'" v-model="batchRedactionChecked">已核对本次范围的类别、主题及脱敏情况</el-checkbox>
      <el-checkbox v-else v-model="batchDepartmentChecked">已核对本次范围的实际主办部门，并非直接采用历史办理部门</el-checkbox>
    </el-form>
    <template v-else-if="scopeProgress">
      <el-alert
        :type="scopeProgress.done ? (scopeProgress.failed ? 'warning' : 'success') : 'info'"
        :closable="false"
        :title="`${batchBusy ? '正在审核' : scopeProgress.done ? '审核结束' : '审核已暂停'}：成功 ${scopeProgress.success} 条，失败 ${scopeProgress.failed} 条（开始时预计 ${scopePreview?.total ?? 0} 条）`"
      />
      <p v-if="!scopeProgress.done" class="app-hint mt-2">执行期间请保持本页面打开。暂停会等当前批次返回，已审核的结果会保留。</p>
      <el-table v-if="scopeProgress.failed" :data="scopeProgress.failures" row-key="id" size="small" max-height="240" class="mt-3">
        <el-table-column prop="sourceKey" label="来源工单号" min-width="140" />
        <el-table-column prop="message" label="失败原因" min-width="200" />
      </el-table>
    </template>
    <template v-else-if="batchResult">
      <el-alert
        :type="batchResult.failed ? 'warning' : 'success'"
        :closable="false"
        :title="`审核成功 ${batchResult.success} 条，失败 ${batchResult.failed} 条`"
      />
      <el-table v-if="batchResult.failed" :data="batchFailures" size="small" max-height="240" class="mt-3">
        <el-table-column prop="sourceKey" label="来源工单号" min-width="140" />
        <el-table-column prop="message" label="失败原因" min-width="200" />
      </el-table>
    </template>
    <template #footer>
      <el-button :disabled="batchBusy" @click="batchVisible = false">{{ batchResult || scopeProgress ? '关闭' : '取消' }}</el-button>
      <el-button v-if="scopeProgress && batchBusy" :disabled="pauseRequested" @click="pauseRequested = true">
        {{ pauseRequested ? '暂停中' : '暂停' }}
      </el-button>
      <el-button v-else-if="scopeProgress && !scopeProgress.done" type="primary" @click="runScopeBatch">继续审核</el-button>
      <el-button
        v-else-if="!batchResult && !scopeProgress"
        type="primary"
        :loading="batchBusy"
        :disabled="!batchConfirmed || (!!batchScope && !scopePreview?.total)"
        @click="submitBatchReview"
        >确认审核</el-button
      >
    </template>
  </el-dialog>

  <el-dialog v-model="importVisible" title="导入历史工单样本" width="min(760px, 96vw)" append-to-body>
    <p class="app-hint mb-3">读取首个工作表，首行须包含工单编号、工单内容、工单类别、工单主题、办理部门、区域。不要上传未经处理的敏感信息。</p>
    <el-form label-width="110px">
      <el-form-item label="工单模板">
        <el-select v-model="selection.templateId" filterable @change="resetMapping">
          <el-option v-for="item in enabledTemplates" :key="item.id" :label="item.templateName" :value="String(item.id)" />
        </el-select>
      </el-form-item>
      <el-form-item label="类别字段">
        <el-select v-model="selection.categoryField" @change="resetTopic">
          <el-option v-for="field in importFields" :key="field.fieldCode" :label="field.fieldName" :value="field.fieldCode" />
        </el-select>
      </el-form-item>
      <el-form-item label="主题字段">
        <el-select v-model="selection.topicField" @change="preview = undefined">
          <el-option v-for="field in importTopics" :key="field.fieldCode" :label="field.fieldName" :value="field.fieldCode" />
        </el-select>
      </el-form-item>
      <el-form-item label="XLSX 文件"><input type="file" accept=".xlsx" @change="selectFile" /></el-form-item>
    </el-form>
    <template v-if="preview">
      <p>共 {{ preview.total }} 条，重复 {{ preview.duplicates }} 条，格式不符 {{ preview.invalid }} 条，{{ preview.unresolved }} 条待补映射。</p>
      <el-table :data="preview.rows" size="small" max-height="220">
        <el-table-column label="行号" prop="row" width="68" />
        <el-table-column label="原类别" prop="category" />
        <el-table-column label="原主题" prop="topic" />
        <el-table-column label="办理部门" prop="department" />
        <el-table-column label="映射状态"
          ><template #default="{ row }">{{ row.needsMapping ? '待补映射' : '已匹配候选' }}</template></el-table-column
        >
      </el-table>
    </template>
    <template #footer>
      <el-button :loading="busy" :disabled="!importReady" @click="runImport(false)">预览</el-button>
      <el-button type="primary" :loading="busy" :disabled="!preview || !importReady" @click="runImport(true)">导入待审核样本</el-button>
    </template>
  </el-dialog>

  <el-dialog v-model="reviewVisible" title="审核工单样本" width="min(740px, 96vw)" append-to-body>
    <el-form v-if="current" label-position="top">
      <p class="app-hint mb-3">
        历史标签：{{ originalLabels(current).category || '-' }} / {{ originalLabels(current).topic || '-' }} /
        {{ current.originalDepartment || '无' }}。修改内容或分类后，已通过的审核需重新确认。
      </p>
      <el-form-item label="脱敏样本内容">
        <el-input v-model="current.sampleText" type="textarea" :rows="6" maxlength="6000" :disabled="current.withdrawn" />
      </el-form-item>
      <el-form-item label="核准类别">
        <el-select v-model="current.categoryValue" clearable :disabled="current.withdrawn" @change="current.topicValue = undefined">
          <el-option v-for="option in reviewCategoryOptions" :key="option.value" :value="option.value" :label="option.label" />
        </el-select>
      </el-form-item>
      <el-form-item label="核准主题">
        <el-select v-model="current.topicValue" clearable :disabled="!current.categoryValue || current.withdrawn">
          <el-option v-for="option in reviewTopicOptions" :key="option.value" :value="option.value" :label="option.label" />
        </el-select>
      </el-form-item>
      <el-form-item v-if="!classificationOnly(current)" label="实际主办部门">
        <el-select v-model="current.departmentId" clearable filterable :disabled="current.withdrawn">
          <el-option v-for="department in departments" :key="department.id" :value="department.id" :label="department.name" />
        </el-select>
      </el-form-item>
      <el-checkbox v-if="!current.withdrawn" v-model="redactionChecked">已检查姓名、完整门牌、电话、户号等敏感信息</el-checkbox>
    </el-form>
    <template v-if="current" #footer>
      <el-button v-if="current.withdrawn" :loading="busy" @click="save('REOPEN')">恢复为待审核</el-button>
      <template v-else>
        <el-button type="danger" plain :loading="busy" @click="save('WITHDRAW')">撤回</el-button>
        <el-button :loading="busy" @click="save('SAVE')">保存修改</el-button>
        <el-button type="primary" :loading="busy" :disabled="!redactionChecked" @click="save('CLASSIFY')">审核分类</el-button>
        <el-button v-if="!classificationOnly(current)" type="success" :loading="busy" @click="save('DEPARTMENT')">确认主办部门</el-button>
      </template>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { ElMessage } from 'element-plus';
import { listFormTemplates } from '@/api/callcenter/form-template';
import { sampleOriginalLabels } from './sampleOriginalLabels';
import type { FormTemplate } from '@/api/callcenter/form-template/types';
import {
  batchReviewSamples,
  listSampleDepartments,
  listTicketSamples,
  previewSampleBatch,
  reviewSampleBatchSlice,
  updateTicketSample,
  uploadSampleFile
} from '@/api/callcenter/ticket/samples';
import type {
  SampleAction,
  SampleBatchAction,
  SampleBatchFailure,
  SampleBatchPreview,
  SampleBatchResult,
  SampleFilter,
  SampleImportResult,
  TicketSample
} from '@/api/callcenter/ticket/samples';

const templates = ref<FormTemplate[]>([]);
const enabledTemplates = computed(() => templates.value.filter((item) => item.enabled));
const query = reactive({ pageNum: 1, pageSize: 20, templateId: '', sourceKey: '', status: '' });
const appliedFilters = ref<SampleFilter>({});
const statusLabels: Record<string, string> = {
  PENDING_CLASSIFICATION: '分类待审核',
  PENDING_DEPARTMENT: '部门待审核',
  APPROVED: '全部已审核',
  WITHDRAWN: '已撤回'
};
let latestRequest = 0;
const total = ref(0);
const samples = ref<TicketSample[]>([]);
const selectedSamples = ref<TicketSample[]>([]);
const batchSamples = ref<TicketSample[]>([]);
const batchVisible = ref(false);
const batchBusy = ref(false);
const batchAction = ref<SampleBatchAction>('CLASSIFY');
const batchRedactionChecked = ref(false);
const batchDepartmentChecked = ref(false);
const batchResult = ref<SampleBatchResult>();
const batchScope = ref<SampleFilter>();
const scopePreview = ref<SampleBatchPreview>();
const scopeLoading = ref(false);
let previewRequest = 0;
const pauseRequested = ref(false);
const scopeProgress = ref<{ afterId: string; done: boolean; success: number; failed: number; failures: SampleBatchFailure[] }>();
const scopeLabel = computed(() => {
  const scope = batchScope.value;
  const details = [
    scope?.templateId && `模板：${templates.value.find((item) => String(item.id) === scope.templateId)?.templateName ?? scope.templateId}`,
    scope?.sourceKey && `来源工单号：${scope.sourceKey}`,
    scope?.status && `状态：${statusLabels[scope.status]}`
  ].filter(Boolean);
  return details.join('，') || '未设置筛选条件，本次覆盖当前租户的全部待审核样本';
});
const batchConfirmed = computed(() => (batchAction.value === 'CLASSIFY' ? batchRedactionChecked.value : batchDepartmentChecked.value));
const batchFailures = computed(() =>
  (batchResult.value?.rows || [])
    .filter((row) => !row.success)
    .map((row) => ({
      ...row,
      sourceKey: batchSamples.value.find((sample) => sample.id === row.id)?.sourceKey || row.id
    }))
);
const classificationOnly = (sample: TicketSample) => sample.sourceKey.startsWith('SIMPLE:');
const canSelectSample = (sample: TicketSample) =>
  !sample.withdrawn && (!sample.classificationApproved || (!classificationOnly(sample) && !sample.departmentApproved));
const departments = ref<{ id: string; name: string }[]>([]);
const current = ref<TicketSample>();
const reviewVisible = ref(false);
const importVisible = ref(false);
const loading = ref(false);
const busy = ref(false);
const redactionChecked = ref(false);
const selection = reactive({ templateId: '', categoryField: '', topicField: '' });
const preview = ref<SampleImportResult>();
const file = shallowRef<File>();
const fields = (id?: string) => templates.value.find((item) => String(item.id) === id)?.fields || [];
const originalLabels = (sample: TicketSample) => sampleOriginalLabels(sample, fields(sample.templateId));
const importFields = computed(() => fields(selection.templateId).filter((item) => item.fieldType === 'SELECT' && item.enabled !== false));
const importTopics = computed(() => importFields.value.filter((item) => item.parentFieldCode === selection.categoryField));
const importReady = computed(() => !!(file.value && selection.templateId && selection.categoryField && selection.topicField));
const reviewCategoryOptions = computed(
  () => fields(current.value?.templateId).find((f) => f.fieldCode === current.value?.categoryField)?.options || []
);
const reviewTopicOptions = computed(() =>
  (fields(current.value?.templateId).find((f) => f.fieldCode === current.value?.topicField)?.options || []).filter((item) =>
    item.parentOptionValues?.includes(current.value?.categoryValue || '')
  )
);

const resetTopic = () => {
  selection.topicField = '';
  preview.value = undefined;
};
const resetMapping = () => {
  selection.categoryField = '';
  resetTopic();
};
const selectFile = (event: Event) => {
  file.value = (event.target as HTMLInputElement).files?.[0];
  preview.value = undefined;
};
const load = async () => {
  const requestId = ++latestRequest;
  loading.value = true;
  try {
    const response = await listTicketSamples({ ...appliedFilters.value, pageNum: query.pageNum, pageSize: query.pageSize });
    if (requestId !== latestRequest) return;
    samples.value = response.data?.rows || [];
    total.value = response.data?.total || 0;
    const lastPage = Math.max(1, Math.ceil(total.value / query.pageSize));
    if (query.pageNum > lastPage) {
      query.pageNum = lastPage;
      await load();
    }
  } finally {
    if (requestId === latestRequest) loading.value = false;
  }
};
const search = () => {
  appliedFilters.value = { templateId: query.templateId, sourceKey: query.sourceKey?.trim(), status: query.status };
  query.pageNum = 1;
  return load();
};
const resetFilters = () => {
  Object.assign(query, { templateId: '', sourceKey: '', status: '' });
  return search();
};
const openBatchReview = (filtered = false) => {
  batchSamples.value = filtered ? [] : [...selectedSamples.value];
  batchScope.value = filtered ? { ...appliedFilters.value } : undefined;
  batchAction.value = filtered && batchScope.value?.status === 'PENDING_DEPARTMENT' ? 'DEPARTMENT' : 'CLASSIFY';
  batchRedactionChecked.value = false;
  batchDepartmentChecked.value = false;
  batchResult.value = undefined;
  scopePreview.value = undefined;
  scopeProgress.value = undefined;
  scopeLoading.value = false;
  batchVisible.value = true;
};
const loadScopePreview = async () => {
  const requestId = ++previewRequest;
  scopePreview.value = undefined;
  if (!batchVisible.value || !batchScope.value) return;
  scopeLoading.value = true;
  try {
    const response = await previewSampleBatch({ ...batchScope.value, action: batchAction.value });
    if (requestId === previewRequest) scopePreview.value = response.data;
  } catch {
    // The dialog offers a retry when the count is unavailable.
  } finally {
    if (requestId === previewRequest) scopeLoading.value = false;
  }
};
watch([batchVisible, batchAction], () => {
  batchRedactionChecked.value = false;
  batchDepartmentChecked.value = false;
  void loadScopePreview();
});
onBeforeUnmount(() => {
  pauseRequested.value = true;
});

const runScopeBatch = async () => {
  const progress = scopeProgress.value;
  if (!progress || !scopePreview.value || batchBusy.value) return;
  const params = {
    ...batchScope.value,
    action: batchAction.value,
    redactionChecked: batchRedactionChecked.value,
    departmentChecked: batchDepartmentChecked.value,
    upperId: scopePreview.value.upperId
  };
  batchBusy.value = true;
  pauseRequested.value = false;
  try {
    while (!progress.done && !pauseRequested.value) {
      const { data } = await reviewSampleBatchSlice({ ...params, afterId: progress.afterId });
      progress.success += data.success;
      progress.failed += data.failed;
      progress.failures.push(...data.failures);
      progress.afterId = data.nextId;
      progress.done = !data.hasMore;
    }
  } catch {
    ElMessage.warning('有批次未返回结果，可继续审核；已保存的结果不重复审核，也可能未计入本次统计');
  } finally {
    try {
      await load();
    } finally {
      batchBusy.value = false;
    }
  }
};
const submitBatchReview = async () => {
  if (!batchConfirmed.value || batchBusy.value) return;
  if (batchScope.value) {
    if (!scopePreview.value?.total) return;
    scopeProgress.value = { afterId: '0', done: false, success: 0, failed: 0, failures: [] };
    return runScopeBatch();
  }
  if (!batchSamples.value.length) return;
  batchBusy.value = true;
  try {
    const items = batchSamples.value.map(({ id, version }) => ({ id, version }));
    const response = await batchReviewSamples(batchAction.value, items, batchRedactionChecked.value);
    batchResult.value = response.data;
    await load();
  } finally {
    batchBusy.value = false;
  }
};
const runImport = async (upload: boolean) => {
  if (!file.value || busy.value) return;
  const form = new FormData();
  form.append('file', file.value);
  Object.entries(selection).forEach(([key, value]) => form.append(key, value));
  busy.value = true;
  try {
    const response = await uploadSampleFile(form, upload);
    if (!upload) {
      preview.value = response.data;
      return;
    }
    ElMessage.success(`已导入 ${response.data?.inserted || 0} 条待审核样本`);
    importVisible.value = false;
    preview.value = undefined;
    query.pageNum = 1;
    await load();
  } finally {
    busy.value = false;
  }
};
const edit = async (sample: TicketSample) => {
  current.value = { ...sample };
  redactionChecked.value = false;
  departments.value = (await listSampleDepartments()).data || [];
  reviewVisible.value = true;
};
const save = async (action: SampleAction) => {
  if (!current.value || busy.value) return;
  busy.value = true;
  try {
    await updateTicketSample(current.value, action, redactionChecked.value);
    ElMessage.success('样本已更新');
    reviewVisible.value = false;
    await load();
  } finally {
    busy.value = false;
  }
};
onMounted(async () => {
  const loadTemplates = async () => {
    templates.value = (await listFormTemplates('TICKET')).data || [];
  };
  await Promise.all([load(), loadTemplates()]);
});
</script>

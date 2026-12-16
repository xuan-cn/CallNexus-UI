<template>
  <div v-loading="loading" class="app-container cond-page">
    <div class="cond-shell">
      <div class="cond-shell__header">
        <div class="page-heading">
          <div class="page-heading__title">
            <span class="page-mark" />
            <h3>分流条件</h3>
            <el-tag size="small" effect="light" :type="aiEnabled ? 'success' : 'info'">
              {{ aiEnabled ? '已开启' : '已关闭' }}
            </el-tag>
            <el-tag size="small" effect="light" type="primary">{{ conditions.length }} 条</el-tag>
          </div>
          <p>对照「{{ judgeFieldsLabel }}」全符合 → 智能体，否则人工；改完点右上角保存</p>
        </div>
        <div class="page-actions">
          <el-button :loading="loading" @click="reload">刷新</el-button>
          <el-button type="primary" :loading="saving" @click="saveAll">保存</el-button>
        </div>
      </div>

      <div class="cond-toolbar">
        <el-input
          v-model="draftText"
          class="cond-draft"
          maxlength="120"
          clearable
          placeholder="输入条件后回车添加"
          @keyup.enter="submitDraft"
        />
        <el-input
          v-model="conditionKeyword"
          clearable
          class="cond-search"
          placeholder="搜索条件或添加人"
          @input="page = 1"
        />
        <el-select
          v-model="authorFilter"
          clearable
          filterable
          class="cond-author"
          placeholder="添加人"
          @change="page = 1"
        >
          <el-option
            v-for="name in authorOptions"
            :key="name"
            :label="name"
            :value="name"
          />
        </el-select>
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
          <el-button type="primary" @click="submitDraft">添加</el-button>
        </div>
      </div>

      <div class="cond-table-wrap">
        <el-table
          :data="pagedRows"
          border
          stripe
          class="cond-table"
          empty-text="暂无条件，可在上方添加"
        >
          <el-table-column type="index" label="#" width="58" align="center" :index="rowIndex" />
          <el-table-column label="条件内容" min-width="280">
            <template #default="{ row }">
              <el-input
                v-model="row.item.text"
                maxlength="120"
                show-word-limit
                placeholder="请输入条件"
              />
            </template>
          </el-table-column>
          <el-table-column label="添加人" width="120" show-overflow-tooltip>
            <template #default="{ row }">
              {{ authorName(row.item) }}
            </template>
          </el-table-column>
          <el-table-column label="添加时间" width="160">
            <template #default="{ row }">
              {{ formatTime(row.item.createdAt) || '—' }}
            </template>
          </el-table-column>
          <el-table-column label="操作" width="88" align="center" fixed="right">
            <template #default="{ row }">
              <el-button link type="danger" @click="removeCondition(row.index)">删除</el-button>
            </template>
          </el-table-column>
        </el-table>
      </div>

      <div class="cond-pager">
        <span class="cond-pager__hint">
          共 {{ filteredRows.length }} 条{{ authorFilter || conditionKeyword ? '（已筛选）' : '' }}
        </span>
        <el-pagination
          v-model:current-page="page"
          v-model:page-size="pageSize"
          :total="filteredRows.length"
          :page-sizes="[10, 20, 50, 100]"
          layout="sizes, prev, pager, next"
          background
          small
        />
      </div>
    </div>

    <el-dialog v-model="batchImportVisible" title="批量导入分流条件" width="520px" destroy-on-close>
      <p class="batch-hint">每行一条，重复自动跳过；导入后点右上角「保存」生效。</p>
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

<script setup lang="ts" name="WaterVisitConditions">
import {
  getWaterVisitPolicy,
  saveWaterVisitConditions,
  type VisitConditionItem
} from '@/api/callcenter/water-visit-policy';
import { useUserStore } from '@/store/modules/user';
import { ElMessage } from 'element-plus';

const userStore = useUserStore();
const loading = ref(false);
const saving = ref(false);
const aiEnabled = ref(true);
const conditions = ref<VisitConditionItem[]>([]);
const sampleConditions = ref<string[]>([
  '非常紧急的先人工',
  '12345的单子先人工',
  '媒体来电先人工',
  '联系电话必须是手机号'
]);
const judgeFieldsLabel = ref('处理结果');
const conditionKeyword = ref('');
const authorFilter = ref('');
const draftText = ref('');
const page = ref(1);
const pageSize = ref(20);
const batchImportVisible = ref(false);
const batchImportText = ref('');

const buildPayload = () =>
  conditions.value
    .map((item) => ({
      id: item.id,
      text: (item.text || '').trim(),
      createdBy: item.createdBy,
      createdByName: item.createdByName,
      createdAt: item.createdAt
    }))
    .filter((item) => item.text);

const availableSamples = computed(() =>
  sampleConditions.value.filter((sample) => !conditions.value.some((item) => item.text === sample))
);

const authorOptions = computed(() => {
  const names = new Set<string>();
  for (const item of conditions.value) {
    const name = String(item.createdByName || '').trim();
    if (name) names.add(name);
  }
  return Array.from(names).sort((a, b) => a.localeCompare(b, 'zh-CN'));
});

const filteredRows = computed(() => {
  const keyword = conditionKeyword.value.trim().toLowerCase();
  const author = authorFilter.value.trim();
  return conditions.value
    .map((item, index) => ({ item, index }))
    .filter(({ item }) => {
      if (author && String(item.createdByName || '').trim() !== author) return false;
      if (!keyword) return true;
      const text = String(item.text || '').toLowerCase();
      const who = String(item.createdByName || '').toLowerCase();
      return text.includes(keyword) || who.includes(keyword);
    });
});

const pagedRows = computed(() => {
  const start = (page.value - 1) * pageSize.value;
  return filteredRows.value.slice(start, start + pageSize.value);
});

watch([filteredRows, pageSize], () => {
  const maxPage = Math.max(1, Math.ceil(filteredRows.value.length / pageSize.value) || 1);
  if (page.value > maxPage) page.value = maxPage;
});

const rowIndex = (index: number) => (page.value - 1) * pageSize.value + index + 1;

const newConditionId = () => `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

const stampAuthor = (item: VisitConditionItem): VisitConditionItem => ({
  ...item,
  createdBy: item.createdBy ?? userStore.userId,
  createdByName: item.createdByName || userStore.nickname || '当前用户',
  createdAt: item.createdAt || new Date().toISOString()
});

const authorName = (item: VisitConditionItem) => {
  const name = String(item.createdByName || '').trim();
  return name || '未记录';
};

const formatTime = (value?: string) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

const applyPolicy = (data?: {
  aiEnabled?: boolean;
  conditions?: VisitConditionItem[];
  sampleConditions?: string[];
  judgeFields?: string[];
  judgeFieldOptions?: Array<{ value: string; label: string }>;
}) => {
  aiEnabled.value = data?.aiEnabled !== false;
  conditions.value = (data?.conditions || []).map((item, index) => ({
    id: item.id || `c${index + 1}`,
    text: item.text || '',
    createdBy: item.createdBy,
    createdByName: item.createdByName,
    createdAt: item.createdAt
  }));
  if (data?.sampleConditions?.length) {
    sampleConditions.value = [...data.sampleConditions];
  }
  const options = data?.judgeFieldOptions || [];
  const labels = (data?.judgeFields || [])
    .map((value) => options.find((item) => item.value === value)?.label || value)
    .filter(Boolean);
  judgeFieldsLabel.value = labels.length ? labels.join('、') : '处理结果';
  page.value = 1;
};

const persist = async (successText?: string) => {
  saving.value = true;
  try {
    const { data } = await saveWaterVisitConditions({ conditions: buildPayload() });
    applyPolicy(data);
    if (successText) ElMessage.success(successText);
    return true;
  } catch (error: any) {
    ElMessage.error(error?.message || '保存失败');
    return false;
  } finally {
    saving.value = false;
  }
};

const reload = async () => {
  loading.value = true;
  try {
    const { data } = await getWaterVisitPolicy();
    applyPolicy(data);
  } catch (error: any) {
    ElMessage.error(error?.message || '加载分流条件失败');
  } finally {
    loading.value = false;
  }
};

const pushCondition = (text: string) => {
  const value = text.trim().slice(0, 120);
  if (!value) {
    ElMessage.warning('请输入条件内容');
    return false;
  }
  if (conditions.value.some((item) => String(item.text || '').trim() === value)) {
    ElMessage.info('该条件已存在');
    return false;
  }
  conditions.value.unshift(stampAuthor({ id: newConditionId(), text: value }));
  page.value = 1;
  return true;
};

const submitDraft = () => {
  if (!pushCondition(draftText.value)) return;
  draftText.value = '';
  ElMessage.success('已加入列表，请点右上角「保存」');
};

const appendSample = (text: string) => {
  if (!pushCondition(text)) return;
  ElMessage.success('已加入列表，请点右上角「保存」');
};

const removeCondition = (index: number) => {
  conditions.value.splice(index, 1);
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
  const existing = new Set(conditions.value.map((item) => String(item.text || '').trim()).filter(Boolean));
  let added = 0;
  let skipped = 0;
  const incoming: VisitConditionItem[] = [];
  for (const line of lines) {
    const text = line.slice(0, 120);
    if (existing.has(text)) {
      skipped += 1;
      continue;
    }
    existing.add(text);
    incoming.push(stampAuthor({ id: newConditionId(), text }));
    added += 1;
  }
  if (incoming.length) {
    conditions.value = [...incoming, ...conditions.value];
    page.value = 1;
  }
  batchImportVisible.value = false;
  conditionKeyword.value = '';
  authorFilter.value = '';
  if (added) ElMessage.success(`已导入 ${added} 条${skipped ? `，跳过重复 ${skipped} 条` : ''}，请点右上角「保存」`);
  else ElMessage.info(skipped ? `全部 ${skipped} 条已存在，未新增` : '未导入');
};

const saveAll = async () => {
  await persist('保存成功');
};

onMounted(() => {
  reload();
});
</script>

<style scoped lang="scss">
.cond-page {
  --ink: #303133;
  --muted: #909399;
  --line: #ebeef5;
  --brand: var(--el-color-primary);
  --brand-soft: var(--el-color-primary-light-9);
  --brand-deep: var(--el-color-primary-dark-2);
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  height: calc(100vh - 84px);
  overflow: hidden;
}

.cond-shell {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
  overflow: hidden;
  border: 1px solid var(--el-color-primary-light-7);
  border-radius: 8px;
  background: #fff;
  box-shadow: 0 1px 2px rgba(64, 158, 255, 0.06);
}

.cond-shell__header {
  display: flex;
  flex-shrink: 0;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding: 14px 18px;
  border-bottom: 1px solid var(--el-color-primary-light-7);
  background: linear-gradient(180deg, var(--brand-soft) 0%, #fff 100%);
}

.page-heading {
  min-width: 0;

  h3 {
    margin: 0;
    color: var(--brand-deep);
    font-size: 16px;
    font-weight: 700;
    line-height: 1.3;
  }

  p {
    margin: 6px 0 0 14px;
    color: var(--muted);
    font-size: 13px;
    line-height: 1.55;
  }
}

.page-heading__title {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.page-mark {
  width: 4px;
  height: 16px;
  border-radius: 2px;
  background: var(--brand);
}

.page-actions {
  display: flex;
  flex-shrink: 0;
  gap: 8px;
}

.cond-toolbar {
  display: flex;
  flex-shrink: 0;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin: 0;
  padding: 12px 18px;
  border-bottom: 1px solid var(--line);
  background: #f7faff;
}

.cond-draft {
  flex: 1.2;
  min-width: 180px;
}

.cond-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.cond-search {
  flex: 1;
  min-width: 140px;
}

.cond-author {
  width: 140px;
  flex-shrink: 0;
}

.cond-table-wrap {
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding: 0 18px;
  background: linear-gradient(180deg, #fcfdff 0%, #fff 40%);
}

.cond-table {
  width: 100%;
  margin-top: 12px;

  :deep(.el-table__cell) {
    vertical-align: middle;
  }

  :deep(.el-table__header th) {
    background: var(--brand-soft) !important;
    color: var(--brand-deep);
    font-weight: 700;
  }

  :deep(.el-table__header-wrapper) {
    position: sticky;
    top: 0;
    z-index: 2;
  }

  :deep(.el-table__row:hover > td) {
    background: var(--el-color-primary-light-9) !important;
  }

  :deep(.el-table__body .el-table__cell:first-child) {
    color: var(--brand);
    font-weight: 700;
  }
}

.cond-pager {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin: 0;
  padding: 10px 18px;
  border-top: 1px solid var(--el-color-primary-light-8);
  background: #f8fbff;
}

.cond-pager__hint {
  color: var(--brand-deep);
  font-size: 12px;
  font-weight: 600;
}

.batch-hint {
  margin: 0 0 10px;
  color: var(--muted);
  font-size: 13px;
  line-height: 1.55;
}

@media (max-width: 900px) {
  .cond-shell__header,
  .cond-toolbar,
  .cond-pager {
    flex-direction: column;
    align-items: stretch;
  }

  .cond-author {
    width: 100%;
  }
}
</style>

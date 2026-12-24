<template>
  <div class="arrears-page" :class="{ 'arrears-page--embedded': embedded }">
    <div class="shell">
      <div class="shell__header">
        <div class="page-heading">
          <div class="page-heading__title">
            <h3>{{ embedded ? '欠费停水户' : '欠费停水名单' }}</h3>
            <span class="count-pill">{{ total }} 户</span>
          </div>
          <p>{{ embedded ? '按户维护 · 缴费后点通水即可恢复' : '按户维护生效名单 · 供热线 / AI 停水查询' }}</p>
        </div>
        <div class="actions">
          <el-button plain size="small" @click="downloadTemplate">下载模板</el-button>
          <el-upload
            :key="uploadKey"
            :auto-upload="false"
            :show-file-list="false"
            accept=".xlsx,.xls"
            :on-change="onImportFile"
            :disabled="importing"
          >
            <el-button plain size="small" :loading="importing">导入</el-button>
          </el-upload>
          <el-button size="small" @click="reload">刷新</el-button>
          <el-button type="primary" size="small" @click="openCreate">新增</el-button>
        </div>
      </div>

      <div class="filter-bar">
        <div class="status-tabs">
          <button
            v-for="item in ARREARS_OUTAGE_STATUS_OPTIONS"
            :key="item.value || 'all'"
            type="button"
            class="status-tab"
            :class="{ active: query.status === item.value }"
            @click="switchStatus(item.value)"
          >
            <span class="status-dot" :class="`status-dot--${item.value || 'all'}`" />
            {{ item.label }}
          </button>
        </div>
        <div class="filter-right">
          <el-input
            v-model="query.keyword"
            clearable
            size="small"
            placeholder="户号 / 姓名 / 电话 / 地址"
            class="filter-keyword"
            @keyup.enter="search"
          >
            <template #prefix>
              <el-icon><Search /></el-icon>
            </template>
          </el-input>
          <el-button type="primary" size="small" @click="search">查询</el-button>
          <el-button
            v-if="selectedActiveIds.length"
            type="success"
            plain
            size="small"
            @click="batchRestore"
          >
            通水所选 {{ selectedActiveIds.length }}
          </el-button>
          <el-button
            v-if="selectedIds.length"
            type="danger"
            plain
            size="small"
            @click="batchRemove"
          >
            删除所选 {{ selectedIds.length }}
          </el-button>
        </div>
      </div>

      <div class="table-panel">
        <el-table
          v-loading="loading"
          :data="rows"
          size="small"
          class="arrears-table"
          empty-text="暂无欠费停水户，可新增或导入 Excel"
          @selection-change="onSelectionChange"
        >
          <el-table-column type="selection" width="40" />
          <el-table-column label="户号 / 姓名" min-width="148">
            <template #default="{ row }">
              <div class="cell-user">
                <strong class="mono">{{ row.accountNo }}</strong>
                <span>{{ row.accountName || '—' }}</span>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="水表" min-width="112" show-overflow-tooltip>
            <template #default="{ row }">
              <span class="mono muted">{{ row.meterNo || '—' }}</span>
            </template>
          </el-table-column>
          <el-table-column label="欠费" min-width="168">
            <template #default="{ row }">
              <div class="cell-arrears">
                <span class="amount">¥ {{ formatAmount(row.arrearsAmount) }}</span>
                <span class="arrears-meta">
                  <em>{{ row.arrearsMonths ?? '—' }}</em> 月
                  <i>·</i>
                  {{ row.arrearsPeriod || '—' }}
                </span>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="地址 / 电话" min-width="180" show-overflow-tooltip>
            <template #default="{ row }">
              <div class="cell-contact">
                <span>{{ row.address || '—' }}</span>
                <span class="muted">{{ row.phone || '—' }}</span>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="状态" width="88" align="center">
            <template #default="{ row }">
              <span class="status-chip" :class="`status-chip--${row.status}`">
                {{ row.statusLabel || row.status || '—' }}
              </span>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="136" fixed="right" align="right">
            <template #default="{ row }">
              <div class="row-actions">
                <el-button link type="primary" @click="openEdit(row)">编辑</el-button>
                <el-button v-if="row.status === 'ACTIVE'" link type="success" @click="doRestore(row)">通水</el-button>
                <el-button link type="danger" @click="doRemove(row)">删除</el-button>
              </div>
            </template>
          </el-table-column>
        </el-table>

        <div class="pager">
          <el-pagination
            v-model:current-page="query.pageNum"
            v-model:page-size="query.pageSize"
            background
            small
            layout="total, sizes, prev, pager, next"
            :total="total"
            :page-sizes="[10, 20, 50, 100]"
            @current-change="reload"
            @size-change="reload"
          />
        </div>
      </div>
    </div>

    <el-drawer
      v-model="dialog.visible"
      size="560px"
      append-to-body
      destroy-on-close
      class="arrears-drawer"
    >
      <template #header>
        <div class="drawer-head">
          <strong>{{ dialog.title }}</strong>
          <span>缴费后点「通水」即可恢复，无需填时间</span>
        </div>
      </template>

      <el-form ref="formRef" :model="form" :rules="rules" label-position="top" class="drawer-form">
        <section class="form-block">
          <div class="form-block__label">户信息</div>
          <div class="form-grid">
            <el-form-item label="户号" prop="accountNo" required>
              <el-input v-model="form.accountNo" maxlength="64" placeholder="必填" />
            </el-form-item>
            <el-form-item label="用户姓名" prop="accountName" required>
              <el-input v-model="form.accountName" maxlength="64" placeholder="必填" />
            </el-form-item>
            <el-form-item label="水表编号" prop="meterNo" required class="span-2">
              <el-input v-model="form.meterNo" maxlength="64" placeholder="必填" />
            </el-form-item>
          </div>
        </section>

        <section class="form-block">
          <div class="form-block__label">欠费信息</div>
          <div class="form-grid">
            <el-form-item label="欠费月数" prop="arrearsMonths" required>
              <el-input-number v-model="form.arrearsMonths" :min="0" :max="120" controls-position="right" style="width: 100%" />
            </el-form-item>
            <el-form-item label="欠费合计" prop="arrearsAmount" required>
              <el-input-number v-model="form.arrearsAmount" :min="0" :precision="2" controls-position="right" style="width: 100%" />
            </el-form-item>
            <el-form-item label="欠费周期" prop="arrearsPeriod" required class="span-2">
              <el-input v-model="form.arrearsPeriod" placeholder="如 202606-202608" />
            </el-form-item>
          </div>
        </section>

        <section class="form-block">
          <div class="form-block__label">联系方式</div>
          <div class="form-grid">
            <el-form-item label="用户地址" prop="address" required class="span-2">
              <el-input v-model="form.address" placeholder="必填" />
            </el-form-item>
            <el-form-item label="联系电话" prop="phone" required class="span-2">
              <el-input v-model="form.phone" maxlength="32" placeholder="必填" />
            </el-form-item>
            <el-form-item label="备注" class="span-2 mb-0">
              <el-input v-model="form.remark" type="textarea" :rows="2" placeholder="可选" resize="none" />
            </el-form-item>
          </div>
        </section>
      </el-form>

      <template #footer>
        <div class="drawer-footer">
          <el-button @click="dialog.visible = false">取消</el-button>
          <el-button type="primary" :loading="saving" @click="submit">保存</el-button>
        </div>
      </template>
    </el-drawer>
  </div>
</template>

<script setup lang="ts" name="ArrearsOutagePanel">
import { computed, onMounted, reactive, ref } from 'vue';
import { Search } from '@element-plus/icons-vue';
import { ElMessage, ElMessageBox, type FormInstance, type FormRules, type UploadFile } from 'element-plus';
import {
  ARREARS_OUTAGE_STATUS_OPTIONS,
  batchRemoveWaterArrearsOutages,
  batchRestoreWaterArrearsOutages,
  commitWaterArrearsOutageImport,
  createWaterArrearsOutage,
  downloadWaterArrearsOutageImportTemplate,
  listWaterArrearsOutages,
  previewWaterArrearsOutageImport,
  removeWaterArrearsOutage,
  restoreWaterArrearsOutage,
  updateWaterArrearsOutage,
  type WaterArrearsOutage,
  type WaterArrearsOutageSaveRequest
} from '@/api/callcenter/water-arrears-outage';

withDefaults(
  defineProps<{
    /** 嵌在停水管理 Tab 内时隐藏整页边距 */
    embedded?: boolean;
  }>(),
  { embedded: false }
);

const loading = ref(false);
const saving = ref(false);
const importing = ref(false);
const uploadKey = ref(0);
const rows = ref<WaterArrearsOutage[]>([]);
const total = ref(0);
const selectedIds = ref<Array<number | string>>([]);
const selectedRows = ref<WaterArrearsOutage[]>([]);
const selectedActiveIds = computed(() =>
  selectedRows.value.filter((item) => item.status === 'ACTIVE').map((item) => item.id)
);
const formRef = ref<FormInstance>();

const query = reactive({
  status: 'ACTIVE',
  keyword: '',
  pageNum: 1,
  pageSize: 20
});

const dialog = reactive({
  visible: false,
  title: '',
  id: undefined as number | string | undefined
});

const emptyForm = (): WaterArrearsOutageSaveRequest => ({
  accountNo: '',
  accountName: '',
  meterNo: '',
  arrearsMonths: 1,
  arrearsPeriod: '',
  arrearsAmount: 0,
  address: '',
  phone: '',
  remark: '',
  status: 'ACTIVE'
});

const form = reactive(emptyForm());

const rules: FormRules = {
  accountNo: [{ required: true, message: '请填写户号', trigger: 'blur' }],
  accountName: [{ required: true, message: '请填写姓名', trigger: 'blur' }],
  meterNo: [{ required: true, message: '请填写水表编号', trigger: 'blur' }],
  arrearsMonths: [{ required: true, message: '请填写欠费月数', trigger: 'change' }],
  arrearsPeriod: [{ required: true, message: '请填写欠费周期', trigger: 'blur' }],
  arrearsAmount: [{ required: true, message: '请填写欠费合计', trigger: 'change' }],
  address: [{ required: true, message: '请填写地址', trigger: 'blur' }],
  phone: [{ required: true, message: '请填写电话', trigger: 'blur' }]
};

const formatAmount = (value?: number | string | null) => {
  if (value == null || value === '') return '—';
  const n = Number(value);
  if (Number.isNaN(n)) return String(value);
  return n.toFixed(2);
};

const reload = async () => {
  loading.value = true;
  try {
    const data = await listWaterArrearsOutages({ ...query });
    rows.value = data.rows;
    total.value = data.total;
    selectedIds.value = [];
    selectedRows.value = [];
  } finally {
    loading.value = false;
  }
};

const search = () => {
  query.pageNum = 1;
  reload();
};

const switchStatus = (value: string) => {
  query.status = value;
  search();
};

const onSelectionChange = (list: WaterArrearsOutage[]) => {
  selectedRows.value = list;
  selectedIds.value = list.map((i) => i.id);
};

const openCreate = () => {
  Object.assign(form, emptyForm());
  dialog.id = undefined;
  dialog.title = '新增欠费停水户';
  dialog.visible = true;
};

const openEdit = (row: WaterArrearsOutage) => {
  Object.assign(form, emptyForm(), {
    accountNo: row.accountNo,
    accountName: row.accountName || '',
    meterNo: row.meterNo || '',
    arrearsMonths: Number(row.arrearsMonths || 0),
    arrearsPeriod: row.arrearsPeriod || '',
    arrearsAmount: Number(row.arrearsAmount || 0),
    address: row.address || '',
    phone: row.phone || '',
    remark: row.remark || '',
    status: row.status || 'ACTIVE'
  });
  dialog.id = row.id;
  dialog.title = '编辑欠费停水户';
  dialog.visible = true;
};

const submit = async () => {
  await formRef.value?.validate();
  saving.value = true;
  try {
    const payload: WaterArrearsOutageSaveRequest = { ...form };
    if (dialog.id == null) {
      await createWaterArrearsOutage(payload);
    } else {
      await updateWaterArrearsOutage(dialog.id, payload);
    }
    ElMessage.success('已保存');
    dialog.visible = false;
    await reload();
  } finally {
    saving.value = false;
  }
};

const doRemove = async (row: WaterArrearsOutage) => {
  await ElMessageBox.confirm(`确认删除户号 ${row.accountNo}？`, '删除', { type: 'warning' });
  await removeWaterArrearsOutage(row.id);
  ElMessage.success('已删除');
  await reload();
};

const batchRemove = async () => {
  if (!selectedIds.value.length) return;
  await ElMessageBox.confirm(`确认删除选中的 ${selectedIds.value.length} 条？`, '批量删除', { type: 'warning' });
  await batchRemoveWaterArrearsOutages(selectedIds.value);
  ElMessage.success('已删除');
  await reload();
};

const doRestore = async (row: WaterArrearsOutage) => {
  await ElMessageBox.confirm(`确认户号 ${row.accountNo} 已通水？`, '通水', { type: 'warning' });
  await restoreWaterArrearsOutage(row.id);
  ElMessage.success('已通水');
  await reload();
};

const batchRestore = async () => {
  if (!selectedActiveIds.value.length) return;
  await ElMessageBox.confirm(`确认将选中的 ${selectedActiveIds.value.length} 户通水？`, '批量通水', { type: 'warning' });
  const restored = await batchRestoreWaterArrearsOutages(selectedActiveIds.value);
  ElMessage.success(`已通水 ${restored || selectedActiveIds.value.length} 户`);
  await reload();
};

const downloadTemplate = async () => {
  const blob = (await downloadWaterArrearsOutageImportTemplate()) as any;
  const url = window.URL.createObjectURL(blob?.data || blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = '欠费停水户号导入模板.xlsx';
  a.click();
  window.URL.revokeObjectURL(url);
};

const onImportFile = async (file: UploadFile) => {
  if (!file.raw || importing.value) return;
  importing.value = true;
  try {
    const preview = await previewWaterArrearsOutageImport(file.raw);
    if (!preview.validCount) {
      ElMessage.warning(`有效 0 户，跳过 ${preview.skippedCount}`);
      return;
    }
    let mode: 'append' | 'replace' = 'append';
    try {
      await ElMessageBox.confirm(
        `有效 ${preview.validCount} 户，跳过 ${preview.skippedCount}。\n「确定」追加写入；「覆盖」会先清空全部名单再导入。`,
        '导入确认',
        {
          type: 'info',
          distinguishCancelAndClose: true,
          confirmButtonText: '追加写入',
          cancelButtonText: '覆盖导入'
        }
      );
    } catch (action) {
      if (action === 'cancel') {
        await ElMessageBox.confirm(
          `将清空现有名单后写入 ${preview.validCount} 户，是否继续？`,
          '覆盖导入',
          { type: 'warning' }
        );
        mode = 'replace';
      } else {
        throw action;
      }
    }
    const saved = await commitWaterArrearsOutageImport({ mode, rows: preview.rows || [] });
    ElMessage.success(`已写入 ${saved} 户`);
    await reload();
  } catch (e: any) {
    if (e !== 'close' && e !== 'cancel') {
      ElMessage.error(e?.message || '导入失败');
    }
  } finally {
    importing.value = false;
    uploadKey.value += 1;
  }
};

onMounted(reload);

defineExpose({
  openCreate,
  reload
});
</script>

<style scoped>
.arrears-page {
  --ink: #1a2332;
  --muted: #8b95a7;
  --line: #e6ebf2;
  --panel: #fff;
  --soft: #f3f6fa;
  --brand: var(--el-color-primary);
}

.arrears-page:not(.arrears-page--embedded) {
  padding: 12px;
}

.shell {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-height: calc(100vh - 120px);
}

.arrears-page--embedded .shell {
  min-height: 0;
  gap: 8px;
}

.shell__header {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  align-items: center;
  padding: 12px 14px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background:
    linear-gradient(120deg, rgba(37, 99, 235, 0.04), transparent 42%),
    #fff;
}

.page-heading__title {
  display: flex;
  align-items: center;
  gap: 8px;
}

.page-heading h3 {
  margin: 0;
  color: var(--ink);
  font-size: 16px;
  font-weight: 700;
  letter-spacing: 0.01em;
}

.count-pill {
  display: inline-flex;
  align-items: center;
  height: 20px;
  padding: 0 8px;
  border-radius: 999px;
  background: #eef3ff;
  color: var(--brand);
  font-size: 11px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.page-heading p {
  margin: 3px 0 0;
  color: var(--muted);
  font-size: 12px;
  line-height: 1.4;
}

.actions {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
  flex-shrink: 0;
  align-items: center;
}

.filter-bar {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 8px;
  align-items: center;
  padding: 8px 10px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: var(--panel);
}

.status-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.status-tab {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 28px;
  padding: 0 11px;
  border: 1px solid var(--line);
  border-radius: 999px;
  background: #fff;
  color: #556070;
  font-size: 12px;
  cursor: pointer;
  transition: border-color 0.15s ease, color 0.15s ease, background 0.15s ease;
}

.status-tab:hover {
  border-color: color-mix(in srgb, var(--brand) 40%, #fff);
  color: var(--brand);
}

.status-tab.active {
  border-color: var(--brand);
  background: var(--el-color-primary-light-9);
  color: var(--brand);
  font-weight: 600;
}

.status-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #c0c4cc;
}

.status-dot--all {
  background: var(--brand);
}

.status-dot--ACTIVE {
  background: #ef4444;
}

.status-dot--RESTORED {
  background: #22c55e;
}

.status-dot--VOID {
  background: #94a3b8;
}

.filter-right {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
}

.filter-keyword {
  width: 220px;
}

.table-panel {
  flex: 1;
  padding: 4px 4px 2px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: #fff;
  overflow: hidden;
  box-shadow: 0 1px 2px rgba(26, 35, 50, 0.03);
}

.arrears-table {
  --el-table-header-bg-color: #f6f8fb;
  --el-table-row-hover-bg-color: #f5f8ff;
  width: 100%;
}

.arrears-table :deep(.el-table__header th) {
  color: #6b7788;
  font-size: 12px;
  font-weight: 600;
  border-bottom: 1px solid var(--line) !important;
}

.arrears-table :deep(.el-table__cell) {
  padding: 8px 0;
}

.arrears-table :deep(.el-table__inner-wrapper::before) {
  display: none;
}

.cell-user,
.cell-contact,
.cell-arrears {
  display: flex;
  flex-direction: column;
  gap: 2px;
  line-height: 1.25;
  padding: 0 2px;
}

.cell-user strong {
  color: var(--ink);
  font-size: 13px;
}

.cell-user span,
.cell-contact span:first-child {
  color: #3d4654;
  font-size: 12px;
}

.cell-contact .muted,
.cell-user + .muted {
  font-size: 11px;
}

.mono {
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.02em;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
}

.muted {
  color: var(--muted);
}

.amount {
  font-variant-numeric: tabular-nums;
  color: #dc2626;
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.01em;
}

.arrears-meta {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--muted);
  font-size: 11px;
}

.arrears-meta em {
  font-style: normal;
  color: #b45309;
  font-weight: 700;
}

.arrears-meta i {
  font-style: normal;
  opacity: 0.45;
}

.status-chip {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 52px;
  height: 22px;
  padding: 0 8px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 600;
  line-height: 1;
}

.status-chip--ACTIVE {
  background: #fef2f2;
  color: #dc2626;
}

.status-chip--RESTORED {
  background: #ecfdf5;
  color: #059669;
}

.status-chip--VOID {
  background: #f1f5f9;
  color: #64748b;
}

.row-actions {
  display: inline-flex;
  align-items: center;
  justify-content: flex-end;
  gap: 0;
  white-space: nowrap;
}

.pager {
  display: flex;
  justify-content: flex-end;
  margin-top: 4px;
  padding: 6px 8px 8px;
  border-top: 1px solid #f0f3f7;
}

.drawer-head {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding-right: 12px;
}

.drawer-head strong {
  color: var(--ink);
  font-size: 15px;
  font-weight: 700;
}

.drawer-head span {
  color: var(--muted);
  font-size: 12px;
  line-height: 1.35;
}

.drawer-form {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.form-block {
  padding: 10px 12px 4px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: #fff;
}

.form-block__label {
  margin-bottom: 6px;
  color: #6b7788;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.form-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0 10px;
}

.form-grid .span-2 {
  grid-column: 1 / -1;
}

.drawer-form :deep(.el-form-item) {
  margin-bottom: 10px;
}

.drawer-form :deep(.el-form-item__label) {
  margin-bottom: 3px !important;
  color: #5b6573;
  font-size: 12px;
  font-weight: 600;
  line-height: 1.2;
}

.drawer-form :deep(.el-input__wrapper),
.drawer-form :deep(.el-textarea__inner) {
  box-shadow: 0 0 0 1px #e2e8f0 inset;
  border-radius: 8px;
}

.drawer-form :deep(.el-input__wrapper:hover),
.drawer-form :deep(.el-textarea__inner:hover) {
  box-shadow: 0 0 0 1px #c9d4e3 inset;
}

.drawer-form :deep(.el-input-number) {
  width: 100%;
}

.mb-0 {
  margin-bottom: 6px !important;
}

.drawer-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

@media (max-width: 900px) {
  .shell__header,
  .filter-bar {
    flex-direction: column;
    align-items: stretch;
  }

  .filter-keyword {
    width: 100%;
  }
}
</style>

<style>
.arrears-drawer.el-drawer {
  --el-drawer-padding-primary: 0;
}

.arrears-drawer .el-drawer__header {
  margin-bottom: 0;
  padding: 14px 16px 12px;
  border-bottom: 1px solid #e8edf3;
  background: linear-gradient(180deg, #fff 0%, #f8fafc 100%);
}

.arrears-drawer .el-drawer__body {
  padding: 12px;
  background: #eef2f7;
}

.arrears-drawer .el-drawer__footer {
  padding: 10px 14px;
  border-top: 1px solid #e8edf3;
  background: #fff;
}
</style>

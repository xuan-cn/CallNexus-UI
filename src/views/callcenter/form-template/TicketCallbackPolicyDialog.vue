<template>
  <el-dialog
    v-model="visible"
    :title="`回访策略 · ${templateName}`"
    width="min(720px, 96vw)"
    append-to-body
    :close-on-click-modal="false"
    :close-on-press-escape="!saving"
    :show-close="!saving"
  >
    <div v-loading="loading" class="policy-body">
      <el-empty v-if="!loading && !policy" description="回访策略加载失败，请确认是否有权限" />
      <el-form v-else-if="policy" label-position="top">
        <el-form-item label="回访策略" required>
          <el-radio-group v-model="policy.mode" class="mode-group">
            <el-radio value="OFF" border>关闭</el-radio>
            <el-radio value="BOTH" border>开启（正式 + 简易共用）</el-radio>
          </el-radio-group>
          <div class="app-hint">
            {{ policy.mode === 'OFF' ? '关闭后不自动入队，仍可手工回访。' : '正式看分流；简易看办结后等待/有效期。' }}
          </div>
        </el-form-item>

        <template v-if="policy.mode !== 'OFF'">
          <el-form-item label="回访号码">
            <el-checkbox v-model="policy.allowInboundCaller">允许用原来电号码（简易）</el-checkbox>
          </el-form-item>

          <el-form-item label="外呼任务" required>
            <el-select
              v-model="policy.taskId"
              class="w-full"
              filterable
              clearable
              placeholder="选择自动外呼任务"
            >
              <el-option v-for="item in policy.tasks" :key="item.id" :label="taskOptionLabel(item)" :value="item.id" />
            </el-select>
            <el-alert
              v-if="!policy.tasks.length"
              class="mt-2"
              type="warning"
              :closable="false"
              title="暂无任务，请先在「自动外呼」创建智能体外呼任务。"
            />
          </el-form-item>

          <el-row :gutter="16">
            <el-col :xs="24" :sm="12">
              <el-form-item label="办结后等待（分钟）" required>
                <el-input-number v-model="policy.delayMinutes" :min="0" :max="10080" class="w-full" />
              </el-form-item>
            </el-col>
            <el-col :xs="24" :sm="12">
              <el-form-item label="办结后有效期" required>
                <div class="duration-field">
                  <el-input-number
                    v-model="expiryAmount"
                    :min="1"
                    :max="expiryAmountMax"
                    :precision="0"
                    class="duration-field__input"
                  />
                  <el-select v-model="expiryUnit" class="duration-field__unit">
                    <el-option label="分钟" value="minute" />
                    <el-option label="小时" value="hour" />
                    <el-option label="天" value="day" />
                  </el-select>
                </div>
                <div class="app-hint">={{ policy.expiryMinutes }} 分钟；仅简易单</div>
              </el-form-item>
            </el-col>
          </el-row>
        </template>
      </el-form>
    </div>
    <template #footer>
      <el-button :disabled="saving" @click="visible = false">取消</el-button>
      <el-button type="primary" :loading="saving" :disabled="!policy || loading" @click="save">保存回访策略</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { ElMessage } from 'element-plus';
import { getTicketCallbackPolicy, updateTicketCallbackPolicy } from '@/api/callcenter/form-template';
import type { TicketCallbackMode, TicketCallbackPolicy } from '@/api/callcenter/form-template/types';

const emit = defineEmits<{ saved: [] }>();

type DurationUnit = 'minute' | 'hour' | 'day';

const UNIT_MINUTES: Record<DurationUnit, number> = {
  minute: 1,
  hour: 60,
  day: 1440
};

const visible = ref(false);
const loading = ref(false);
const saving = ref(false);
const templateName = ref('');
const policy = ref<TicketCallbackPolicy>();
const expiryUnit = ref<DurationUnit>('day');
const expiryAmount = ref(1);
let templateId: string | number | undefined;
let loadVersion = 0;
let syncingExpiry = false;

/** 旧 MANUAL/AUTO 统一展示为 BOTH（正式+简易共用） */
const normalizeMode = (mode?: string): TicketCallbackMode => {
  const value = String(mode || '').toUpperCase();
  if (value === 'OFF') return 'OFF';
  if (value === 'BOTH' || value === 'MANUAL' || value === 'AUTO') return 'BOTH';
  return 'BOTH';
};

const preferExpiryUnit = (minutes: number): DurationUnit => {
  if (minutes >= 1440 && minutes % 1440 === 0) return 'day';
  if (minutes >= 60 && minutes % 60 === 0) return 'hour';
  return 'minute';
};

const clampExpiryMinutes = (minutes: number) => Math.min(43200, Math.max(1, Math.round(minutes)));

const applyExpiryFromUi = () => {
  if (!policy.value || syncingExpiry) return;
  const amount = Number(expiryAmount.value) || 1;
  policy.value.expiryMinutes = clampExpiryMinutes(amount * UNIT_MINUTES[expiryUnit.value]);
};

const syncExpiryUiFromMinutes = (minutes: number) => {
  syncingExpiry = true;
  const value = clampExpiryMinutes(minutes || 1440);
  const unit = preferExpiryUnit(value);
  expiryUnit.value = unit;
  expiryAmount.value = Math.max(1, Math.round(value / UNIT_MINUTES[unit]));
  if (policy.value) policy.value.expiryMinutes = value;
  nextTick(() => {
    syncingExpiry = false;
  });
};

const expiryAmountMax = computed(() => Math.floor(43200 / UNIT_MINUTES[expiryUnit.value]));

watch(expiryAmount, () => {
  if (syncingExpiry || !policy.value) return;
  applyExpiryFromUi();
});

watch(expiryUnit, (unit, prev) => {
  if (syncingExpiry || !policy.value || unit === prev) return;
  const minutes = policy.value.expiryMinutes || 1440;
  syncingExpiry = true;
  expiryAmount.value = Math.max(1, Math.round(minutes / UNIT_MINUTES[unit]));
  policy.value.expiryMinutes = clampExpiryMinutes(expiryAmount.value * UNIT_MINUTES[unit]);
  nextTick(() => {
    syncingExpiry = false;
  });
});

const taskStatusLabel: Record<string, string> = {
  DRAFT: '草稿',
  RUNNING: '运行中',
  PAUSED: '已暂停',
  COMPLETED: '已完成',
  STOPPED: '已停止'
};
const taskOptionLabel = (item: { id: string; name: string; status: string }) => {
  const status = taskStatusLabel[item.status] || item.status;
  return status ? `${item.name}（${status}）` : item.name;
};

const open = async (id: string | number, name: string) => {
  const version = ++loadVersion;
  templateId = id;
  templateName.value = name;
  policy.value = undefined;
  loading.value = true;
  visible.value = true;
  try {
    const { data } = await getTicketCallbackPolicy(id);
    if (version === loadVersion) {
      policy.value = {
        ...data,
        mode: normalizeMode(data.mode),
        taskId: data.tasks.some((task) => task.id === data.taskId) ? data.taskId : undefined,
        allowInboundCaller: data.allowInboundCaller === true,
        delayMinutes: data.delayMinutes ?? 30,
        expiryMinutes: data.expiryMinutes ?? 1440
      };
      syncExpiryUiFromMinutes(policy.value.expiryMinutes);
    }
  } catch (error: any) {
    if (version === loadVersion) {
      policy.value = undefined;
      ElMessage.error(error?.message || '加载回访策略失败，可能没有权限');
    }
  } finally {
    if (version === loadVersion) loading.value = false;
  }
};

const save = async () => {
  if (templateId == null || !policy.value || saving.value) return;
  const mode = normalizeMode(policy.value.mode);
  const { taskId, delayMinutes, expiryMinutes, allowInboundCaller } = policy.value;
  const enabled = mode !== 'OFF';
  if (enabled && !taskId) {
    ElMessage.warning('请选择自动外呼任务');
    return;
  }
  applyExpiryFromUi();
  const nextExpiry = policy.value.expiryMinutes;
  if (enabled && (!Number.isInteger(delayMinutes) || !Number.isInteger(nextExpiry) || nextExpiry <= delayMinutes)) {
    ElMessage.warning('请输入有效整数，且有效期必须大于等待时间');
    return;
  }
  saving.value = true;
  try {
    await updateTicketCallbackPolicy(templateId, {
      mode: enabled ? 'BOTH' : 'OFF',
      taskId: enabled ? taskId : undefined,
      delayMinutes: enabled ? delayMinutes : 30,
      expiryMinutes: enabled ? nextExpiry : 1440,
      allowInboundCaller: enabled && allowInboundCaller
    });
    ElMessage.success('已保存：正式与简易共用该外呼任务');
    visible.value = false;
    emit('saved');
  } finally {
    saving.value = false;
  }
};

defineExpose({ open });
</script>

<style scoped>
.policy-body {
  min-height: 160px;
}
.mode-group {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.mode-group :deep(.el-radio) {
  margin-right: 0;
}
.mode-card {
  margin: 4px 0 12px;
  padding: 12px 14px;
  border-radius: 8px;
  background: var(--el-fill-color-light);
  color: var(--el-text-color-regular);
  font-size: 13px;
  line-height: 1.55;
}
.mode-card strong {
  display: block;
  margin-bottom: 6px;
  color: var(--el-text-color-primary);
}
.mode-card ul {
  margin: 0;
  padding-left: 1.2em;
}
.mode-card li + li {
  margin-top: 4px;
}
.app-hint {
  margin-top: 6px;
  color: var(--el-text-color-secondary);
  font-size: 12px;
  line-height: 1.45;
}
.mt-2 {
  margin-top: 8px;
}
.mb-3 {
  margin-bottom: 12px;
}
.w-full {
  width: 100%;
}
.duration-field {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
}
.duration-field__input {
  flex: 1;
  min-width: 0;
}
.duration-field__unit {
  width: 88px;
  flex: none;
}
</style>

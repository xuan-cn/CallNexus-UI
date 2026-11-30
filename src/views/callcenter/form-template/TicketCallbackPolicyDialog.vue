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
        <el-alert
          class="mb-3"
          type="info"
          :closable="false"
          title="策略按工单模板生效：用本模板建单的工单会继承这里的回访规则。修改策略后，旧策略尚未拨出的自动回访会停止。"
        />

        <el-form-item label="回访方式" required>
          <el-radio-group v-model="policy.mode" class="mode-group">
            <el-radio value="OFF" border>关闭</el-radio>
            <el-radio value="MANUAL" border>仅手动</el-radio>
            <el-radio value="AUTO" border>办结后自动</el-radio>
          </el-radio-group>
        </el-form-item>

        <div class="mode-card">
          <template v-if="policy.mode === 'OFF'">
            <strong>关闭后</strong>
            <ul>
              <li>工单页「工单回访」不可加入外呼队列</li>
              <li>不会在办结后自动外呼</li>
              <li>仍可手工登记「回访分流 / 满意度」作记录</li>
            </ul>
          </template>
          <template v-else-if="policy.mode === 'MANUAL'">
            <strong>仅手动（当前）</strong>
            <ul>
              <li>坐席在工单页点「回访分流」选择：人工 /智能体 / 暂不</li>
              <li>再点「工单回访」核对号码，加入专用智能外呼任务（或人工外呼）</li>
              <li>回访结果可登记「满意度 / 客户意见」，供报表统计</li>
              <li>适合先跑通流程；需要自动补访时再改为「办结后自动」</li>
            </ul>
          </template>
          <template v-else>
            <strong>办结后自动（仍可手动补访）</strong>
            <ul>
              <li>工单状态变为已解决/关闭后，按下方等待时间进入自动回访队列</li>
              <li>必须绑定「专用智能外呼任务」（无普通名单）</li>
              <li>拨打时段、并发、重拨规则在该外呼任务里配</li>
              <li>坐席仍可在有效期内手动补访；超时未拨出则失效</li>
            </ul>
          </template>
        </div>

        <template v-if="policy.mode === 'AUTO'">
          <el-divider content-position="left">自动回访参数</el-divider>

          <el-form-item label="回访号码来源">
            <el-checkbox v-model="policy.allowInboundCaller">允许使用原来电号码回访</el-checkbox>
            <div class="app-hint w-full">仅对关联了呼入记录的工单生效；号码仍需在工单中核对确认，不会未确认就拨打。</div>
          </el-form-item>

          <el-form-item label="专用回访任务" required>
            <el-select
              v-model="policy.taskId"
              class="w-full"
              filterable
              clearable
              placeholder="请选择专用智能体外呼任务"
            >
              <el-option v-for="item in policy.tasks" :key="item.id" :label="item.name" :value="item.id" />
            </el-select>
            <el-alert
              v-if="!policy.tasks.length"
              class="mt-2"
              type="warning"
              :closable="false"
              title="当前没有可用的专用回访任务。请先在「自动外呼」创建智能外呼任务（不含普通名单），并绑定已发布的回访话术流程。"
            />
            <div v-else class="app-hint">拨打时段、并发、频率和重拨规则在自动外呼任务中配置。</div>
          </el-form-item>

          <el-row :gutter="16">
            <el-col :xs="24" :sm="12">
              <el-form-item label="办结后等待（分钟）" required>
                <el-input-number v-model="policy.delayMinutes" :min="0" :max="10080" class="w-full" />
                <div class="app-hint">办结后先等待再入队，避免刚挂断就回拨。</div>
              </el-form-item>
            </el-col>
            <el-col :xs="24" :sm="12">
              <el-form-item label="办结后有效期（分钟）" required>
                <el-input-number v-model="policy.expiryMinutes" :min="1" :max="43200" class="w-full" />
                <div class="app-hint">须大于等待时间；逾期未拨出则不再自动回访。</div>
              </el-form-item>
            </el-col>
          </el-row>
        </template>

        <el-alert
          v-else-if="policy.mode === 'MANUAL'"
          class="mt-2"
          type="warning"
          :closable="false"
          title="若要自动拨打，请改选「办结后自动」，并配置专用回访任务与等待/有效期。"
        />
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
import type { TicketCallbackPolicy } from '@/api/callcenter/form-template/types';

const visible = ref(false);
const loading = ref(false);
const saving = ref(false);
const templateName = ref('');
const policy = ref<TicketCallbackPolicy>();
let templateId: string | number | undefined;
let loadVersion = 0;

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
        taskId: data.tasks.some((task) => task.id === data.taskId) ? data.taskId : undefined,
        allowInboundCaller: data.allowInboundCaller === true,
        delayMinutes: data.delayMinutes ?? 30,
        expiryMinutes: data.expiryMinutes ?? 1440
      };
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
  const { mode, taskId, delayMinutes, expiryMinutes, allowInboundCaller } = policy.value;
  const automatic = mode === 'AUTO';
  if (automatic && !taskId) {
    ElMessage.warning('请选择可用的专用回访任务');
    return;
  }
  if (automatic && (!Number.isInteger(delayMinutes) || !Number.isInteger(expiryMinutes) || expiryMinutes <= delayMinutes)) {
    ElMessage.warning('请输入整数分钟，且有效期必须大于等待时间');
    return;
  }
  saving.value = true;
  try {
    await updateTicketCallbackPolicy(templateId, {
      mode,
      taskId: automatic ? taskId : undefined,
      delayMinutes: automatic ? delayMinutes : 30,
      expiryMinutes: automatic ? expiryMinutes : 1440,
      allowInboundCaller: automatic && allowInboundCaller
    });
    ElMessage.success('已保存模板回访策略');
    visible.value = false;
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
</style>

<template>
  <el-drawer v-model="visible" title="智能体回访" size="min(720px, 100%)" append-to-body class="ticket-callback-drawer">
    <div v-if="callbackMode" class="drawer-meta">
      <span class="drawer-meta__label">模板外呼策略</span>
      <el-tag size="small" effect="plain" type="info">{{ modeLabels[callbackMode] }}</el-tag>
      <span class="app-hint">表单模板中配置；与工单「人工/智能体」分流不同</span>
    </div>

    <!-- 自动回访：简易单登记号码后等调度；正式单也可在此确认号码 -->
    <section v-if="isAutoEnqueueMode" class="panel">
      <div class="panel__title">
        <strong>自动回访</strong>
        <el-tag size="small" effect="light" :type="options?.confirmedPhone ? 'success' : 'warning'">
          {{ options?.confirmedPhone ? '已登记号码' : '待确认号码' }}
        </el-tag>
      </div>
      <p class="app-hint panel__hint">
        简易单：办结后登记号码，按等待/有效期由调度入队。正式单智能体回访一般为分流后即时入队。
      </p>
      <el-form label-position="top">
        <el-form-item label="回访号码">
          <el-select v-model="automaticPhone" class="w-full" placeholder="请选择已向客户核实的回访号码">
            <el-option
              v-for="item in options?.automaticPhones || []"
              :key="item.phone"
              :label="`${item.phone} · ${item.source}`"
              :value="item.phone"
            />
          </el-select>
        </el-form-item>
        <p class="app-hint">
          {{ automaticPhoneHint }}
          <span v-if="!options?.automaticPhones?.length">
            {{ options?.allowInboundCaller ? '没有可用的原来电号码。' : '' }}请在工单中填写「回访联系电话」或「回访电话」。
          </span>
        </p>
        <div class="panel__actions">
          <el-button
            type="primary"
            plain
            :loading="savingContact"
            :disabled="!automaticPhone || automaticPhone === options?.confirmedPhone"
            @click="saveContact(true)"
          >
            确认用于自动回访
          </el-button>
          <el-button v-if="options?.confirmedPhone" :loading="savingContact" @click="saveContact(false)">撤销确认</el-button>
        </div>
      </el-form>
    </section>

    <!-- 手动补入队：折叠，避免和自动区号码重复抢视线 -->
    <section v-if="options && options.mode !== 'OFF'" class="panel panel--muted">
      <div class="panel__title panel__title--toggle" @click="manualOpen = !manualOpen">
        <strong>手动加入回访队列</strong>
        <span class="app-hint">{{ manualOpen ? '收起' : '展开（补呼/重呼）' }}</span>
      </div>
      <el-form v-show="manualOpen" v-loading="loading" label-position="top" class="mt-2">
        <el-form-item label="拨打号码">
          <el-select v-model="phone" class="w-full" placeholder="请选择并核对回访号码" @change="confirmed = false">
            <el-option
              v-for="item in options?.phones || []"
              :key="item.phone"
              :label="`${item.phone} · ${item.source}`"
              :value="item.phone"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="回访任务">
          <el-select v-model="taskId" class="w-full" filterable placeholder="请选择专用智能外呼任务">
            <el-option v-for="item in options?.tasks || []" :key="item.id" :label="item.name" :value="item.id" />
          </el-select>
        </el-form-item>
        <p v-if="!options.phones.length" class="app-hint">没有有效的工单或关联号码，暂不能发起。</p>
        <p v-if="!options.tasks.length" class="app-hint">请先配置并启用专用智能外呼任务，绑定已发布的回访流程。</p>
        <el-checkbox v-model="confirmed" :disabled="!phone">已核对该号码可用于本工单回访</el-checkbox>
        <div class="panel__actions">
          <el-button type="primary" :loading="submitting" :disabled="!confirmed || !phone || !taskId" @click="submit">
            加入回访队列
          </el-button>
        </div>
      </el-form>
    </section>

    <div class="history-head">
      <strong>回访记录</strong>
      <el-button link type="primary" :loading="loading" @click="reloadHistory">刷新</el-button>
    </div>
    <el-table v-if="history.length" :data="history" empty-text="暂无回访记录" size="small">
      <el-table-column label="时间" width="160">
        <template #default="{ row }">{{ formatCallbackTime(row.createdAt) }}</template>
      </el-table-column>
      <el-table-column label="号码" prop="phone" width="125" />
      <el-table-column label="发起方式" width="80">
        <template #default="{ row }">{{ row.automatic ? '自动' : '手动' }}</template>
      </el-table-column>
      <el-table-column label="状态" width="95">
        <template #default="{ row }">{{ statusLabels[row.status] || row.status }}</template>
      </el-table-column>
      <el-table-column label="回访结果" min-width="130">
        <template #default="{ row }">
          <el-tag v-if="['TICKET_DISSATISFIED', 'TICKET_UNRESOLVED'].includes(row.resultCode)" type="danger">
            {{ resultLabels[row.resultCode] }}
          </el-tag>
          <span v-else>{{ resultLabels[row.resultCode] || (row.resultCode ? '其他结果' : '未记录') }}</span>
        </template>
      </el-table-column>
      <el-table-column label="拨打次数" prop="attemptCount" width="85" />
      <el-table-column label="关联通话编号" prop="businessCallId" min-width="120" show-overflow-tooltip />
      <el-table-column label="说明" min-width="120" show-overflow-tooltip>
        <template #default="{ row }">{{ formatCallbackRemark(row.remark) }}</template>
      </el-table-column>
    </el-table>
    <div v-else class="history-empty">
      <p>暂无拨打记录</p>
      <span class="app-hint">已登记号码的简易单，过等待时间后由调度入队，此处才会出现记录。</span>
    </div>
  </el-drawer>
</template>

<script setup lang="ts">
import request from '@/utils/request';
import { checkPermi } from '@/utils/permission';
import { ElMessage } from 'element-plus';
import type { TicketCallbackMode } from '@/api/callcenter/form-template/types';

type Id = string | number;
type Phone = { phone: string; source: string };
type Task = { id: string; name: string; status: string };
type Options = {
  phones: Phone[];
  tasks: Task[];
  automaticPhones: Phone[];
  confirmedPhone?: string;
  mode: TicketCallbackMode;
  allowInboundCaller: boolean;
};
type History = {
  id: Id;
  phone: string;
  status: string;
  resultCode?: string;
  businessCallId?: string;
  attemptCount: number;
  remark?: string;
  automatic: boolean;
  createdAt?: string;
};

const visible = ref(false);
const loading = ref(false);
const submitting = ref(false);
const canExecute = checkPermi(['callcenter:auto-outbound-task:execute']);
const ticketId = ref<Id>();
const options = ref<Options>();
const history = ref<History[]>([]);
const phone = ref<string>();
const taskId = ref<string>();
const confirmed = ref(false);
const manualOpen = ref(false);
const readOnlyMode = ref<TicketCallbackMode>();
const callbackMode = computed(() => options.value?.mode ?? readOnlyMode.value);
const modeLabels: Record<TicketCallbackMode, string> = {
  OFF: '关闭',
  MANUAL: '坐席分流（旧）',
  AUTO: '办结后自动补访（旧）',
  BOTH: '正式 · 简易共用'
};
const isAutoEnqueueMode = computed(() => {
  const mode = callbackMode.value;
  return mode === 'AUTO' || mode === 'BOTH';
});
const automaticPhone = ref<string>();
const automaticPhoneHint = computed(() => {
  const number = options.value?.confirmedPhone;
  if (!number) return '尚未确认，调度不会自动拨打。';
  return options.value?.automaticPhones.some((item) => item.phone === number)
    ? `当前已确认：${number}`
    : `此前确认的号码 ${number} 已不可用，不会自动拨打。`;
});
const savingContact = ref(false);
const root = (id: Id) => `/api/v1/tickets/${id}/callbacks`;
const statusLabels: Record<string, string> = {
  PENDING: '待拨',
  SCHEDULED: '已调度',
  CLAIMED: '准备拨打',
  DIALING: '拨打中',
  RETRY: '等待重拨',
  COMPLETED: '已结束',
  BLOCKED: '已拦截',
  FAILED: '失败',
  CANCELLED: '已取消',
  SKIPPED: '未拨打'
};
const resultLabels: Record<string, string> = {
  TICKET_SATISFIED: '已解决、满意',
  TICKET_ACCEPTABLE: '已解决、基本满意',
  TICKET_DISSATISFIED: '已解决、不满意',
  TICKET_UNRESOLVED: '未解决',
  TICKET_UNCLEAR: '待确认',
  TICKET_DECLINED: '拒绝评价',
  NO_ANSWER: '未接通',
  BUSY: '忙线',
  DO_NOT_CALL: '拒绝联系',
  CONNECTED: '已接通，未记录评价',
  FAILED: '呼叫失败',
  OTHER: '其他结果',
  NO_INPUT: '无回答',
  ASR_UNRECOGNIZED: '未识别',
  PENDING_REVIEW: '待确认',
  WORKFLOW_FAILED: '流程失败'
};

const formatCallbackRemark = (remark?: string) => {
  const text = String(remark || '').trim();
  if (!text) return '-';
  return text
    .replace(/[，,；;]?\s*(?:业务)?通话\s*ID\s*[=：:]\s*[A-Za-z0-9_-]+/gi, '')
    .replace(/\bTICKET_SATISFIED\b/g, '已解决、满意')
    .replace(/\bTICKET_DISSATISFIED\b/g, '已解决、不满意')
    .replace(/\bTICKET_UNRESOLVED\b/g, '未解决')
    .replace(/\bNO_ANSWER\b/g, '未接通')
    .replace(/\bFAILED\b/g, '呼叫失败')
    .replace(/\bPENDING\b/g, '待拨')
    .replace(/\bCOMPLETED\b/g, '已结束')
    .replace(/[，,；;]\s*$/g, '')
    .trim() || '-';
};

const formatCallbackTime = (value?: string) => {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
};

const reloadHistory = async () => {
  const id = ticketId.value;
  if (id == null) return;
  loading.value = true;
  try {
    const response = await request<History[]>({ url: root(id), method: 'get' });
    if (ticketId.value === id) history.value = response.data || [];
  } finally {
    loading.value = false;
  }
};

const open = async (id: Id, _resolved = true) => {
  ticketId.value = id;
  history.value = [];
  options.value = undefined;
  phone.value = undefined;
  taskId.value = undefined;
  confirmed.value = false;
  manualOpen.value = false;
  readOnlyMode.value = undefined;
  automaticPhone.value = undefined;
  visible.value = true;
  await Promise.all([reloadHistory(), canExecute ? reloadOptions(id) : loadMode(id)]);
};

const reloadOptions = async (id: Id) => {
  if (!canExecute) return;
  const response = await request<Options>({ url: `${root(id)}/options`, method: 'get' });
  if (ticketId.value === id) {
    options.value = response.data;
    phone.value ??= response.data?.phones[0]?.phone;
    automaticPhone.value = response.data?.automaticPhones.find((item) => item.phone === response.data?.confirmedPhone)?.phone
      ?? response.data?.automaticPhones[0]?.phone;
  }
};

const loadMode = async (id: Id) => {
  const { data } = await request<{ mode: TicketCallbackMode }>({ url: `${root(id)}/mode`, method: 'get' });
  if (ticketId.value === id) readOnlyMode.value = data?.mode;
};

const saveContact = async (nextConfirmed: boolean) => {
  const id = ticketId.value;
  if (id == null || (nextConfirmed && !automaticPhone.value)) return;
  savingContact.value = true;
  try {
    await request({
      url: `${root(id)}/contact`,
      method: 'put',
      data: { phone: automaticPhone.value, confirmed: nextConfirmed }
    });
    ElMessage.success(nextConfirmed ? '已确认工单回访号码' : '已撤销回访号码确认');
    await reloadOptions(id);
  } finally {
    savingContact.value = false;
  }
};

const submit = async () => {
  const id = ticketId.value;
  if (id == null || !confirmed.value || !phone.value || !taskId.value || submitting.value) return;
  submitting.value = true;
  try {
    await request({
      url: root(id),
      method: 'post',
      data: { taskId: taskId.value, phone: phone.value, confirmed: true }
    });
    confirmed.value = false;
    ElMessage.success('已加入回访队列，将按外呼任务时段拨打');
    await reloadHistory();
  } finally {
    submitting.value = false;
  }
};

defineExpose({ open });
</script>

<style scoped lang="scss">
.drawer-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 14px;
  padding-bottom: 12px;
  border-bottom: 1px solid #e8eef3;
}

.drawer-meta__label {
  color: #334155;
  font-weight: 600;
  font-size: 13px;
}

.panel {
  margin-bottom: 14px;
  padding: 12px 14px;
  border: 1px solid #e8eef3;
  border-radius: 10px;
  background: #fff;
}

.panel--muted {
  background: #f8fafc;
}

.panel__title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 6px;
}

.panel__title--toggle {
  cursor: pointer;
  margin-bottom: 0;
  user-select: none;
}

.panel__hint {
  margin: 0 0 10px;
}

.panel__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 8px;
}

.history-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 8px 0 10px;
}

.history-empty {
  padding: 28px 12px;
  border: 1px dashed #dbe3ec;
  border-radius: 10px;
  text-align: center;
  color: #64748b;

  p {
    margin: 0 0 6px;
    font-size: 14px;
    font-weight: 600;
    color: #475569;
  }
}

.app-hint {
  color: #909399;
  font-size: 12px;
  line-height: 1.45;
}

.mt-2 {
  margin-top: 8px;
}

.w-full {
  width: 100%;
}
</style>

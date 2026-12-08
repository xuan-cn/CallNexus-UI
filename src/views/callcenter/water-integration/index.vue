<template>
  <div class="app-container">
    <el-card shadow="never">
      <template #header>
        <div class="page-header">
          <div>
            <div class="page-title">供水对接配置</div>
          </div>
          <div class="header-actions">
            <el-button @click="reload">刷新</el-button>
            <el-button @click="resetConfig">恢复默认</el-button>
            <el-button type="primary" :loading="saving" @click="save">保存配置</el-button>
          </div>
        </div>
      </template>

      <el-alert
        :type="form.mode === 'MOCK' ? 'warning' : 'success'"
        :closable="false"
        show-icon
        class="mb-4"
        :title="form.mode === 'MOCK' ? '模拟模式' : '正式对接'"
      />

      <el-form label-position="top" class="config-form">
        <el-row :gutter="16">
          <el-col :xs="24" :md="8">
            <el-form-item label="运行模式" required>
              <el-radio-group v-model="form.mode">
                <el-radio-button value="MOCK">模拟</el-radio-button>
                <el-radio-button value="REAL">正式</el-radio-button>
              </el-radio-group>
            </el-form-item>
          </el-col>
          <el-col :xs="24" :md="8">
            <el-form-item label="超时（毫秒）" required>
              <el-input-number v-model="form.timeoutMs" :min="1000" :max="60000" :step="500" style="width: 100%" />
            </el-form-item>
          </el-col>
          <el-col :xs="24" :md="8">
            <el-form-item label="鉴权方式">
              <el-select v-model="form.authType" style="width: 100%">
                <el-option label="无" value="NONE" />
                <el-option label="Bearer Token" value="BEARER" />
                <el-option label="API Key" value="API_KEY" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="24">
            <el-form-item label="客户网关 Base URL" required>
              <el-input v-model="form.baseUrl" placeholder="https://customer-api.example.com/api" />
            </el-form-item>
          </el-col>
          <el-col :xs="24" :md="12">
            <el-form-item label="调用客户鉴权密钥">
              <el-input
                v-model="form.authSecret"
                type="password"
                show-password
                placeholder="正式模式填写；模拟模式可留空"
                autocomplete="new-password"
              />
            </el-form-item>
          </el-col>
          <el-col :xs="24" :md="12">
            <el-form-item label="客户回调验签密钥">
              <el-input
                v-model="form.callbackSecret"
                type="password"
                show-password
                placeholder="客户回调平台时校验用"
                autocomplete="new-password"
              />
            </el-form-item>
          </el-col>
        </el-row>
      </el-form>

      <div class="section-title">强制转人工规则（12345 / 媒体）</div>
      <el-alert
        class="mb-3"
        type="info"
        :closable="false"
        show-icon
        title="匹配到来电主叫或被叫后，弹屏会标记为强制人工来源。真正绕过智能客服，还需在「呼入路由」把对应 DID/号码指到人工队列。"
      />
      <el-table :data="form.forceHumanRules" border class="mb-4">
        <el-table-column label="启用" width="80" align="center">
          <template #default="{ row }">
            <el-switch v-model="row.enabled" />
          </template>
        </el-table-column>
        <el-table-column label="匹配字段" width="120">
          <template #default="{ row }">
            <el-select v-model="row.matchField" style="width: 100%">
              <el-option label="主叫/被叫" value="ANY" />
              <el-option label="主叫" value="CALLER" />
              <el-option label="被叫" value="CALLED" />
            </el-select>
          </template>
        </el-table-column>
        <el-table-column label="匹配内容" min-width="180">
          <template #default="{ row }">
            <el-input v-model="row.pattern" placeholder="12345 或 regex:媒体" />
          </template>
        </el-table-column>
        <el-table-column label="来源类型" width="140">
          <template #default="{ row }">
            <el-select v-model="row.callSource" style="width: 100%">
              <el-option label="12345转办" value="GOV_12345" />
              <el-option label="媒体来电" value="MEDIA" />
              <el-option label="部门反馈" value="DEPT" />
              <el-option label="用户来电" value="USER" />
            </el-select>
          </template>
        </el-table-column>
        <el-table-column label="显示名称" width="140">
          <template #default="{ row }">
            <el-input v-model="row.label" />
          </template>
        </el-table-column>
        <el-table-column label="提示" min-width="220">
          <template #default="{ row }">
            <el-input v-model="row.hint" />
          </template>
        </el-table-column>
        <el-table-column label="操作" width="90" fixed="right">
          <template #default="{ $index }">
            <el-button link type="danger" @click="form.forceHumanRules?.splice($index, 1)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
      <div class="mb-4">
        <el-button plain @click="addForceRule">新增规则</el-button>
      </div>

      <div class="section-title">接口清单与试调</div>
      <el-alert
        class="mb-3"
        type="info"
        :closable="false"
        show-icon
        title="「计划停水地图」的路径请填二级天地图画范围页完整 URL，停水管理页会 iframe 嵌入并通过 postMessage 接收范围。"
      />
      <el-table :data="form.endpoints" row-key="key" border>
        <el-table-column label="启用" width="80" align="center">
          <template #default="{ row }">
            <el-switch v-model="row.enabled" />
          </template>
        </el-table-column>
        <el-table-column prop="name" label="接口" min-width="150" />
        <el-table-column prop="direction" label="方向" width="120" />
        <el-table-column label="路径" min-width="200">
          <template #default="{ row }">
            <el-input v-model="row.path" />
          </template>
        </el-table-column>
        <el-table-column label="试调" width="120" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openProbe(row)">试调</el-button>
          </template>
        </el-table-column>
      </el-table>

      <div v-if="lastProbe" class="probe-result" :class="{ ok: lastProbe.ok, bad: !lastProbe.ok }">
        <div class="probe-head">
          <strong>{{ lastProbe.ok ? '试调成功' : '试调失败' }}</strong>
          <span>{{ lastProbe.apiKey }} · {{ lastProbe.mode }} · {{ lastProbe.elapsedMs }}ms</span>
        </div>
        <div>{{ lastProbe.message }}</div>
        <div v-if="lastProbe.request" class="probe-block">
          <div class="probe-label">请求参数</div>
          <pre>{{ formatSample(lastProbe.request) }}</pre>
        </div>
        <div v-if="lastProbe.sample" class="probe-block">
          <div class="probe-label">返回结果</div>
          <pre>{{ formatSample(lastProbe.sample) }}</pre>
        </div>
      </div>

      <p v-if="form.updatedAt" class="updated-at">最近保存：{{ form.updatedAt }}</p>
    </el-card>

    <el-dialog v-model="probeVisible" :title="`试调 · ${probeTitle}`" width="640px" destroy-on-close>
      <el-alert
        v-if="!probeFields.length"
        type="info"
        :closable="false"
        show-icon
        title="该接口无需入参，将直接请求。"
        class="mb-3"
      />
      <el-alert
        v-else
        type="success"
        :closable="false"
        show-icon
        title="可修改入参后发送"
        class="mb-3"
      />
      <el-form v-if="probeFields.length" label-position="top">
        <el-form-item v-for="field in probeFields" :key="field.key" :label="field.label" :required="field.required">
          <el-input
            v-model="probeParams[field.key]"
            :placeholder="field.placeholder || field.label"
            clearable
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="probeVisible = false">取消</el-button>
        <el-button @click="fillProbeDefaults">恢复默认入参</el-button>
        <el-button type="primary" :loading="!!probingKey" @click="runProbe">发送试调</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import {
  getWaterIntegrationConfig,
  probeWaterApi,
  resetWaterIntegrationConfig,
  updateWaterIntegrationConfig,
  createDefaultWaterConfig,
  DEFAULT_FORCE_HUMAN_RULES,
  type WaterApiKey,
  type WaterEndpointConfig,
  type WaterIntegrationConfig,
  type WaterProbeResult
} from '@/api/callcenter/water-integration';

interface ProbeField {
  key: string;
  label: string;
  placeholder?: string;
  required?: boolean;
}

const { proxy } = getCurrentInstance() as ComponentInternalInstance;
const form = reactive<WaterIntegrationConfig>(createDefaultForm());
const saving = ref(false);
const probingKey = ref<WaterApiKey>();
const lastProbe = ref<WaterProbeResult>();
const probeVisible = ref(false);
const probeApiKey = ref<WaterApiKey>('accountByPhone');
const probeTitle = ref('');
const probeParams = ref<Record<string, string>>({});

const PROBE_SCHEMAS: Record<WaterApiKey, ProbeField[]> = {
  accountByPhone: [{ key: 'phone', label: '手机号', placeholder: '13909710001', required: true }],
  accountProfile: [{ key: 'accountNo', label: '户号', placeholder: '0101028831', required: true }],
  billing: [
    { key: 'accountNo', label: '户号', placeholder: '0101028831', required: true },
    { key: 'channel', label: '渠道', placeholder: 'CALLCENTER' }
  ],
  outage: [{ key: 'accountNo', label: '户号', placeholder: '0101028831', required: true }],
  outageMap: [],
  departments: [],
  departmentSuggest: [
    { key: 'bizCategory', label: '业务类别', placeholder: '业务报修', required: true },
    { key: 'bizTopic', label: '二级主题', placeholder: '管道故障', required: true },
    { key: 'address', label: '地址', placeholder: '城东区朝阳西路慢车道' },
    { key: 'district', label: '片区', placeholder: '城东区' },
    { key: 'accountNo', label: '户号', placeholder: '0101028831' },
    { key: 'urgency', label: '紧急程度', placeholder: '紧急' },
    { key: 'issueDescription', label: '问题描述', placeholder: '管道冒水约两小时', required: true },
    { key: 'summary', label: '会话小结', placeholder: '可选' }
  ],
  ticketPush: [
    { key: 'ticketNo', label: '平台工单号', placeholder: '自动生成可改' },
    { key: 'callerNumber', label: '来电号码', placeholder: '13909710001', required: true },
    { key: 'accountNo', label: '户号', placeholder: '0101028831' },
    { key: 'address', label: '地址', placeholder: '城东区五四大街12号' },
    { key: 'contactName', label: '联系人', placeholder: '可选' },
    { key: 'bizCategory', label: '业务类别', placeholder: '业务报修' },
    { key: 'bizTopic', label: '业务主题', placeholder: '管道故障' },
    { key: 'issueDescription', label: '问题描述', placeholder: '配置页连通性试推送', required: true },
    { key: 'urgency', label: '紧急程度', placeholder: '普通' },
    { key: 'suggestedDeptCode', label: '转办部门编码', placeholder: 'D220', required: true },
    { key: 'suggestedDeptName', label: '转办部门名称', placeholder: '管网管理部' },
    { key: 'recordingUrl', label: '录音地址', placeholder: '可选' }
  ],
  ticketUrge: [
    { key: 'ticketNo', label: '平台工单号', placeholder: 'DEMO0001', required: true },
    { key: 'externalTicketNo', label: '二级工单号', placeholder: 'W2-DEMO0001' },
    { key: 'callerNumber', label: '再来电号码', placeholder: '13909710001' },
    { key: 'content', label: '催办说明', placeholder: '用户催进度', required: true }
  ],
  ticketResend: [
    { key: 'ticketNo', label: '平台工单号', placeholder: 'DEMO0001', required: true },
    { key: 'externalTicketNo', label: '二级工单号', placeholder: 'W2-DEMO0001' },
    { key: 'callerNumber', label: '再来电号码', placeholder: '13909710001' },
    { key: 'suggestedDeptName', label: '建议处置单位', placeholder: '管网管理部' },
    { key: 'suggestedDeptCode', label: '单位编码', placeholder: 'D220' },
    { key: 'content', label: '重发说明', placeholder: '办理不正确补充', required: true }
  ],
  ticketTerminate: [
    { key: 'ticketNo', label: '平台工单号', placeholder: 'DEMO0001', required: true },
    { key: 'externalTicketNo', label: '二级工单号', placeholder: 'W2-DEMO0001' },
    { key: 'callerNumber', label: '再来电号码', placeholder: '13909710001' },
    { key: 'content', label: '终止原因', placeholder: '用户明确不需要处理', required: true }
  ],
  ticketFollow: [
    { key: 'ticketNo', label: '平台工单号', placeholder: 'DEMO0001', required: true },
    { key: 'externalTicketNo', label: '二级工单号', placeholder: 'W2-DEMO0001' },
    { key: 'callerNumber', label: '再来电号码', placeholder: '13909710001' },
    { key: 'bizCategory', label: '诉求类别', placeholder: '业务咨询' },
    { key: 'bizTopic', label: '诉求主题', placeholder: '停水信息查询' },
    { key: 'district', label: '片区', placeholder: '城东区' },
    { key: 'content', label: '新诉求内容', placeholder: '补充新诉求', required: true }
  ],
  ticketCallback: [
    { key: 'ticketNo', label: '平台工单号', placeholder: 'DEMO0001', required: true },
    { key: 'externalTicketNo', label: '外部工单号', placeholder: 'W2-DEMO0001', required: true },
    { key: 'status', label: '状态', placeholder: '已签收', required: true },
    { key: 'signDept', label: '签收部门', placeholder: '管网管理部' },
    { key: 'signPerson', label: '签收人', placeholder: '试调员' },
    { key: 'signTime', label: '签收时间', placeholder: 'yyyy-MM-dd HH:mm:ss' },
    { key: 'handleResult', label: '处理结果', placeholder: '现场已修复' },
    { key: 'attachments', label: '办理附件', placeholder: 'https://a.jpg,https://b.jpg 或 JSON 数组' }
  ],
  ticketStatus: [
    { key: 'ticketNo', label: '平台工单号', placeholder: 'DEMO0001', required: true },
    { key: 'externalTicketNo', label: '外部工单号', placeholder: '可选' }
  ]
};

const PROBE_DEFAULTS: Record<WaterApiKey, Record<string, string>> = {
  accountByPhone: { phone: '13909710001' },
  accountProfile: { accountNo: '0101028831' },
  billing: { accountNo: '0101028831', channel: 'CALLCENTER' },
  outage: { accountNo: '0101028831' },
  outageMap: {},
  departments: {},
  departmentSuggest: {
    bizCategory: '业务报修',
    bizTopic: '管道故障',
    address: '城东区朝阳西路慢车道',
    district: '城东区',
    accountNo: '0101028831',
    urgency: '紧急',
    issueDescription: '管道冒水约两小时',
    summary: ''
  },
  ticketPush: {
    ticketNo: '',
    callerNumber: '13909710001',
    accountNo: '0101028831',
    address: '城东区五四大街12号',
    contactName: '',
    bizCategory: '业务报修',
    bizTopic: '管道故障',
    issueDescription: '配置页连通性试推送',
    urgency: '普通',
    suggestedDeptCode: 'D220',
    suggestedDeptName: '管网管理部',
    recordingUrl: ''
  },
  ticketUrge: {
    ticketNo: 'DEMO0001',
    externalTicketNo: 'W2-DEMO0001',
    callerNumber: '13909710001',
    content: '用户催进度'
  },
  ticketResend: {
    ticketNo: 'DEMO0001',
    externalTicketNo: 'W2-DEMO0001',
    callerNumber: '13909710001',
    suggestedDeptName: '管网管理部',
    suggestedDeptCode: 'D220',
    content: '办理不正确，补充说明'
  },
  ticketTerminate: {
    ticketNo: 'DEMO0001',
    externalTicketNo: 'W2-DEMO0001',
    callerNumber: '13909710001',
    content: '用户明确不需要再处理'
  },
  ticketFollow: {
    ticketNo: 'DEMO0001',
    externalTicketNo: 'W2-DEMO0001',
    callerNumber: '13909710001',
    bizCategory: '业务咨询',
    bizTopic: '停水信息查询',
    district: '城东区',
    content: '再来电补充新诉求'
  },
  ticketCallback: {
    ticketNo: 'DEMO0001',
    externalTicketNo: 'W2-DEMO0001',
    status: '已签收',
    signDept: '管网管理部',
    signPerson: '试调员',
    signTime: ''
  },
  ticketStatus: { ticketNo: 'DEMO0001', externalTicketNo: '' }
};

const probeFields = computed(() => PROBE_SCHEMAS[probeApiKey.value] || []);

function createDefaultForm(): WaterIntegrationConfig {
  return {
    ...createDefaultWaterConfig(),
    endpoints: [],
    forceHumanRules: DEFAULT_FORCE_HUMAN_RULES.map((item) => ({ ...item }))
  };
}

const addForceRule = () => {
  if (!form.forceHumanRules) form.forceHumanRules = [];
  form.forceHumanRules.push({
    enabled: true,
    matchField: 'ANY',
    pattern: '',
    callSource: 'GOV_12345',
    label: '12345转办',
    hint: ''
  });
};

const buildDefaultParams = (key: WaterApiKey): Record<string, string> => {
  const defaults = { ...(PROBE_DEFAULTS[key] || {}) };
  // 保证 schema 里每个字段都有键，避免输入框空白
  for (const field of PROBE_SCHEMAS[key] || []) {
    if (defaults[field.key] === undefined) {
      defaults[field.key] = field.placeholder && field.placeholder !== '可选' ? field.placeholder : '';
    }
  }
  if (key === 'ticketPush') {
    defaults.ticketNo = `PROBE${Date.now().toString().slice(-8)}`;
  }
  if (key === 'ticketCallback') {
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    defaults.signTime = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
  }
  return defaults;
};

const openProbe = (row: WaterEndpointConfig) => {
  probeApiKey.value = row.key;
  probeTitle.value = row.name;
  probeParams.value = buildDefaultParams(row.key);
  probeVisible.value = true;
};

const fillProbeDefaults = () => {
  probeParams.value = buildDefaultParams(probeApiKey.value);
};

const reload = async () => {
  Object.assign(form, await getWaterIntegrationConfig());
  lastProbe.value = undefined;
};

const save = async () => {
  if (form.mode === 'REAL' && !form.baseUrl.trim()) {
    proxy?.$modal.msgError('正式模式请填写客户网关 Base URL');
    return;
  }
  saving.value = true;
  try {
    const saved = await updateWaterIntegrationConfig({ ...form, endpoints: form.endpoints.map((item) => ({ ...item })) });
    Object.assign(form, saved);
    proxy?.$modal.msgSuccess('供水对接配置已保存到后端');
  } finally {
    saving.value = false;
  }
};

const resetConfig = async () => {
  await proxy?.$modal.confirm('确认恢复默认配置？当前填写将丢失。');
  Object.assign(form, await resetWaterIntegrationConfig());
  lastProbe.value = undefined;
  proxy?.$modal.msgSuccess('已恢复默认');
};

const runProbe = async () => {
  const key = probeApiKey.value;
  const required = (PROBE_SCHEMAS[key] || []).filter((item) => item.required);
  for (const field of required) {
    if (!String(probeParams.value[field.key] || '').trim()) {
      proxy?.$modal.msgError(`请填写：${field.label}`);
      return;
    }
  }
  probingKey.value = key;
  try {
    await updateWaterIntegrationConfig({ ...form, endpoints: form.endpoints.map((item) => ({ ...item })) });
    const params: Record<string, unknown> = {};
    Object.entries(probeParams.value).forEach(([k, v]) => {
      if (String(v || '').trim()) params[k] = String(v).trim();
    });
    lastProbe.value = await probeWaterApi(key, params);
    probeVisible.value = false;
  } finally {
    probingKey.value = undefined;
  }
};

onMounted(() => {
  reload();
});

const formatSample = (sample: unknown) => JSON.stringify(sample, null, 2);
</script>

<style scoped lang="scss">
.page-header {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  align-items: flex-start;
}
.page-title {
  font-size: 18px;
  font-weight: 600;
}
.page-description {
  margin-top: 4px;
  color: var(--el-text-color-secondary);
  font-size: 13px;
  line-height: 1.5;
}
.header-actions {
  display: flex;
  gap: 8px;
  flex-shrink: 0;
}
.section-title {
  margin: 8px 0 12px;
  font-weight: 600;
}
.probe-result {
  margin-top: 14px;
  padding: 12px 14px;
  border-radius: 8px;
  border: 1px solid var(--el-border-color);
  background: var(--el-fill-color-blank);
  &.ok {
    border-color: var(--el-color-success-light-5);
    background: var(--el-color-success-light-9);
  }
  &.bad {
    border-color: var(--el-color-danger-light-5);
    background: var(--el-color-danger-light-9);
  }
  .probe-head {
    display: flex;
    justify-content: space-between;
    gap: 12px;
    margin-bottom: 6px;
  }
  .probe-block {
    margin-top: 10px;
  }
  .probe-label {
    font-size: 12px;
    color: var(--el-text-color-secondary);
    margin-bottom: 4px;
  }
  pre {
    margin: 0;
    max-height: 240px;
    overflow: auto;
    font-size: 12px;
    white-space: pre-wrap;
    word-break: break-word;
  }
}
.updated-at {
  margin-top: 12px;
  color: var(--el-text-color-secondary);
  font-size: 12px;
}
</style>

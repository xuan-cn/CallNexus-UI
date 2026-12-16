<template>
  <div class="app-container">
    <el-card class="mb-2" shadow="never">
      <el-form ref="queryFormRef" :model="queryParams" :inline="true" :class="{ 'is-search-collapsed': !queryExpanded }">
        <el-form-item label="节点" prop="nodeId">
          <el-select v-model="queryParams.nodeId" clearable filterable style="width: 180px">
            <el-option v-for="node in nodeOptions" :key="node.id" :label="node.nodeName" :value="node.id" />
          </el-select>
        </el-form-item>

        <el-form-item label="网关名称" prop="gatewayName">
          <el-input v-model="queryParams.gatewayName" clearable @keyup.enter="handleQuery" />
        </el-form-item>
        <el-form-item label="方向" prop="direction">
          <el-select v-model="queryParams.direction" clearable style="width: 120px">
            <el-option v-for="item in directionOptions" :key="item.value" :label="item.label" :value="item.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="配置状态" prop="enabled">
          <el-select v-model="queryParams.enabled" clearable style="width: 120px">
            <el-option label="启用" :value="true" />
            <el-option label="停用" :value="false" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" icon="Search" @click="handleQuery">搜索</el-button>
          <el-button icon="Refresh" @click="resetQuery">重置</el-button>
          <CollapsibleSearchToggle v-model="queryExpanded" />
        </el-form-item>
      </el-form>
    </el-card>

    <el-card shadow="never">
      <template #header>
        <el-button v-hasPermi="['callcenter:freeswitch-gateway:create']" type="primary" plain icon="Plus" @click="handleAdd">新增线路</el-button>
        <el-button icon="Refresh" :loading="runtimeLoading" :disabled="loading || !gatewayList.length" @click="refreshRuntime">刷新状态</el-button>
      </template>
      <el-table v-loading="loading" :data="gatewayList">
        <el-table-column label="网关名称" prop="gatewayName" min-width="150" />
        <el-table-column label="线路编码" prop="gatewayCode" min-width="190" show-overflow-tooltip />
        <el-table-column label="节点" prop="nodeName" min-width="150" />
        <el-table-column label="方向" width="100">
          <template #default="{ row }">{{ directionLabel(row.direction) }}</template>
        </el-table-column>
        <el-table-column label="SIP 服务器/注册账号" min-width="180">
          <template #default="{ row }">{{ row.accessMode === 'DEVICE_REGISTER' ? row.registeredIdentity : row.proxy || '-' }}</template>
        </el-table-column>
        <el-table-column label="接入模式" width="150">
          <template #default="{ row }">
            <el-tag :type="gatewayModeTagType(row)">{{ gatewayModeLabel(row) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="认证用户" prop="username" min-width="120">
          <template #default="{ row }">{{ row.username || '-' }}</template>
        </el-table-column>
        <el-table-column label="传输" prop="transport" width="90" />
        <el-table-column label="探测" width="100">
          <template #default="{ row }">{{ row.ping ? `${row.ping}s` : '关闭' }}</template>
        </el-table-column>
        <el-table-column label="注册续期" width="100">
          <template #default="{ row }">{{ row.registerEnabled ? `${row.expireSeconds}s` : '-' }}</template>
        </el-table-column>
        <el-table-column label="配置状态" width="90">
          <template #default="{ row }">
            <el-tag :type="row.enabled ? 'success' : 'info'">{{ row.enabled ? '启用' : '停用' }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="运行状态" width="135">
          <template #default="{ row }">
            <el-tooltip :content="runtimeTooltip(row)" placement="top">
              <el-tag :type="runtimePresentation(row).type" effect="light">{{ runtimePresentation(row).label }}</el-tag>
            </el-tooltip>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="130" align="center" fixed="right">
          <template #default="{ row }">
            <el-button v-hasPermi="['callcenter:freeswitch-gateway:update']" link type="primary" icon="Edit" @click="handleUpdate(row)" />
            <el-button v-hasPermi="['callcenter:freeswitch-gateway:delete']" link type="danger" icon="Delete" @click="handleDelete(row)" />
          </template>
        </el-table-column>
      </el-table>
      <pagination v-show="total > 0" v-model:page="queryParams.pageNum" v-model:limit="queryParams.pageSize" :total="total" @pagination="getList" />
    </el-card>

    <el-drawer
      v-model="dialog.visible"
      :title="dialog.title"
      size="760px"
      append-to-body
      :close-on-click-modal="!submitting"
      :close-on-press-escape="!submitting"
      :show-close="!submitting"
      class="gateway-drawer"
    >
      <el-form ref="formRef" :model="form" :rules="rules" label-width="120px" :disabled="submitting" class="gateway-form">
        <el-tabs v-model="activeTab" class="gateway-tabs" stretch>
          <el-tab-pane label="基础信息" name="basic">
            <el-row :gutter="16">
              <el-col :span="12">
                <el-form-item label="所属节点" prop="nodeId">
                  <el-select v-model="form.nodeId" filterable style="width: 100%">
                    <el-option v-for="node in nodeOptions" :key="node.id" :label="node.nodeName" :value="node.id" />
                  </el-select>
                </el-form-item>
              </el-col>
              <el-col :span="12">
                <el-form-item label="线路编码" prop="gatewayCode">
                  <el-input v-model.trim="form.gatewayCode" maxlength="32" placeholder="2-32 位字母、数字、下划线或连字符" />
                </el-form-item>
              </el-col>
              <el-col :span="12">
                <el-form-item label="网关名称" prop="gatewayName">
                  <el-input v-model="form.gatewayName" placeholder="例如 运营商线路01" />
                </el-form-item>
              </el-col>
              <el-col :span="12">
                <el-form-item label="方向" prop="direction">
                  <el-select v-model="form.direction" style="width: 100%">
                    <el-option v-for="item in directionOptions" :key="item.value" :label="item.label" :value="item.value" />
                  </el-select>
                </el-form-item>
              </el-col>
              <el-col v-if="form.accessMode !== 'DEVICE_REGISTER'" :span="12">
                <el-form-item label="SIP服务器" prop="proxy">
                  <el-input v-model="form.proxy" placeholder="例如 sip.example.com:5060" />
                </el-form-item>
              </el-col>
              <el-col v-if="form.accessMode !== 'DEVICE_REGISTER'" :span="12">
                <el-form-item label="SIP域" prop="realm">
                  <el-input v-model="form.realm" placeholder="为空时由网关配置决定" />
                </el-form-item>
              </el-col>
              <el-col :span="12">
                <el-form-item label="认证用户" prop="username">
                  <el-input v-model="form.username" placeholder="运营商提供的账号" />
                </el-form-item>
              </el-col>
              <el-col :span="12">
                <el-form-item :label="form.id ? '新认证密码' : '认证密码'" prop="password">
                  <el-input v-model="form.password" type="password" show-password :placeholder="form.id ? '留空表示不修改' : '运营商提供的密码'" />
                </el-form-item>
              </el-col>
              <el-col v-if="form.accessMode === 'DEVICE_REGISTER'" :span="12">
                <el-form-item label="注册账号" prop="registeredIdentity">
                  <el-input v-model="form.registeredIdentity" placeholder="对端向话务服务注册的 SIP 账号" />
                </el-form-item>
              </el-col>
              <el-col v-if="form.accessMode === 'DEVICE_REGISTER'" :span="12">
                <el-form-item label="接收注册 Profile" prop="sipProfile">
                  <el-select v-model="form.sipProfile" style="width: 100%">
                    <el-option label="internal（推荐）" value="internal" />
                    <el-option label="external" value="external" />
                  </el-select>
                </el-form-item>
              </el-col>
              <el-col :span="12">
                <el-form-item label="传输协议" prop="transport">
                  <el-select v-model="form.transport" style="width: 100%">
                    <el-option label="UDP" value="UDP" />
                    <el-option label="TCP" value="TCP" />
                    <el-option label="TLS" value="TLS" />
                  </el-select>
                </el-form-item>
              </el-col>
              <el-col :span="12">
                <el-form-item label="主叫号码" prop="callerIdNumber">
                  <el-input v-model="form.callerIdNumber" placeholder="默认外呼主叫号码" />
                </el-form-item>
              </el-col>
              <el-col :span="24">
                <el-form-item label="接入模式" prop="accessMode">
                  <el-radio-group v-model="form.accessMode" class="gateway-mode-radio" @change="handleAccessModeChange">
                    <el-radio-button value="IP_TRUNK">IP注册</el-radio-button>
                    <el-radio-button value="OUTBOUND_REGISTER">SIP线路注册</el-radio-button>
                    <el-radio-button value="DEVICE_REGISTER">向内注册</el-radio-button>
                  </el-radio-group>
                </el-form-item>
              </el-col>
              <el-col :span="24">
                <el-alert
                  :title="
                    form.accessMode === 'DEVICE_REGISTER'
                      ? '接收注册模式：对端 SIP 设备或系统向话务服务发起 REGISTER。平台保存认证信息，呼叫时实时使用当前 Contact，无需固定配置对端 IP 和端口。'
                      : form.accessMode === 'OUTBOUND_REGISTER'
                        ? '主动注册模式：话务服务使用配置的账号密码向运营商、上级 PBX 或其他 SIP 服务发送 REGISTER，注册成功后状态通常为 REGED。'
                        : '免注册模式：双方通过固定 SIP 地址和 IP 互信通信，话务服务不发送 REGISTER；NOREG + UP 通常是正常状态。'
                  "
                  type="info"
                  :closable="false"
                  show-icon
                  class="mb-3"
                />
              </el-col>
              <el-col v-if="form.id" :span="12">
                <el-form-item label="状态" prop="enabled">
                  <el-switch v-model="form.enabled" active-text="启用" inactive-text="停用" />
                </el-form-item>
              </el-col>
            </el-row>
          </el-tab-pane>
          <el-tab-pane label="注册与保活" name="keepalive">
            <div class="tab-description">REGISTER 续期、重试与 OPTIONS 探测</div>
            <el-row :gutter="16">
              <el-col :span="12">
                <el-form-item label="探测间隔" prop="ping">
                  <el-input-number v-model="form.ping" :min="0" :max="3600" :step="30" style="width: 100%" />
                  <div class="text-xs text-gray-400 mt-1 app-hint">单位秒，0 表示关闭 OPTIONS ping</div>
                </el-form-item>
              </el-col>
              <el-col :span="12">
                <el-form-item label="注册续期间隔" prop="expireSeconds">
                  <el-input-number
                    v-model="form.expireSeconds"
                    :disabled="form.accessMode !== 'OUTBOUND_REGISTER'"
                    :min="10"
                    :max="86400"
                    :step="10"
                    style="width: 100%"
                  />
                  <div class="text-xs text-gray-400 mt-1 app-hint">
                    {{ form.accessMode === 'OUTBOUND_REGISTER' ? '单位秒，NAT 环境建议 60-120' : '仅话务服务主动注册时生效' }}
                  </div>
                </el-form-item>
              </el-col>
              <el-col :span="12">
                <el-form-item label="注册重试间隔" prop="retrySeconds">
                  <el-input-number
                    v-model="form.retrySeconds"
                    :disabled="form.accessMode !== 'OUTBOUND_REGISTER'"
                    :min="1"
                    :max="3600"
                    :step="5"
                    style="width: 100%"
                  />
                </el-form-item>
              </el-col>
              <el-col v-if="form.ping > 0" :span="12">
                <el-form-item label="Ping 失败阈值" prop="pingMax">
                  <el-input-number v-model="form.pingMax" :min="1" :max="100" style="width: 100%" />
                </el-form-item>
              </el-col>
              <el-col v-if="form.ping > 0" :span="12">
                <el-form-item label="Ping 恢复阈值" prop="pingMin">
                  <el-input-number v-model="form.pingMin" :min="1" :max="100" style="width: 100%" />
                </el-form-item>
              </el-col>
            </el-row>
          </el-tab-pane>
          <el-tab-pane label="拨号规范" name="dialing">
            <el-alert
              title="该规则用于所有经本线路发起的外呼；外呼线路策略单独配置拨号规范时，以策略配置为准。"
              type="info"
              :closable="false"
              show-icon
              class="mb-3"
            />
            <el-row :gutter="16">
              <el-col :span="12">
                <el-form-item label="本地区号" prop="localAreaCode">
                  <el-input v-model="form.localAreaCode" placeholder="例如 010 或 0451" clearable />
                </el-form-item>
              </el-col>
              <el-col :span="12">
                <el-form-item label="出局前缀" prop="outboundPrefix">
                  <el-input v-model="form.outboundPrefix" placeholder="例如 9，留空不添加" clearable />
                </el-form-item>
              </el-col>
              <el-col :span="12">
                <el-form-item label="本地固话补区号" prop="addLocalAreaCode">
                  <el-switch v-model="form.addLocalAreaCode" />
                </el-form-item>
              </el-col>
              <el-col :span="12">
                <el-form-item label="异地区号补0" prop="addMissingAreaCodeZero">
                  <el-switch v-model="form.addMissingAreaCodeZero" />
                </el-form-item>
              </el-col>
              <el-col :span="12">
                <el-form-item label="去除中国国家码" prop="stripChinaCountryCode">
                  <el-switch v-model="form.stripChinaCountryCode" />
                </el-form-item>
              </el-col>
            </el-row>
          </el-tab-pane>
          <el-tab-pane label="高级配置" name="advanced">
            <div class="tab-description">SIP From、Contact 与呼入路由参数</div>
            <el-row :gutter="16">
              <el-col :span="12">
                <el-form-item label="呼入 Context" prop="dialplanContext">
                  <el-input v-model="form.dialplanContext" placeholder="public" />
                </el-form-item>
              </el-col>
              <el-col :span="12">
                <el-form-item label="呼入 Extension" prop="extension">
                  <el-input v-model="form.extension" placeholder="auto_to_user" />
                </el-form-item>
              </el-col>
              <el-col :span="12">
                <el-form-item label="From 用户" prop="fromUser">
                  <el-input v-model="form.fromUser" placeholder="为空时使用主叫号码或认证用户" />
                </el-form-item>
              </el-col>
              <el-col :span="12">
                <el-form-item label="From 域" prop="fromDomain">
                  <el-input v-model="form.fromDomain" placeholder="为空时使用 SIP 域" />
                </el-form-item>
              </el-col>
              <el-col :span="12">
                <el-form-item label="主叫放入 From" prop="callerIdInFrom">
                  <el-switch v-model="form.callerIdInFrom" />
                </el-form-item>
              </el-col>
              <el-col :span="12">
                <el-form-item label="Contact 参数" prop="contactParams">
                  <el-input v-model="form.contactParams" placeholder="例如 transport=udp" />
                </el-form-item>
              </el-col>
              <el-col :span="24">
                <el-form-item label="备注" prop="description">
                  <el-input v-model="form.description" type="textarea" :rows="2" maxlength="255" show-word-limit />
                </el-form-item>
              </el-col>
            </el-row>
          </el-tab-pane>
        </el-tabs>
      </el-form>
      <template #footer>
        <el-button :disabled="submitting" @click="dialog.visible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="submitForm">{{ submitting ? '同步中' : '确定' }}</el-button>
      </template>
    </el-drawer>
  </div>
</template>

<script setup name="FreeSwitchGateway" lang="ts">
import { createInternalCode } from '@/utils/internalCode';
import { userFacingMessage } from '@/utils/userFacingMessage';

import {
  createFreeSwitchGateway,
  deleteFreeSwitchGateway,
  getFreeSwitchGateway,
  getFreeSwitchGatewayRuntimeStatuses,
  listFreeSwitchGateways,
  updateFreeSwitchGateway
} from '@/api/callcenter/freeswitch-gateway';
import {
  FreeSwitchGatewayForm,
  FreeSwitchGatewayQuery,
  FreeSwitchGatewayVO,
  FreeSwitchGatewayRuntimeVO,
  GatewayDirection
} from '@/api/callcenter/freeswitch-gateway/types';
import { listFreeSwitchNodes } from '@/api/callcenter/freeswitch-node';
import { FreeSwitchNodeVO } from '@/api/callcenter/freeswitch-node/types';

import CollapsibleSearchToggle from '@/components/CollapsibleSearchToggle/index.vue';

const queryExpanded = ref(false);

const { proxy } = getCurrentInstance() as ComponentInternalInstance;
const loading = ref(false);
const submitting = ref(false);
const originalGatewayCode = ref('');
const activeTab = ref('basic');
const total = ref(0);
const gatewayList = ref<FreeSwitchGatewayVO[]>([]);
const runtimeLoading = ref(false);
const runtimeStatuses = ref<Record<string, FreeSwitchGatewayRuntimeVO>>({});
let runtimeRequest = 0;
let listRequest = 0;
const runtimeLabels: Record<string, { label: string; type: 'success' | 'info' | 'warning' | 'danger' }> = {
  DISABLED: { label: '已停用', type: 'info' },
  REGISTERED: { label: '已注册', type: 'success' },
  REGISTERING: { label: '注册中', type: 'warning' },
  REGISTRATION_FAILED: { label: '注册失败', type: 'danger' },
  UNREGISTERED: { label: '未注册', type: 'danger' },
  UNREACHABLE: { label: '探测异常', type: 'danger' },
  UP: { label: '探测正常', type: 'success' },
  NO_PROBE: { label: '免注册·未探测', type: 'info' },
  NOT_LOADED: { label: '网关未加载', type: 'warning' },
  NODE_UNAVAILABLE: { label: '节点不可达', type: 'warning' },
  QUERY_FAILED: { label: '查询失败', type: 'warning' }
};
const runtimePresentation = (row: FreeSwitchGatewayVO) => {
  if (!row.enabled) return runtimeLabels.DISABLED;
  const status = runtimeStatuses.value[String(row.id)];
  return status
    ? runtimeLabels[status.status] || runtimeLabels.QUERY_FAILED
    : { label: runtimeLoading.value ? '查询中' : '待查询', type: 'info' as const };
};
const runtimeTooltip = (row: FreeSwitchGatewayVO) => {
  if (!row.enabled) return '线路配置已停用，未查询话务服务运行态';
  const status = runtimeStatuses.value[String(row.id)];
  return status
    ? `${userFacingMessage(status.detail || '')}${status.checkedAt ? `；查询时间：${new Date(status.checkedAt).toLocaleString()}` : ''}`
    : '运行状态独立查询，不影响线路列表';
};
const refreshRuntime = async () => {
  const request = ++runtimeRequest;
  const rows = [...gatewayList.value];
  runtimeStatuses.value = {};
  runtimeLoading.value = !!rows.length;
  try {
    for (let start = 0; start < rows.length; start += 100) {
      if (request !== runtimeRequest) return;
      const res = await getFreeSwitchGatewayRuntimeStatuses(rows.slice(start, start + 100).map((row) => row.id));
      if (request !== runtimeRequest) return;
      for (const status of res.data) runtimeStatuses.value[String(status.id)] = status;
    }
  } catch {
    if (request !== runtimeRequest) return;
    for (const row of rows) {
      runtimeStatuses.value[String(row.id)] ??= { id: row.id, status: 'QUERY_FAILED', detail: '状态查询失败，请重试；线路配置仍可正常查看' };
    }
  } finally {
    if (request === runtimeRequest) runtimeLoading.value = false;
  }
};
const nodeOptions = ref<FreeSwitchNodeVO[]>([]);
const queryFormRef = ref<ElFormInstance>();
const formRef = ref<ElFormInstance>();
const dialog = reactive<DialogOption>({ visible: false, title: '' });
const directionOptions: Array<{ label: string; value: GatewayDirection }> = [
  { label: '呼入', value: 'INBOUND' },
  { label: '呼出', value: 'OUTBOUND' },
  { label: '呼入呼出', value: 'BOTH' }
];
const initialForm: FreeSwitchGatewayForm = {
  nodeId: undefined,
  gatewayCode: '',
  gatewayName: '',
  direction: 'BOTH',
  accessMode: 'IP_TRUNK',
  proxy: '',
  realm: '',
  username: '',
  password: '',
  registeredIdentity: '',
  sipProfile: 'internal',
  registerEnabled: false,
  transport: 'UDP',
  callerIdNumber: '',
  localAreaCode: '',
  addLocalAreaCode: false,
  addMissingAreaCodeZero: false,
  stripChinaCountryCode: false,
  outboundPrefix: '',
  ping: 0,
  expireSeconds: 60,
  retrySeconds: 30,
  pingMax: 3,
  pingMin: 1,
  callerIdInFrom: true,
  fromUser: '',
  fromDomain: '',
  contactParams: '',
  dialplanContext: 'public',
  extension: 'auto_to_user',
  description: '',
  enabled: true
};
const data = reactive<PageData<FreeSwitchGatewayForm, FreeSwitchGatewayQuery>>({
  form: { ...initialForm },
  queryParams: { pageNum: 1, pageSize: 10, nodeId: undefined, gatewayCode: '', gatewayName: '', direction: undefined, enabled: undefined },
  rules: {
    nodeId: [{ required: true, message: '请选择所属节点', trigger: 'change' }],
    gatewayCode: [{ required: true, pattern: /^[A-Za-z0-9_-]{2,32}$/, message: '请输入 2-32 位字母、数字、下划线或连字符', trigger: 'blur' }],
    gatewayName: [{ required: true, message: '网关名称不能为空', trigger: 'blur' }],
    direction: [{ required: true, message: '请选择网关方向', trigger: 'change' }],
    accessMode: [{ required: true, message: '请选择接入模式', trigger: 'change' }],
    proxy: [
      {
        validator: (_rule: unknown, value: string, callback: (error?: Error) => void) =>
          form.value.accessMode === 'DEVICE_REGISTER' || value ? callback() : callback(new Error('请输入 SIP 服务器')),
        trigger: 'blur'
      }
    ],
    registeredIdentity: [
      {
        validator: (_rule: unknown, value: string, callback: (error?: Error) => void) => {
          if (form.value.accessMode !== 'DEVICE_REGISTER') return callback();
          if (!value) return callback(new Error('请输入对端注册账号'));
          return /^[A-Za-z0-9_.-]{1,64}$/.test(value)
            ? callback()
            : callback(new Error('注册账号只能包含字母、数字、下划线、点和横线，长度不能超过 64 位'));
        },
        trigger: 'blur'
      }
    ],
    username: [
      {
        validator: (_rule: unknown, value: string, callback: (error?: Error) => void) =>
          form.value.accessMode === 'IP_TRUNK' || value ? callback() : callback(new Error('请输入认证用户')),
        trigger: 'blur'
      }
    ],
    password: [
      {
        validator: (_rule: unknown, value: string, callback: (error?: Error) => void) =>
          form.value.accessMode === 'IP_TRUNK' || form.value.id || value ? callback() : callback(new Error('请输入认证密码')),
        trigger: 'blur'
      }
    ],
    transport: [{ required: true, message: '请选择传输协议', trigger: 'change' }],
    localAreaCode: [{ pattern: /^$|^0[1-9]\d{1,2}$/, message: '请输入正确区号，例如 010 或 0451', trigger: 'blur' }],
    outboundPrefix: [{ pattern: /^$|^[0-9*#]+$/, message: '出局前缀只能包含数字、* 或 #', trigger: 'blur' }],
    ping: [{ required: true, message: '请输入探测间隔', trigger: 'blur' }],
    expireSeconds: [{ required: true, message: '请输入注册续期间隔', trigger: 'blur' }],
    retrySeconds: [{ required: true, message: '请输入注册重试间隔', trigger: 'blur' }],
    dialplanContext: [{ required: true, message: '请输入呼入 Context', trigger: 'blur' }],
    extension: [{ required: true, message: '请输入呼入 Extension', trigger: 'blur' }]
  }
});
const { form, queryParams, rules } = toRefs(data);

const directionLabel = (value: GatewayDirection) => directionOptions.find((item) => item.value === value)?.label || value;
const gatewayModeLabel = (row: FreeSwitchGatewayVO) =>
  row.accessMode === 'DEVICE_REGISTER' ? '接收注册' : row.accessMode === 'OUTBOUND_REGISTER' ? '主动注册' : '免注册';
const gatewayModeTagType = (row: FreeSwitchGatewayVO) =>
  row.accessMode === 'DEVICE_REGISTER' ? 'primary' : row.accessMode === 'OUTBOUND_REGISTER' ? 'success' : 'warning';
const handleAccessModeChange = () => {
  form.value.registerEnabled = form.value.accessMode === 'OUTBOUND_REGISTER';
  if (form.value.accessMode === 'DEVICE_REGISTER') {
    form.value.proxy = '';
    form.value.realm = '';
    form.value.ping = 0;
  }
};
const loadNodes = async () => {
  const res = await listFreeSwitchNodes({ pageNum: 1, pageSize: 200, enabled: true });
  nodeOptions.value = res.rows;
};
const getList = async () => {
  const request = ++listRequest;
  ++runtimeRequest;
  runtimeLoading.value = false;
  runtimeStatuses.value = {};
  loading.value = true;
  try {
    const res = await listFreeSwitchGateways(queryParams.value);
    if (request !== listRequest) return;
    gatewayList.value = res.rows;
    total.value = res.total;
    void refreshRuntime();
  } finally {
    if (request === listRequest) loading.value = false;
  }
};

onBeforeUnmount(() => {
  ++runtimeRequest;
  ++listRequest;
});
const handleQuery = () => {
  queryParams.value.pageNum = 1;
  getList();
};
const resetQuery = () => {
  queryFormRef.value?.resetFields();
  handleQuery();
};
const reset = () => {
  form.value = { ...initialForm };
  originalGatewayCode.value = '';
  activeTab.value = 'basic';
  formRef.value?.resetFields();
};
const handleAdd = () => {
  reset();
  form.value.gatewayCode = createInternalCode('gw');
  if (!form.value.nodeId && nodeOptions.value.length === 1) form.value.nodeId = nodeOptions.value[0].id;
  dialog.title = '新增线路';
  dialog.visible = true;
};
const handleUpdate = async (row: FreeSwitchGatewayVO) => {
  reset();
  const res = await getFreeSwitchGateway(row.id);
  Object.assign(form.value, res.data, { password: '' });
  originalGatewayCode.value = res.data.gatewayCode;
  dialog.title = '修改线路';
  dialog.visible = true;
};
const submitForm = () => {
  if (submitting.value) return;
  formRef.value?.validate(async (valid, invalidFields) => {
    if (!valid) {
      const firstInvalidField = Object.keys(invalidFields || {})[0];
      const dialingFields = ['localAreaCode', 'outboundPrefix', 'addLocalAreaCode', 'addMissingAreaCodeZero', 'stripChinaCountryCode'];
      const keepaliveFields = ['ping', 'expireSeconds', 'retrySeconds', 'pingMax', 'pingMin'];
      const advancedFields = ['dialplanContext', 'extension', 'fromUser', 'fromDomain', 'callerIdInFrom', 'contactParams', 'description'];
      if (dialingFields.includes(firstInvalidField)) activeTab.value = 'dialing';
      else if (keepaliveFields.includes(firstInvalidField)) activeTab.value = 'keepalive';
      else if (advancedFields.includes(firstInvalidField)) activeTab.value = 'advanced';
      else activeTab.value = 'basic';
      return;
    }
    submitting.value = true;
    try {
      if (form.value.id && form.value.gatewayCode !== originalGatewayCode.value) {
        try {
          await proxy?.$modal.confirm('修改线路编码会同步到 FreeSWITCH，可能短暂影响该线路的呼叫。确认修改吗？');
        } catch {
          return;
        }
      }
      form.value.id ? await updateFreeSwitchGateway(form.value) : await createFreeSwitchGateway(form.value);
      proxy?.$modal.msgSuccess('操作成功');
      dialog.visible = false;
      await getList();
    } finally {
      submitting.value = false;
    }
  });
};
const handleDelete = async (row: FreeSwitchGatewayVO) => {
  await proxy?.$modal.confirm(`确认删除线路 ${row.gatewayName} 吗？`);
  await deleteFreeSwitchGateway(row.id);
  proxy?.$modal.msgSuccess('删除成功');
  await getList();
};
onMounted(async () => {
  await loadNodes();
  await getList();
});
</script>

<style scoped>
.gateway-mode-radio {
  display: flex;
  flex-wrap: wrap;
}

.gateway-tabs {
  min-height: 420px;
}

.tab-description {
  margin-bottom: 18px;
  color: var(--el-text-color-secondary);
  font-size: 12px;
}

:global(.gateway-drawer .el-drawer__header) {
  margin-bottom: 0;
  padding: 18px 22px 14px;
  border-bottom: 1px solid var(--el-border-color-lighter);
}

:global(.gateway-drawer .el-drawer__body) {
  padding: 0 22px 20px;
}

:global(.gateway-drawer .el-drawer__footer) {
  padding: 14px 22px;
  border-top: 1px solid var(--el-border-color-lighter);
}

:global(.gateway-drawer .el-tabs__header) {
  margin-bottom: 22px;
}
</style>

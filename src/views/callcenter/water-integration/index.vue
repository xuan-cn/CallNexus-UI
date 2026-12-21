<template>
  <div v-loading="loading" class="app-container water-page">
    <div class="water-shell">
      <div class="water-sticky">
        <!-- 顶栏 -->
        <header class="water-top">
          <div class="water-top__copy">
            <h3>供水对接配置</h3>
            <p>多平台鉴权与接口绑定 · 一接口仅能被一个平台占用</p>
          </div>
          <div class="water-top__actions">
            <el-button @click="reload">刷新</el-button>
            <el-button @click="resetConfig">恢复默认</el-button>
            <el-button type="primary" :loading="saving" @click="save">保存配置</el-button>
          </div>
        </header>

        <!-- 全局条 -->
        <div class="global-bar">
          <div class="global-bar__stats">
            <span class="stat" :class="form.mode === 'MOCK' ? 'is-warn' : 'is-ok'">
              {{ form.mode === 'MOCK' ? '模拟' : '正式' }}
            </span>
            <span class="stat">{{ platformCount }} 平台</span>
            <span class="stat">{{ boundEndpointCount }} / {{ form.endpoints.length }} 已绑</span>
            <span v-if="form.updatedAt" class="stat is-muted">{{ form.updatedAt }}</span>
          </div>
          <div class="global-bar__fields">
            <div class="g-field">
              <label>运行模式</label>
              <el-radio-group v-model="form.mode" size="small">
                <el-radio-button value="MOCK">模拟</el-radio-button>
                <el-radio-button value="REAL">正式</el-radio-button>
              </el-radio-group>
            </div>
            <div class="g-field">
              <label>默认超时</label>
              <el-input-number
                v-model="form.timeoutMs"
                :min="1000"
                :max="60000"
                :step="500"
                controls-position="right"
                size="small"
              />
              <span class="g-unit">ms</span>
            </div>
          </div>
        </div>

        <!-- 页签：二级回写单独一页，平台配置各看各的 -->
        <div class="platform-switch">
          <div class="platform-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              class="platform-tab platform-tab--callback"
              :class="{ active: configTab === 'callback' }"
              @click="configTab = 'callback'"
            >
              <span class="platform-tab__name">二级回写</span>
              <span class="platform-tab__meta">本系统接收</span>
            </button>
            <span class="platform-tabs__split" aria-hidden="true" />
            <button
              v-for="platform in form.platforms"
              :key="platform.code"
              type="button"
              role="tab"
              class="platform-tab"
              :class="{
                active: configTab === 'platform' && platform.code === activePlatformCode,
                off: !platform.enabled
              }"
              @click="openPlatformTab(platform.code)"
            >
              <span class="platform-tab__name">{{ platform.name || platform.code }}</span>
              <span class="platform-tab__meta">
                <i :class="platform.enabled ? 'on' : 'off'" />
                {{ boundCount(platform.code) }} 接口
              </span>
            </button>
            <button type="button" class="platform-tab platform-tab--add" @click="addPlatform">
              + 添加平台
            </button>
          </div>
        </div>
      </div>

      <div class="water-scroll">
      <section v-if="configTab === 'callback'" class="callback-panel">
        <div class="callback-panel__head">
          <div>
            <h4>二级状态回写</h4>
            <p>二级平台状态变更时，回写到本系统。所有平台共用这一处。</p>
          </div>
          <div class="callback-panel__tags">
            <el-tag size="small" :type="ticketCallbackEnabled ? 'success' : 'info'" effect="plain">
              {{ ticketCallbackEnabled ? '接口已启用' : '接口未启用' }}
            </el-tag>
            <el-tag size="small" :type="form.callbackSecret ? 'success' : 'warning'" effect="plain">
              {{ form.callbackSecret ? '已设验签' : '未设验签' }}
            </el-tag>
          </div>
        </div>
        <div class="callback-panel__grid">
          <div class="callback-panel__url-box">
            <div class="callback-panel__url-row">
              <label>回写地址（发给二级平台）</label>
              <el-button type="primary" link @click="copySynOrderUrl">复制</el-button>
            </div>
            <code>{{ synOrderStateCallbackUrl }}</code>
          </div>
          <div class="callback-panel__field">
            <label>回调验签</label>
            <el-input
              v-model="form.callbackSecret"
              type="password"
              show-password
              placeholder="对方请求头 X-Callback-Secret，建议填写"
              autocomplete="new-password"
              clearable
            />
          </div>
        </div>
        <div class="callback-panel__sample">
          <div class="callback-panel__sample-title">对方回写时这样传</div>
          <ul>
            <li><strong>POST</strong> JSON，无需本系统登录</li>
            <li>
              Body：
              <code>responseID</code> 工单编号 ·
              <code>responseState</code> 状态 ·
              <code>responseUpdateTime</code> <em>yyyyMMddHHmmss</em>
            </li>
            <li>已设验签时，请求头带 <code>X-Callback-Secret</code></li>
          </ul>
          <pre>{{ synOrderStateSampleBody }}</pre>
        </div>
      </section>

      <!-- 当前平台详情 -->
      <template v-else-if="currentPlatform">
        <section class="work-panel">
          <div class="work-panel__head">
            <div>
              <h4>基础与鉴权</h4>
              <p>{{ currentPlatform.name || currentPlatform.code }} · {{ authTypeLabel(currentPlatform.authType) }}</p>
            </div>
            <el-button
              v-if="(form.platforms?.length || 0) > 1"
              link
              type="danger"
              @click="removePlatform(currentPlatform.code)"
            >
              删除平台
            </el-button>
          </div>

          <el-form label-position="top" class="auth-form" size="default">
            <div class="auth-grid">
              <el-form-item label="平台名称">
                <el-input v-model="currentPlatform.name" />
              </el-form-item>
              <el-form-item label="启用">
                <el-switch v-model="currentPlatform.enabled" />
              </el-form-item>
              <el-form-item label="超时（毫秒）">
                <el-input-number
                  v-model="currentPlatform.timeoutMs"
                  :min="1000"
                  :max="60000"
                  :step="500"
                  style="width: 100%"
                  controls-position="right"
                />
              </el-form-item>
              <el-form-item class="auth-grid__span" label="Base URL">
                <el-input v-model="currentPlatform.baseUrl" placeholder="https://platform-api.example.com" />
              </el-form-item>
              <el-form-item label="鉴权方式">
                <el-select v-model="currentPlatform.authType" style="width: 100%">
                  <el-option label="无" value="NONE" />
                  <el-option label="Bearer Token" value="BEARER" />
                  <el-option label="API Key" value="API_KEY" />
                  <el-option label="Basic" value="BASIC" />
                  <el-option label="账号密码登录" value="PASSWORD_LOGIN" />
                </el-select>
              </el-form-item>
              <el-form-item
                v-if="showTokenSecret(currentPlatform.authType)"
                class="auth-grid__span2"
                :label="secretLabel(currentPlatform.authType)"
              >
                <el-input
                  v-model="currentPlatform.authSecret"
                  type="password"
                  show-password
                  placeholder="正式模式填写；模拟可留空"
                  autocomplete="new-password"
                />
              </el-form-item>
              <template v-if="showPasswordFields(currentPlatform.authType)">
                <el-form-item label="用户名">
                  <el-input v-model="currentPlatform.username" autocomplete="username" />
                </el-form-item>
                <el-form-item label="密码">
                  <el-input
                    v-model="currentPlatform.password"
                    type="password"
                    show-password
                    autocomplete="new-password"
                  />
                </el-form-item>
                <el-form-item v-if="currentPlatform.authType === 'PASSWORD_LOGIN'" label="登录/换票地址">
                  <el-input v-model="currentPlatform.tokenUrl" placeholder="/auth/login 或完整 URL" />
                </el-form-item>
              </template>
              <el-form-item class="auth-grid__span" label="备注">
                <el-input v-model="currentPlatform.remark" :placeholder="platformRemarkPlaceholder" />
              </el-form-item>
              <p v-if="currentPlatform.code === 'PIPE'" class="hint">
                管网二级：转办「管网管理部」推送走 UniBPM 发起流程。填 Base URL、Bearer/统一平台 Token；备注里补
                <code>processCode</code>（文档 <code>/task/:code/start.json</code>）与
                <code>creatorId</code>。接口绑定「二级工单推送」到本平台。
              </p>
            </div>
          </el-form>
        </section>

        <section class="work-panel">
          <div class="work-panel__head">
            <div>
              <h4>接口绑定</h4>
              <p>勾选后由本平台独占 · 可试调验证连通性</p>
            </div>
            <div class="filter-pills">
              <button
                v-for="tab in endpointFilterTabs"
                :key="tab.key"
                type="button"
                class="filter-pill"
                :class="{ active: endpointFilter === tab.key }"
                @click="endpointFilter = tab.key"
              >
                {{ tab.label }}
                <em>{{ tab.count }}</em>
              </button>
            </div>
          </div>

          <div v-for="group in groupedEndpoints" :key="group.key" class="ep-group">
            <div class="ep-group__title">
              <strong>{{ group.label }}</strong>
              <span>{{ group.items.length }}</span>
            </div>
            <el-table
              :data="group.items"
              row-key="key"
              border
              size="small"
              class="endpoint-table"
              :row-class-name="endpointRowClass"
            >
              <el-table-column label="绑定" width="58" align="center">
                <template #default="{ row }">
                  <el-checkbox
                    :model-value="row.platformCode === currentPlatform.code"
                    :disabled="isEndpointLockedByOther(row, currentPlatform.code)"
                    @change="(checked: any) => toggleEndpointBind(row, currentPlatform.code, !!checked)"
                  />
                </template>
              </el-table-column>
              <el-table-column label="启用" width="58" align="center">
                <template #default="{ row }">
                  <el-switch v-model="row.enabled" :disabled="row.platformCode !== currentPlatform.code" size="small" />
                </template>
              </el-table-column>
              <el-table-column prop="name" label="接口" min-width="120" show-overflow-tooltip />
              <el-table-column label="占用" width="110">
                <template #default="{ row }">
                  <el-tag v-if="row.platformCode === currentPlatform.code" size="small" type="success" effect="plain">
                    本平台
                  </el-tag>
                  <el-tag v-else-if="row.platformCode" size="small" type="warning" effect="plain">
                    {{ platformName(row.platformCode) }}
                  </el-tag>
                  <span v-else class="muted">未绑定</span>
                </template>
              </el-table-column>
              <el-table-column label="路径" min-width="160">
                <template #default="{ row }">
                  <el-input
                    v-model="row.path"
                    :disabled="row.platformCode !== currentPlatform.code"
                    placeholder="绑定后填写"
                    size="small"
                  />
                </template>
              </el-table-column>
              <el-table-column label="" width="56" fixed="right" align="center">
                <template #default="{ row }">
                  <el-button
                    link
                    type="primary"
                    :disabled="row.platformCode !== currentPlatform.code"
                    @click="openProbe(row)"
                  >
                    试调
                  </el-button>
                </template>
              </el-table-column>
            </el-table>
          </div>
          <el-empty v-if="!groupedEndpoints.length" description="当前筛选下无接口" :image-size="56" />
        </section>
      </template>

      <section v-else-if="configTab === 'platform'" class="work-panel work-panel--empty">
        <el-empty description="请添加并选择一个对接平台" :image-size="72">
          <el-button type="primary" @click="addPlatform">添加平台</el-button>
        </el-empty>
      </section>

      <!-- 强制转人工 -->
      <section v-if="configTab === 'platform'" class="fold-panel">
        <button type="button" class="fold-panel__toggle" @click="forceRulesOpen = !forceRulesOpen">
          <span class="fold-panel__arrow" :class="{ open: forceRulesOpen }">›</span>
          <strong>强制转人工规则</strong>
          <el-tag size="small" effect="plain" type="info">{{ enabledForceRuleCount }} 条启用</el-tag>
          <span class="fold-panel__hint">12345 / 媒体等来电标记强制人工</span>
        </button>
        <div v-show="forceRulesOpen" class="fold-panel__body">
          <p class="hint">
            匹配到来电主叫或被叫后，弹屏会标记为强制人工来源。真正绕过智能客服，还需在「呼入路由」把对应 DID/号码指到人工队列。
          </p>
          <el-table :data="form.forceHumanRules" border size="small">
            <el-table-column label="启用" width="80" align="center">
              <template #default="{ row }">
                <el-switch v-model="row.enabled" />
              </template>
            </el-table-column>
            <el-table-column label="匹配字段" width="120">
              <template #default="{ row }">
                <el-select v-model="row.matchField" style="width: 100%" size="small">
                  <el-option label="主叫/被叫" value="ANY" />
                  <el-option label="主叫" value="CALLER" />
                  <el-option label="被叫" value="CALLED" />
                </el-select>
              </template>
            </el-table-column>
            <el-table-column label="匹配内容" min-width="180">
              <template #default="{ row }">
                <el-input v-model="row.pattern" placeholder="12345 或 regex:媒体" size="small" />
              </template>
            </el-table-column>
            <el-table-column label="来源类型" width="140">
              <template #default="{ row }">
                <el-select v-model="row.callSource" style="width: 100%" size="small">
                  <el-option label="12345转办" value="GOV_12345" />
                  <el-option label="媒体来电" value="MEDIA" />
                  <el-option label="部门反馈" value="DEPT" />
                  <el-option label="用户来电" value="USER" />
                </el-select>
              </template>
            </el-table-column>
            <el-table-column label="显示名称" width="140">
              <template #default="{ row }">
                <el-input v-model="row.label" size="small" />
              </template>
            </el-table-column>
            <el-table-column label="提示" min-width="220">
              <template #default="{ row }">
                <el-input v-model="row.hint" size="small" />
              </template>
            </el-table-column>
            <el-table-column label="操作" width="90" fixed="right">
              <template #default="{ $index }">
                <el-button link type="danger" @click="form.forceHumanRules?.splice($index, 1)">删除</el-button>
              </template>
            </el-table-column>
          </el-table>
          <div class="fold-actions">
            <el-button plain size="small" @click="addForceRule">新增规则</el-button>
          </div>
        </div>
      </section>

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
      </div>
    </div>

    <el-dialog v-model="probeVisible" :title="`试调 · ${probeTitle}`" width="640px" destroy-on-close>
      <p class="hint mb-3">
        {{ probeFields.length ? '可修改入参后发送' : '该接口无需入参，将直接请求。' }}
      </p>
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
  DEFAULT_WATER_PLATFORMS,
  type WaterApiKey,
  type WaterAuthType,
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

const ENDPOINT_GROUPS: Array<{ key: string; label: string; keys: WaterApiKey[] }> = [
  {
    key: 'revenue',
    label: '营收查询',
    keys: ['accountByPhone', 'accountProfile', 'billing', 'pay', 'waterBill']
  },
  {
    key: 'outage',
    label: '停水信息',
    keys: ['outage', 'outageMap', 'affectedUsersGis']
  },
  {
    key: 'dept',
    label: '转办部门',
    keys: ['departments', 'departmentSuggest']
  },
  {
    key: 'ticket',
    label: '工单流转',
    keys: [
      'ticketPush',
      'ticketUrge',
      'ticketResend',
      'ticketTerminate',
      'ticketFollow',
      'ticketCallback',
      'ticketStatus'
    ]
  }
];

const AUTH_LABELS: Record<WaterAuthType, string> = {
  NONE: '无鉴权',
  BEARER: 'Bearer Token',
  API_KEY: 'API Key',
  BASIC: 'Basic',
  PASSWORD_LOGIN: '账号密码登录'
};

const { proxy } = getCurrentInstance() as ComponentInternalInstance;
const form = reactive<WaterIntegrationConfig>(createDefaultForm());
const activePlatformCode = ref('P1');
const configTab = ref<'callback' | 'platform'>('platform');
const saving = ref(false);
const loading = ref(false);
const forceRulesOpen = ref(false);
const endpointFilter = ref<'all' | 'mine' | 'free'>('all');

const openPlatformTab = (code: string) => {
  configTab.value = 'platform';
  activePlatformCode.value = code;
};

const synOrderStateCallbackUrl = computed(() => {
  const base = String(import.meta.env.VITE_APP_BASE_API || '').replace(/\/$/, '');
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  return `${origin}${base}/api/v1/water/callback/home/SynOrderState`;
});

const synOrderStateSampleBody = `{
  "responseID": "工单编号",
  "responseState": "已签收",
  "responseUpdateTime": "20260618143020"
}`;

const ticketCallbackEnabled = computed(() => {
  const ep = form.endpoints?.find((item) => item.key === 'ticketCallback');
  return ep == null || ep.enabled !== false;
});

const copySynOrderUrl = async () => {
  const text = synOrderStateCallbackUrl.value;
  try {
    await navigator.clipboard.writeText(text);
    proxy?.$modal.msgSuccess('已复制回写地址');
  } catch {
    proxy?.$modal.msgError('复制失败，请手动选中地址');
  }
};

const currentPlatform = computed(() => form.platforms?.find((p) => p.code === activePlatformCode.value));
const platformRemarkPlaceholder = computed(() =>
  currentPlatform.value?.code === 'PIPE'
    ? '{"adapter":"unibpm","processCode":"流程编码","creatorId":"统一平台用户ID","creatorName":"智能客服"}'
    : '可选'
);
const platformCount = computed(() => form.platforms?.length || 0);
const boundEndpointCount = computed(() => form.endpoints.filter((ep) => !!ep.platformCode).length);
const enabledForceRuleCount = computed(() => (form.forceHumanRules || []).filter((r) => r.enabled).length);

const mineEndpointCount = computed(
  () => form.endpoints.filter((ep) => ep.platformCode === activePlatformCode.value).length
);
const freeEndpointCount = computed(() => form.endpoints.filter((ep) => !ep.platformCode).length);

const endpointFilterTabs = computed(() => [
  { key: 'all' as const, label: '全部', count: form.endpoints.length },
  { key: 'mine' as const, label: '本平台', count: mineEndpointCount.value },
  { key: 'free' as const, label: '未绑定', count: freeEndpointCount.value }
]);

const filteredEndpoints = computed(() => {
  const code = activePlatformCode.value;
  let list = [...(form.endpoints || [])];
  if (endpointFilter.value === 'mine') {
    list = list.filter((ep) => ep.platformCode === code);
  } else if (endpointFilter.value === 'free') {
    list = list.filter((ep) => !ep.platformCode);
  }
  return list.sort((a, b) => {
    const rank = (ep: WaterEndpointConfig) => {
      if (ep.platformCode === code) return 0;
      if (!ep.platformCode) return 1;
      return 2;
    };
    return rank(a) - rank(b);
  });
});

const groupedEndpoints = computed(() => {
  const list = filteredEndpoints.value;
  const used = new Set<string>();
  const groups = ENDPOINT_GROUPS.map((g) => {
    const items = g.keys
      .map((key) => list.find((ep) => ep.key === key))
      .filter((ep): ep is WaterEndpointConfig => !!ep);
    items.forEach((ep) => used.add(ep.key));
    return { key: g.key, label: g.label, items };
  }).filter((g) => g.items.length);

  const rest = list.filter((ep) => !used.has(ep.key));
  if (rest.length) {
    groups.push({ key: 'other', label: '其他', items: rest });
  }
  return groups;
});

const showTokenSecret = (authType?: WaterAuthType) =>
  authType === 'BEARER' || authType === 'API_KEY' || authType === 'PASSWORD_LOGIN';
const showPasswordFields = (authType?: WaterAuthType) => authType === 'BASIC' || authType === 'PASSWORD_LOGIN';
const secretLabel = (authType?: WaterAuthType) => {
  if (authType === 'API_KEY') return 'API Key';
  if (authType === 'PASSWORD_LOGIN') return '登录后 Token（可选，有自动登录后可留空）';
  return 'Bearer Token';
};
const authTypeLabel = (authType?: WaterAuthType) => (authType && AUTH_LABELS[authType]) || '未设置鉴权';

const platformName = (code?: string) => form.platforms?.find((p) => p.code === code)?.name || code || '';

const boundCount = (code: string) => form.endpoints.filter((ep) => ep.platformCode === code).length;

const isEndpointLockedByOther = (row: WaterEndpointConfig, platformCode: string) =>
  !!row.platformCode && row.platformCode !== platformCode;

const endpointRowClass = ({ row }: { row: WaterEndpointConfig }) => {
  if (!currentPlatform.value) return '';
  if (row.platformCode === currentPlatform.value.code) return 'row-mine';
  if (row.platformCode) return 'row-other';
  return 'row-free';
};

const toggleEndpointBind = (row: WaterEndpointConfig, platformCode: string, checked: boolean) => {
  if (checked) {
    if (isEndpointLockedByOther(row, platformCode)) {
      proxy?.$modal.msgWarning(`接口「${row.name}」已被「${platformName(row.platformCode)}」占用`);
      return;
    }
    row.platformCode = platformCode;
    return;
  }
  if (row.platformCode === platformCode) {
    row.platformCode = '';
  }
};

const addPlatform = () => {
  if (!form.platforms) form.platforms = [];
  const seq = form.platforms.length + 1;
  let code = `P${seq}`;
  while (form.platforms.some((p) => p.code === code)) {
    code = `P${Date.now().toString().slice(-6)}`;
  }
  form.platforms.push({
    code,
    name: `平台${seq}`,
    enabled: true,
    baseUrl: '',
    timeoutMs: form.timeoutMs || 8000,
    authType: 'BEARER',
    authSecret: '',
    username: '',
    password: '',
    tokenUrl: '',
    remark: ''
  });
  activePlatformCode.value = code;
  configTab.value = 'platform';
};

const removePlatform = async (code: string) => {
  await proxy?.$modal.confirm('删除该平台后，其已绑定接口将变为未绑定。确认删除？');
  form.endpoints.forEach((ep) => {
    if (ep.platformCode === code) ep.platformCode = '';
  });
  form.platforms = (form.platforms || []).filter((p) => p.code !== code);
  activePlatformCode.value = form.platforms[0]?.code || '';
};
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
  pay: [{ key: 'accountNo', label: '户号', placeholder: '0101028831' }],
  waterBill: [{ key: 'accountNo', label: '户号', placeholder: '0101028831' }],
  outage: [{ key: 'accountNo', label: '户号', placeholder: '0101028831', required: true }],
  outageMap: [],
  affectedUsersGis: [],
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
    { key: 'ticketNo', label: '平台工单号(LSH)', placeholder: '自动生成可改', required: true },
    { key: 'callerNumber', label: '联系电话(LXDH)', placeholder: '13909710001', required: true },
    { key: 'contactName', label: '联系人(LXR)', placeholder: '张三', required: true },
    { key: 'address', label: '地址(DZ)', placeholder: '城东区五四大街12号', required: true },
    { key: 'district', label: '区域(QY)', placeholder: '城东区' },
    { key: 'bizCategory', label: '工单类型(WTLX)', placeholder: '业务报修' },
    { key: 'bizTopic', label: '主题(YWZT)', placeholder: '管道故障' },
    { key: 'callSource', label: '来源编码(LY)', placeholder: 'USER' },
    { key: 'issueDescription', label: '问题描述(WTMS)', placeholder: '配置页连通性试推送', required: true },
    { key: 'urgency', label: '紧急程度(JJCD)', placeholder: '一般' },
    { key: 'suggestedDeptCode', label: '转办部门编码', placeholder: 'D220', required: true },
    { key: 'suggestedDeptName', label: '转办部门名称', placeholder: '管网管理部' },
    { key: 'accountNo', label: '户号', placeholder: '0101028831' },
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
    { key: 'responseID', label: 'responseID 工单编号', placeholder: 'TK202612181137079706', required: true },
    { key: 'responseState', label: 'responseState 状态', placeholder: '已签收', required: true },
    { key: 'responseUpdateTime', label: 'responseUpdateTime', placeholder: 'yyyyMMddHHmmss', required: true }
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
  pay: { accountNo: '0101028831' },
  waterBill: { accountNo: '0101028831' },
  outage: { accountNo: '0101028831' },
  outageMap: {},
  affectedUsersGis: {},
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
    contactName: '张三',
    district: '城东区',
    callSource: 'USER',
    bizCategory: '业务报修',
    bizTopic: '管道故障',
    issueDescription: '配置页连通性试推送',
    urgency: '一般',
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
    responseID: 'DEMO0001',
    responseState: '已签收',
    responseUpdateTime: ''
  },
  ticketStatus: { ticketNo: 'DEMO0001', externalTicketNo: '' }
};

const probeFields = computed(() => PROBE_SCHEMAS[probeApiKey.value] || []);

function createDefaultForm(): WaterIntegrationConfig {
  return {
    ...createDefaultWaterConfig(),
    platforms: DEFAULT_WATER_PLATFORMS.map((item) => ({ ...item })),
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
    defaults.responseUpdateTime = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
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
  loading.value = true;
  try {
    Object.assign(form, await getWaterIntegrationConfig());
    if (!form.platforms?.some((p) => p.code === activePlatformCode.value)) {
      activePlatformCode.value = form.platforms?.[0]?.code || 'P1';
    }
    lastProbe.value = undefined;
  } finally {
    loading.value = false;
  }
};

const save = async () => {
  if (form.mode === 'REAL') {
    const bound = form.endpoints.filter((ep) => ep.enabled && ep.platformCode);
    const missingUrl = bound.find((ep) => {
      const p = form.platforms?.find((x) => x.code === ep.platformCode);
      return !p?.baseUrl?.trim();
    });
    if (missingUrl) {
      proxy?.$modal.msgError(`正式模式：能力「${missingUrl.name}」绑定的平台请填写 Base URL`);
      return;
    }
  }
  saving.value = true;
  try {
    const saved = await updateWaterIntegrationConfig({
      ...form,
      platforms: (form.platforms || []).map((item) => ({ ...item })),
      endpoints: form.endpoints.map((item) => ({ ...item }))
    });
    Object.assign(form, saved);
    if (!form.platforms?.some((p) => p.code === activePlatformCode.value)) {
      activePlatformCode.value = form.platforms?.[0]?.code || 'P1';
    }
    proxy?.$modal.msgSuccess('供水对接配置已保存到后端');
  } finally {
    saving.value = false;
  }
};

const resetConfig = async () => {
  await proxy?.$modal.confirm('确认恢复默认配置？当前填写将丢失。');
  Object.assign(form, await resetWaterIntegrationConfig());
  activePlatformCode.value = form.platforms?.[0]?.code || 'P1';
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
    await updateWaterIntegrationConfig({
      ...form,
      platforms: (form.platforms || []).map((item) => ({ ...item })),
      endpoints: form.endpoints.map((item) => ({ ...item }))
    });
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
.water-page {
  --ink: #303133;
  --muted: #909399;
  --line: #e4e7ed;
  --soft: #f5f7fa;
  --brand: var(--el-color-primary);
  --brand-soft: var(--el-color-primary-light-9);
  display: flex;
  flex-direction: column;
  height: calc(100vh - 84px);
  min-height: 0;
  overflow: hidden;
}

.water-shell {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
  background: #fff;
  border: 1px solid var(--line);
  border-radius: 8px;
  padding: 18px 20px 12px;
  overflow: hidden;
}

.water-sticky {
  flex-shrink: 0;
  padding-bottom: 4px;
  background: #fff;
  z-index: 2;
}

.water-scroll {
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding-right: 4px;
  padding-bottom: 8px;
}

.water-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 14px;

  h3 {
    margin: 0 0 4px;
    font-size: 17px;
    font-weight: 700;
    color: var(--ink);
    line-height: 1.3;
  }

  p {
    margin: 0;
    font-size: 13px;
    color: var(--muted);
    line-height: 1.5;
  }

  &__actions {
    display: flex;
    flex-shrink: 0;
    gap: 8px;
  }
}

.global-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px 20px;
  padding: 10px 14px;
  margin-bottom: 14px;
  background: var(--soft);
  border: 1px solid var(--line);
  border-radius: 8px;
}

.global-bar__stats {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.stat {
  display: inline-flex;
  align-items: center;
  height: 24px;
  padding: 0 10px;
  border-radius: 12px;
  background: #fff;
  border: 1px solid var(--line);
  font-size: 12px;
  color: var(--ink);
  line-height: 1;

  &.is-ok {
    color: var(--el-color-success);
    border-color: var(--el-color-success-light-5);
    background: var(--el-color-success-light-9);
  }

  &.is-warn {
    color: var(--el-color-warning);
    border-color: var(--el-color-warning-light-5);
    background: var(--el-color-warning-light-9);
  }

  &.is-muted {
    color: var(--muted);
  }
}

.global-bar__fields {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 12px 16px;
  flex: 1;
  justify-content: flex-end;
  min-width: 0;
}

.g-field {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;

  label {
    flex-shrink: 0;
    font-size: 12px;
    color: var(--muted);
    white-space: nowrap;
  }

  &--wide {
    flex: 1 1 220px;
    max-width: 360px;
  }
}

.g-unit {
  font-size: 12px;
  color: var(--muted);
}

.callback-panel {
  margin: 0 0 14px;
  padding: 14px 16px 12px;
  border-radius: 10px;
  background: #f7faff;
  border: 1px solid #d6e4ff;
  box-shadow: none;

  &__kicker {
    margin-bottom: 4px;
    color: var(--brand);
    font-size: 12px;
    font-weight: 700;
  }

  &__head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 12px;
    margin-bottom: 12px;

    h4 {
      margin: 0;
      font-size: 15px;
      color: var(--ink);
    }

    p {
      margin: 4px 0 0;
      font-size: 12px;
      color: var(--muted);
      line-height: 1.5;
    }
  }

  &__grid {
    display: grid;
    grid-template-columns: minmax(0, 1.4fr) minmax(220px, 0.8fr);
    gap: 12px;
    align-items: end;
  }

  &__more {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    margin-top: 10px;
    padding: 0;
    border: 0;
    background: transparent;
    color: var(--brand);
    font-size: 12px;
    cursor: pointer;

    span {
      display: inline-block;
      transition: transform 0.15s ease;

      &.open {
        transform: rotate(90deg);
      }
    }
  }

  &__tags {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    flex-shrink: 0;
  }

  &__field {
    label {
      display: block;
      margin-bottom: 6px;
      font-size: 12px;
      color: var(--muted);
    }
  }

  &__url-box {
    padding: 10px 12px;
    border-radius: 8px;
    background: var(--soft);
    border: 1px dashed var(--line);

    label {
      font-size: 12px;
      color: var(--muted);
    }

    code {
      display: block;
      margin-top: 6px;
      color: var(--brand);
      font-size: 13px;
      word-break: break-all;
      line-height: 1.45;
    }
  }

  &__url-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }

  &__sample {
    padding: 10px 12px;
    border-radius: 8px;
    background: #fafbfc;
    border: 1px solid var(--line);
    font-size: 12px;
    color: var(--muted);

    ul {
      margin: 6px 0 0;
      padding-left: 18px;
      line-height: 1.7;
    }

    code {
      color: var(--ink);
      font-size: 11px;
    }

    pre {
      margin: 10px 0 0;
      padding: 10px 12px;
      border-radius: 6px;
      background: #fff;
      border: 1px solid var(--line);
      color: var(--ink);
      font-size: 12px;
      line-height: 1.5;
      overflow-x: auto;
    }
  }

  &__sample-title {
    font-weight: 600;
    color: var(--ink);
  }

  &__tip {
    margin: 0;
    font-size: 12px;
    color: var(--muted);
    line-height: 1.55;
  }
}

.platform-switch {
  margin-bottom: 8px;
  padding-top: 2px;
}

.platform-switch__label {
  display: flex;
  align-items: baseline;
  gap: 8px;
  margin-bottom: 8px;

  strong {
    font-size: 13px;
    color: var(--ink);
  }

  span {
    font-size: 12px;
    color: var(--muted);
  }
}

.platform-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.platform-tabs__split {
  width: 1px;
  align-self: stretch;
  margin: 4px 2px;
  background: var(--line);
}

.platform-tab--callback {
  border-style: dashed;
  background: #f7faff;
}

.platform-tab {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
  min-width: 132px;
  padding: 10px 14px;
  border: 1px solid var(--line);
  border-radius: 8px;
  background: #fff;
  cursor: pointer;
  text-align: left;
  transition: border-color 0.15s ease, box-shadow 0.15s ease, background 0.15s ease;

  &:hover {
    border-color: var(--el-color-primary-light-5);
  }

  &.active {
    border-color: var(--brand);
    background: var(--brand-soft);
    box-shadow: 0 0 0 1px var(--brand);
  }

  &.off .platform-tab__name {
    color: var(--muted);
  }

  &--add {
    align-items: center;
    justify-content: center;
    min-width: 110px;
    color: var(--brand);
    border-style: dashed;
    font-size: 13px;
    font-weight: 600;

    &:hover {
      background: var(--brand-soft);
    }
  }

  &__name {
    font-size: 13px;
    font-weight: 700;
    color: var(--ink);
    line-height: 1.3;
  }

  &__meta {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 12px;
    color: var(--muted);
    line-height: 1.2;

    i {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: #c0c4cc;

      &.on {
        background: var(--el-color-success);
      }
    }
  }
}

.work-panel {
  margin-bottom: 12px;
  padding: 14px 16px 16px;
  border: 1px solid var(--line);
  border-radius: 8px;
  background: #fff;

  &--empty {
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 240px;
  }

  &__head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 12px;
    margin-bottom: 12px;

    h4 {
      margin: 0 0 2px;
      font-size: 14px;
      font-weight: 700;
      color: var(--ink);
      line-height: 1.35;
    }

    p {
      margin: 0;
      font-size: 12px;
      color: var(--muted);
      line-height: 1.45;
    }
  }
}

.auth-form {
  :deep(.el-form-item) {
    margin-bottom: 0;
  }

  :deep(.el-form-item__label) {
    margin-bottom: 4px !important;
    font-size: 12px;
    color: var(--muted);
    line-height: 1.2;
  }
}

.auth-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px 14px;

  &__span {
    grid-column: 1 / -1;
  }

  &__span2 {
    grid-column: span 2;
  }
}

.filter-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.filter-pill {
  border: 0;
  border-radius: 14px;
  background: transparent;
  padding: 4px 10px;
  color: var(--muted);
  font-size: 12px;
  cursor: pointer;
  line-height: 1.3;

  em {
    margin-left: 4px;
    font-style: normal;
    color: #c0c4cc;
  }

  &:hover {
    background: var(--el-fill-color-light);
    color: var(--ink);
  }

  &.active {
    background: var(--brand-soft);
    color: var(--brand);
    font-weight: 600;

    em {
      color: var(--brand);
    }
  }
}

.ep-group {
  & + & {
    margin-top: 14px;
  }

  &__title {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 8px;

    strong {
      font-size: 13px;
      color: var(--ink);
    }

    span {
      min-width: 18px;
      height: 18px;
      padding: 0 5px;
      border-radius: 9px;
      background: var(--soft);
      color: var(--muted);
      font-size: 11px;
      line-height: 18px;
      text-align: center;
    }
  }
}

.endpoint-table {
  width: 100%;

  :deep(.row-free) {
    color: var(--muted);
  }

  :deep(.row-other) {
    opacity: 0.65;
  }

  :deep(.row-mine) {
    background: var(--brand-soft);
  }

  :deep(.el-table__header th) {
    background: #fafafa;
  }
}

.fold-panel {
  border: 1px solid var(--line);
  border-radius: 8px;
  overflow: hidden;
  background: #fff;
}

.fold-panel__toggle {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 10px;
  width: 100%;
  border: 0;
  background: var(--soft);
  padding: 12px 14px;
  cursor: pointer;
  text-align: left;

  strong {
    font-size: 13px;
    color: var(--ink);
  }

  &:hover {
    background: var(--el-fill-color-light);
  }
}

.fold-panel__arrow {
  display: inline-block;
  width: 14px;
  color: var(--muted);
  font-size: 16px;
  font-weight: 700;
  line-height: 1;
  transition: transform 0.15s ease;

  &.open {
    transform: rotate(90deg);
  }
}

.fold-panel__hint {
  font-size: 12px;
  color: var(--muted);
}

.fold-panel__body {
  padding: 12px 14px 14px;
  border-top: 1px solid var(--line);
}

.fold-actions {
  margin-top: 10px;
}

.hint {
  margin: 0 0 12px;
  font-size: 12px;
  color: var(--muted);
  line-height: 1.55;
}

.muted {
  color: var(--muted);
  font-size: 12px;
}

.mb-3 {
  margin-bottom: 12px;
}

.probe-result {
  margin-top: 14px;
  padding: 12px 14px;
  border-radius: 8px;
  border: 1px solid var(--line);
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
    color: var(--muted);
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

@media (max-width: 960px) {
  .water-top {
    flex-direction: column;
  }

  .global-bar__fields {
    justify-content: flex-start;
  }

  .auth-grid {
    grid-template-columns: 1fr;

    &__span2 {
      grid-column: 1;
    }
  }

  .callback-panel__grid {
    grid-template-columns: 1fr;
  }
}

@media (min-width: 961px) and (max-width: 1200px) {
  .auth-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));

    &__span2 {
      grid-column: 1 / -1;
    }
  }
}
</style>

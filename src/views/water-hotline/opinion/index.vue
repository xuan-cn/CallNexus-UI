<template>
  <div class="opinion-page">
    <section class="hero" :class="`is-${dutyTone}`">
      <div class="hero__main">
        <div class="hero__icon">
          <el-icon><WarningFilled /></el-icon>
        </div>
        <div class="hero__copy">
          <div class="hero__title-row">
            <h2>舆情分析前置预警</h2>
            <span class="status-pill" :class="`is-${dutyTone}`">{{ dutyText }}</span>
            <span class="date-pill">{{ todayLabel }}</span>
          </div>
          <p>用工单统计盯片区、主题和办理异常，形成当日值班简报</p>
        </div>
      </div>
      <div class="hero__actions">
        <el-button
          v-hasPermi="['callcenter:water-opinion:scan', 'callcenter:water-opinion:view']"
          type="primary"
          :icon="Aim"
          :loading="scanning"
          @click="scanNow(false)"
        >
          立即扫描
        </el-button>
        <el-button :icon="Refresh" :loading="loading" @click="reload">刷新</el-button>
      </div>
    </section>

    <section class="kpi-row">
      <article
        v-for="item in kpiCards"
        :key="item.key"
        class="kpi-card"
        :class="[`is-${item.key}`, { on: isKpiActive(item) }]"
        @click="onKpiClick(item)"
      >
        <span class="kpi-card__icon">
          <el-icon><component :is="item.icon" /></el-icon>
        </span>
        <div class="kpi-card__copy">
          <span class="kpi-card__label">{{ item.label }}</span>
          <em>{{ item.hint }}</em>
        </div>
        <strong>{{ item.value }}</strong>
      </article>
    </section>

    <section class="brief-panel" :class="`is-${dutyTone}`">
      <header class="panel-head">
        <div class="panel-head__title">
          <span class="panel-head__mark"></span>
          <h3>当日简报</h3>
          <span class="panel-head__sub">{{ briefing.day || todayLabel }}</span>
        </div>
        <el-button link type="primary" :icon="CopyDocument" @click="copyBrief">复制简报</el-button>
      </header>
      <p class="brief-text">{{ briefing.text || '扫描后生成当日预警简报' }}</p>
    </section>

    <section v-if="latestAlerts.length" class="latest-panel">
      <header class="panel-head">
        <div class="panel-head__title">
          <span class="panel-head__mark is-warn"></span>
          <h3>待盯预警</h3>
          <span class="panel-head__sub">最近未关闭 {{ latestAlerts.length }} 条</span>
        </div>
      </header>
      <div class="latest-list">
        <article
          v-for="row in latestAlerts"
          :key="row.id"
          class="latest-item"
          :class="`is-${(row.alertLevel || '').toLowerCase()}`"
          @click="focusAlert(row)"
        >
          <div class="latest-item__top">
            <el-tag :type="levelType(row.alertLevel)" size="small" effect="light">{{ levelLabel(row.alertLevel) }}</el-tag>
            <strong>{{ row.ruleName || '预警' }}</strong>
            <span>{{ statusLabel(row.status) }}</span>
          </div>
          <p>{{ row.summary || '暂无摘要' }}</p>
          <div class="latest-item__foot">
            <span>{{ row.district || row.bizTopic || row.bizCategory || '全市' }}</span>
            <span>{{ formatTime(row.triggeredAt) }}</span>
          </div>
        </article>
      </div>
    </section>

    <section class="main-panel">
      <el-tabs v-model="activeTab" @tab-change="loadActive">
        <el-tab-pane name="alerts">
          <template #label>
            <span class="tab-label">预警台账 <em>{{ alertTotal }}</em></span>
          </template>
          <div class="toolbar">
            <el-select v-model="alertQuery.status" clearable placeholder="全部状态" @change="loadAlerts">
              <el-option label="待确认" value="OPEN" />
              <el-option label="已确认" value="ACKNOWLEDGED" />
              <el-option label="已转办" value="TRANSFERRED" />
              <el-option label="已关闭" value="CLOSED" />
            </el-select>
            <el-select v-model="alertQuery.alertLevel" clearable placeholder="全部等级" @change="loadAlerts">
              <el-option label="关注" value="WATCH" />
              <el-option label="预警" value="WARN" />
              <el-option label="紧急" value="URGENT" />
            </el-select>
            <el-input
              v-model="alertQuery.keyword"
              clearable
              :prefix-icon="Search"
              placeholder="规则 / 片区 / 主题"
              @keyup.enter="loadAlerts"
            />
            <el-button type="primary" :icon="Search" @click="loadAlerts">查询</el-button>
            <el-button @click="resetAlerts">重置</el-button>
          </div>

          <div v-if="!alertLoading && !alerts.length" class="empty-board">
            <div class="empty-board__icon">
              <el-icon><Bell /></el-icon>
            </div>
            <strong>{{ emptyTitle }}</strong>
            <p>{{ emptyHint }}</p>
            <el-button
              v-if="canScan && !hasAlertFilter"
              type="primary"
              :icon="Aim"
              :loading="scanning"
              @click="scanNow(false)"
            >
              立即扫描
            </el-button>
            <el-button v-else-if="hasAlertFilter" @click="resetAlerts">清空筛选</el-button>
          </div>

          <el-table
            v-else
            v-loading="alertLoading"
            :data="alerts"
            size="small"
            stripe
            :row-class-name="alertRowClass"
          >
            <el-table-column label="等级" width="84">
              <template #default="{ row }">
                <el-tag :type="levelType(row.alertLevel)" size="small" effect="light">{{ levelLabel(row.alertLevel) }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="ruleName" label="规则" min-width="150" show-overflow-tooltip />
            <el-table-column prop="district" label="片区" width="100" show-overflow-tooltip>
              <template #default="{ row }">{{ row.district || '—' }}</template>
            </el-table-column>
            <el-table-column label="类别/主题" min-width="130" show-overflow-tooltip>
              <template #default="{ row }">{{ row.bizTopic || row.bizCategory || '—' }}</template>
            </el-table-column>
            <el-table-column label="当前/对比" width="118">
              <template #default="{ row }">
                <span class="value-pair">
                  <b>{{ num(row.currentValue) }}</b>
                  <i>/</i>
                  <span>{{ num(row.baselineValue) }}</span>
                </span>
              </template>
            </el-table-column>
            <el-table-column label="升幅" width="80">
              <template #default="{ row }">{{ formatRate(row.changeRate) }}</template>
            </el-table-column>
            <el-table-column prop="summary" label="摘要" min-width="220" show-overflow-tooltip />
            <el-table-column label="状态" width="92">
              <template #default="{ row }">
                <el-tag :type="statusType(row.status)" size="small" effect="plain">{{ statusLabel(row.status) }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="触发时间" width="160">
              <template #default="{ row }">{{ formatTime(row.triggeredAt) }}</template>
            </el-table-column>
            <el-table-column label="操作" width="220" fixed="right">
              <template #default="{ row }">
                <el-button link type="primary" @click="openTickets(row)">工单</el-button>
                <el-button
                  v-if="row.status === 'OPEN'"
                  v-hasPermi="['callcenter:water-opinion:handle']"
                  link
                  type="primary"
                  @click="openHandle(row, 'ACKNOWLEDGED')"
                >确认</el-button>
                <el-button
                  v-if="row.status !== 'CLOSED'"
                  v-hasPermi="['callcenter:water-opinion:handle']"
                  link
                  type="warning"
                  @click="openHandle(row, 'TRANSFERRED')"
                >转办</el-button>
                <el-button
                  v-if="row.status !== 'CLOSED'"
                  v-hasPermi="['callcenter:water-opinion:handle']"
                  link
                  type="danger"
                  @click="openHandle(row, 'CLOSED')"
                >关闭</el-button>
              </template>
            </el-table-column>
          </el-table>
          <pagination
            v-show="alertTotal > 0"
            v-model:page="alertQuery.pageNum"
            v-model:limit="alertQuery.pageSize"
            :total="alertTotal"
            :auto-scroll="false"
            @pagination="loadAlerts"
          />
        </el-tab-pane>

        <el-tab-pane name="rules">
          <template #label>
            <span class="tab-label">预警规则 <em>{{ rules.length }}</em></span>
          </template>
          <div v-loading="ruleLoading" class="rule-board">
            <el-table :data="rules" class="rule-table" empty-text="暂无预警规则">
              <el-table-column label="规则" min-width="280">
                <template #default="{ row }">
                  <div class="rule-name" :class="{ off: !row.enabled }">
                    <strong>{{ row.ruleName }}</strong>
                    <span>{{ metricLabel(row.metricCode) }} · {{ windowLabel(row.windowType) }} · {{ groupLabel(row.groupBy) }}</span>
                  </div>
                </template>
              </el-table-column>
              <el-table-column label="关注" width="88" align="center">
                <template #default="{ row }">{{ num(row.watchThreshold) }}</template>
              </el-table-column>
              <el-table-column label="预警" width="88" align="center">
                <template #default="{ row }">{{ num(row.warnThreshold) }}</template>
              </el-table-column>
              <el-table-column label="紧急" width="88" align="center">
                <template #default="{ row }">{{ num(row.urgentThreshold) }}</template>
              </el-table-column>
              <el-table-column label="升幅" width="88" align="center">
                <template #default="{ row }">{{ row.riseRate == null ? '—' : `${num(row.riseRate)}%` }}</template>
              </el-table-column>
              <el-table-column label="状态" width="88" align="center">
                <template #default="{ row }">
                  <span class="rule-state" :class="{ on: row.enabled }">{{ row.enabled ? '启用' : '停用' }}</span>
                </template>
              </el-table-column>
              <el-table-column label="操作" width="96" align="center" fixed="right">
                <template #default="{ row }">
                  <el-button v-if="canConfig" link type="primary" @click="openRule(row)">修改</el-button>
                  <span v-else class="rule-state">—</span>
                </template>
              </el-table-column>
            </el-table>
          </div>
        </el-tab-pane>
      </el-tabs>
    </section>

    <el-dialog v-model="handleVisible" :title="handleTitle" width="480px" destroy-on-close>
      <el-form label-width="84px">
        <el-form-item v-if="handleForm.status === 'TRANSFERRED'" label="转办对象" required>
          <el-input v-model="handleForm.transferredTo" maxlength="64" placeholder="如生产调度 / 城东营业所" />
        </el-form-item>
        <el-form-item :label="handleForm.status === 'ACKNOWLEDGED' ? '确认说明' : '处置说明'" :required="handleForm.status !== 'ACKNOWLEDGED'">
          <el-input v-model="handleForm.remark" type="textarea" :rows="3" maxlength="500" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="handleVisible = false">取消</el-button>
        <el-button type="primary" :loading="handling" @click="submitHandle">确定</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="ruleVisible" title="修改预警规则" width="520px" destroy-on-close>
      <el-form label-width="108px">
        <el-form-item label="规则名称"><el-input v-model="ruleForm.ruleName" maxlength="128" /></el-form-item>
        <el-form-item label="关注阈值"><el-input-number v-model="ruleForm.watchThreshold" :min="0" :step="1" /></el-form-item>
        <el-form-item label="预警阈值"><el-input-number v-model="ruleForm.warnThreshold" :min="0" :step="1" /></el-form-item>
        <el-form-item label="紧急阈值"><el-input-number v-model="ruleForm.urgentThreshold" :min="0" :step="1" /></el-form-item>
        <el-form-item label="升幅阈值%">
          <el-input-number v-model="ruleForm.riseRate" :min="0" :step="10" />
        </el-form-item>
        <el-form-item label="启用"><el-switch v-model="ruleForm.enabled" /></el-form-item>
        <el-form-item label="说明"><el-input v-model="ruleForm.remark" maxlength="500" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="ruleVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="submitRule">保存</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="ticketVisible" title="关联工单" width="520px">
      <el-empty v-if="!ticketLinks.length" description="暂无关联工单" />
      <ul v-else class="ticket-links">
        <li v-for="item in ticketLinks" :key="item.id">
          <el-button link type="primary" @click="goTicket(item.id)">{{ item.no }}</el-button>
        </li>
      </ul>
    </el-dialog>
  </div>
</template>

<script setup name="WaterOpinionAlert" lang="ts">
import {
  Aim,
  Bell,
  CopyDocument,
  Refresh,
  Search,
  View,
  Warning,
  WarningFilled
} from '@element-plus/icons-vue';
import {
  getWaterOpinionOverview,
  handleWaterOpinionAlert,
  listWaterOpinionRules,
  pageWaterOpinionAlerts,
  saveWaterOpinionRule,
  scanWaterOpinionAlerts,
  type WaterOpinionAlertVO,
  type WaterOpinionRuleVO
} from '@/api/callcenter/water-opinion';
import { checkPermi } from '@/utils/permission';

const router = useRouter();
const loading = ref(false);
const scanning = ref(false);
const alertLoading = ref(false);
const ruleLoading = ref(false);
const handling = ref(false);
const saving = ref(false);
const activeTab = ref('alerts');
const overview = ref<Record<string, any>>({});
const briefing = ref<Record<string, any>>({});
const alerts = ref<WaterOpinionAlertVO[]>([]);
const rules = ref<WaterOpinionRuleVO[]>([]);
const alertTotal = ref(0);
const alertQuery = reactive({
  pageNum: 1,
  pageSize: 10,
  status: '',
  alertLevel: '',
  keyword: ''
});
const handleVisible = ref(false);
const handleForm = reactive({ id: '' as string | number, status: 'ACKNOWLEDGED', transferredTo: '', remark: '' });
const ruleVisible = ref(false);
const ruleForm = reactive<WaterOpinionRuleVO>({});
const ticketVisible = ref(false);
const ticketLinks = ref<Array<{ id: string; no: string }>>([]);

const todayLabel = computed(() => {
  const now = new Date();
  const month = `${now.getMonth() + 1}`.padStart(2, '0');
  const day = `${now.getDate()}`.padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
});
const canScan = computed(() => checkPermi(['callcenter:water-opinion:scan', 'callcenter:water-opinion:view']));
const canConfig = computed(() => checkPermi(['callcenter:water-opinion:config']));
const latestAlerts = computed(() => (overview.value.latest || []).slice(0, 4) as WaterOpinionAlertVO[]);
const hasAlertFilter = computed(() => Boolean(alertQuery.status || alertQuery.alertLevel || alertQuery.keyword));
const dutyTone = computed(() => {
  if ((overview.value.urgentCount || 0) > 0) return 'urgent';
  if ((overview.value.warnCount || 0) > 0) return 'warn';
  if ((overview.value.watchCount || 0) > 0) return 'watch';
  return 'calm';
});
const dutyText = computed(() => {
  if (dutyTone.value === 'urgent') return '有紧急预警';
  if (dutyTone.value === 'warn') return '有预警待核实';
  if (dutyTone.value === 'watch') return '有关注事项';
  return '当前平稳';
});
const emptyTitle = computed(() => (hasAlertFilter.value ? '没有符合条件的预警' : '今日暂无预警'));
const emptyHint = computed(() =>
  hasAlertFilter.value ? '换个状态、等级或关键词再查一次' : '扫描后会自动识别诉求聚集和办理异常'
);
const kpiCards = computed(() => [
  { key: 'watch', label: '关注', value: overview.value.watchCount || 0, hint: '值班留意', icon: View, level: 'WATCH' },
  { key: 'warn', label: '预警', value: overview.value.warnCount || 0, hint: '尽快核实', icon: Warning, level: 'WARN' },
  { key: 'urgent', label: '紧急', value: overview.value.urgentCount || 0, hint: '优先处置', icon: WarningFilled, level: 'URGENT' },
  { key: 'open', label: '未关闭', value: overview.value.openCount || 0, hint: '待办预警', icon: Bell, level: '' }
]);

const handleTitle = computed(() => {
  if (handleForm.status === 'TRANSFERRED') return '转办预警';
  if (handleForm.status === 'CLOSED') return '关闭预警';
  return '确认预警';
});

const metricMap: Record<string, string> = {
  COMPLAIN_BURST: '投诉聚集',
  REPAIR_BURST: '报修聚集',
  OUTAGE_BURST: '停水咨询聚集',
  CONSULT_BURST: '咨询聚集',
  TOPIC_HOT: '主题热点',
  UNSAT_COUNT: '不满意',
  RESEND_COUNT: '二次流转',
  COMPLAIN_DAY_RISE: '投诉日升高'
};

const num = (value?: number) => {
  if (value == null || Number.isNaN(Number(value))) return '0';
  const next = Number(value);
  return Number.isInteger(next) ? String(next) : String(next);
};
const metricLabel = (code?: string) => metricMap[code || ''] || code || '—';
const windowLabel = (window?: string) => (window === 'H2' ? '近2小时' : '当日');
const groupLabel = (group?: string) => ({ DISTRICT: '按片区', TOPIC: '按主题', ALL: '全市' })[group || ''] || '按片区';
const levelLabel = (level?: string) => ({ WATCH: '关注', WARN: '预警', URGENT: '紧急' })[level || ''] || level || '—';
const statusLabel = (status?: string) =>
  ({ OPEN: '待确认', ACKNOWLEDGED: '已确认', TRANSFERRED: '已转办', CLOSED: '已关闭' })[status || ''] || status || '—';
const levelType = (level?: string) => (level === 'URGENT' ? 'danger' : level === 'WARN' ? 'warning' : 'info');
const statusType = (status?: string) =>
  ({ OPEN: 'danger', ACKNOWLEDGED: 'warning', TRANSFERRED: 'primary', CLOSED: 'info' })[status || ''] || 'info';
const formatRate = (value?: number) => (value == null ? '—' : `${num(value)}%`);
const formatTime = (value?: string) => {
  if (!value) return '—';
  return String(value).replace('T', ' ').slice(0, 19);
};
const isKpiActive = (item: { key: string; level: string }) => {
  if (item.key === 'open') return activeTab.value === 'alerts' && !alertQuery.alertLevel && !alertQuery.status;
  return alertQuery.alertLevel === item.level;
};

const loadOverview = async () => {
  const { data } = await getWaterOpinionOverview();
  overview.value = data || {};
  briefing.value = data?.briefing || {};
};

const loadAlerts = async () => {
  alertLoading.value = true;
  try {
    const response: any = await pageWaterOpinionAlerts(alertQuery);
    alerts.value = response.rows || [];
    alertTotal.value = response.total || 0;
  } finally {
    alertLoading.value = false;
  }
};

const loadRules = async () => {
  ruleLoading.value = true;
  try {
    const { data } = await listWaterOpinionRules();
    rules.value = data || [];
  } finally {
    ruleLoading.value = false;
  }
};

const loadActive = () => (activeTab.value === 'rules' ? loadRules() : loadAlerts());

const reload = async () => {
  loading.value = true;
  try {
    await Promise.all([loadOverview(), loadAlerts(), loadRules()]);
  } finally {
    loading.value = false;
  }
};

const scanNow = async (silent = false) => {
  if (!canScan.value) return;
  scanning.value = true;
  try {
    const { data } = await scanWaterOpinionAlerts();
    if (!silent) {
      ElMessage.success(`扫描完成，新增 ${data?.created || 0} 条，更新 ${data?.updated || 0} 条`);
    }
    await reload();
  } finally {
    scanning.value = false;
  }
};

const resetAlerts = () => {
  alertQuery.status = '';
  alertQuery.alertLevel = '';
  alertQuery.keyword = '';
  alertQuery.pageNum = 1;
  loadAlerts();
};

const onKpiClick = (item: { key: string; level: string }) => {
  activeTab.value = 'alerts';
  alertQuery.pageNum = 1;
  if (item.key === 'open') {
    alertQuery.alertLevel = '';
    alertQuery.status = '';
  } else {
    alertQuery.status = '';
    alertQuery.alertLevel = item.level;
  }
  loadAlerts();
};

const focusAlert = (row: WaterOpinionAlertVO) => {
  activeTab.value = 'alerts';
  alertQuery.keyword = row.ruleName || '';
  alertQuery.alertLevel = row.alertLevel || '';
  alertQuery.pageNum = 1;
  loadAlerts();
};

const alertRowClass = ({ row }: { row: WaterOpinionAlertVO }) => {
  if (row.alertLevel === 'URGENT') return 'row-urgent';
  if (row.alertLevel === 'WARN') return 'row-warn';
  return '';
};

const openHandle = (row: WaterOpinionAlertVO, status: string) => {
  handleForm.id = row.id || '';
  handleForm.status = status;
  handleForm.transferredTo = '';
  handleForm.remark = '';
  handleVisible.value = true;
};

const submitHandle = async () => {
  if (handleForm.status === 'TRANSFERRED' && !handleForm.transferredTo.trim()) {
    ElMessage.warning('请填写转办对象');
    return;
  }
  if (handleForm.status !== 'ACKNOWLEDGED' && !handleForm.remark.trim()) {
    ElMessage.warning('请填写处置说明');
    return;
  }
  handling.value = true;
  try {
    await handleWaterOpinionAlert(handleForm.id, handleForm);
    ElMessage.success('已更新预警状态');
    handleVisible.value = false;
    await reload();
  } finally {
    handling.value = false;
  }
};

const openRule = (row: WaterOpinionRuleVO) => {
  Object.assign(ruleForm, row);
  ruleVisible.value = true;
};

const submitRule = async () => {
  if (!String(ruleForm.ruleName || '').trim()) {
    ElMessage.warning('请填写规则名称');
    return;
  }
  saving.value = true;
  try {
    await saveWaterOpinionRule(ruleForm);
    ElMessage.success('规则已保存');
    ruleVisible.value = false;
    await loadRules();
  } finally {
    saving.value = false;
  }
};

const openTickets = (row: WaterOpinionAlertVO) => {
  const ids = String(row.ticketIds || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
  const nos = String(row.ticketNos || '')
    .split(',')
    .map((item) => item.trim());
  ticketLinks.value = ids.map((id, index) => ({ id, no: nos[index] || id }));
  ticketVisible.value = true;
};

const goTicket = (id: string) => {
  ticketVisible.value = false;
  router.push(`/callcenter/ticket/process/${id}`);
};

const copyBrief = async () => {
  const text = String(briefing.value.text || '');
  if (!text) return;
  await navigator.clipboard.writeText(text);
  ElMessage.success('简报已复制');
};

onMounted(async () => {
  await reload();
  if (canScan.value) {
    await scanNow(true).catch(() => undefined);
  }
});
</script>

<style scoped lang="scss">
.opinion-page {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
  min-height: calc(100vh - 118px);
  padding: 14px;
  color: #1f2937;
  background: #f4f7fb;
}

.hero,
.brief-panel,
.latest-panel,
.main-panel,
.kpi-card {
  border: 1px solid #e6edf5;
  background: #fff;
}

.hero {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 18px 20px;
  border-radius: 14px;
  background:
    radial-gradient(circle at 0 0, rgba(254, 226, 226, 0.7), transparent 36%),
    #fff;
}

.hero.is-calm {
  background:
    radial-gradient(circle at 0 0, rgba(220, 252, 231, 0.8), transparent 38%),
    #fff;
}

.hero.is-warn {
  background:
    radial-gradient(circle at 0 0, rgba(254, 243, 199, 0.9), transparent 38%),
    #fff;
}

.hero.is-urgent {
  background:
    radial-gradient(circle at 0 0, rgba(254, 226, 226, 0.95), transparent 40%),
    #fff;
}

.hero__main,
.hero__title-row,
.hero__actions,
.toolbar,
.panel-head,
.panel-head__title,
.latest-item__top,
.latest-item__foot,
.tab-label {
  display: flex;
  align-items: center;
  gap: 8px;
}

.hero__main {
  min-width: 0;
  gap: 14px;
}

.hero__icon {
  display: grid;
  place-items: center;
  width: 46px;
  height: 46px;
  border-radius: 14px;
  color: #fff;
  background: linear-gradient(135deg, #ef4444, #f97316);
  font-size: 22px;
  box-shadow: 0 8px 18px rgba(239, 68, 68, 0.18);
}

.hero.is-calm .hero__icon {
  background: linear-gradient(135deg, #16a34a, #0ea5e9);
  box-shadow: 0 8px 18px rgba(14, 165, 233, 0.16);
}

.hero__title-row h2 {
  margin: 0;
  font-size: 20px;
  font-weight: 750;
  letter-spacing: -0.02em;
}

.hero__copy p {
  margin: 6px 0 0;
  color: #64748b;
  font-size: 13px;
}

.status-pill,
.date-pill {
  padding: 2px 9px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 650;
}

.status-pill.is-calm {
  color: #15803d;
  background: #ecfdf3;
}

.status-pill.is-watch {
  color: #475569;
  background: #f1f5f9;
}

.status-pill.is-warn {
  color: #b45309;
  background: #fffbeb;
}

.status-pill.is-urgent {
  color: #b91c1c;
  background: #fef2f2;
}

.date-pill {
  color: #64748b;
  background: #f8fafc;
}

.hero__actions,
.panel-head {
  justify-content: space-between;
}

.kpi-row {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
}

.kpi-card {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  min-height: 52px;
  padding: 8px 12px;
  border-radius: 12px;
  cursor: pointer;
  transition: border-color 0.15s ease, transform 0.15s ease, box-shadow 0.15s ease;

  &:hover,
  &.on {
    border-color: color-mix(in srgb, var(--tone) 42%, #fff);
    box-shadow: 0 8px 16px rgba(15, 23, 42, 0.05);
    transform: translateY(-1px);
  }

  strong {
    margin-left: auto;
    color: var(--tone, #0f172a);
    font-size: 22px;
    font-weight: 760;
    line-height: 1;
    font-variant-numeric: tabular-nums;
  }
}

.kpi-card.is-watch {
  --tone: #64748b;
}

.kpi-card.is-warn {
  --tone: #d97706;
}

.kpi-card.is-urgent {
  --tone: #dc2626;
}

.kpi-card.is-open {
  --tone: #2563eb;
}

.kpi-card__copy {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;

  em {
    color: #94a3b8;
    font-size: 12px;
    font-style: normal;
    white-space: nowrap;
  }
}

.kpi-card__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  width: 28px;
  height: 28px;
  border-radius: 8px;
  color: var(--tone);
  background: color-mix(in srgb, var(--tone) 12%, #fff);
}

.kpi-card__label {
  color: #334155;
  font-size: 13px;
  font-weight: 650;
  line-height: 1.2;
}

.brief-panel,
.latest-panel,
.main-panel {
  padding: 16px 18px 18px;
  border-radius: 14px;
}

.brief-panel.is-calm {
  background: linear-gradient(180deg, #f8fffb, #fff);
}

.brief-panel.is-warn,
.brief-panel.is-urgent {
  background: linear-gradient(180deg, #fffaf3, #fff);
}

.panel-head {
  margin-bottom: 10px;
}

.panel-head__title h3 {
  margin: 0;
  font-size: 15px;
  font-weight: 700;
}

.panel-head__mark {
  width: 3px;
  height: 14px;
  border-radius: 3px;
  background: linear-gradient(180deg, #60a5fa, #2563eb);
}

.panel-head__mark.is-warn {
  background: linear-gradient(180deg, #fb923c, #ea580c);
}

.panel-head__sub {
  color: #94a3b8;
  font-size: 12px;
}

.brief-text {
  margin: 0;
  color: #334155;
  font-size: 13px;
  line-height: 1.8;
}

.latest-list {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.latest-item {
  padding: 12px;
  border: 1px solid #ebeef5;
  border-radius: 10px;
  background: #fafafa;
  cursor: pointer;

  p {
    margin: 8px 0;
    color: #475569;
    font-size: 13px;
    line-height: 1.55;
  }
}

.latest-item.is-warn {
  background: #fffbeb;
  border-color: #fde68a;
}

.latest-item.is-urgent {
  background: #fef2f2;
  border-color: #fecaca;
}

.latest-item__top {
  strong {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 13px;
  }

  span:last-child {
    color: #94a3b8;
    font-size: 12px;
  }
}

.latest-item__foot {
  justify-content: space-between;
  color: #94a3b8;
  font-size: 12px;
}

.tab-label em {
  min-width: 18px;
  padding: 0 6px;
  border-radius: 999px;
  background: #f1f5f9;
  color: #64748b;
  font-size: 12px;
  font-style: normal;
  line-height: 18px;
  text-align: center;
}

.toolbar {
  flex-wrap: wrap;
  margin-bottom: 14px;
  padding: 10px;
  border-radius: 10px;
  background: #f8fafc;
}

.toolbar .el-select,
.toolbar .el-input {
  width: 180px;
}

.empty-board {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 240px;
  padding: 28px 16px;
  border: 1px dashed #dbe4f0;
  border-radius: 12px;
  background: #fbfdff;
  text-align: center;

  strong {
    margin-top: 12px;
    font-size: 16px;
  }

  p {
    margin: 6px 0 16px;
    color: #64748b;
    font-size: 13px;
  }
}

.empty-board__icon {
  display: grid;
  place-items: center;
  width: 52px;
  height: 52px;
  border-radius: 16px;
  color: #2563eb;
  background: #eff6ff;
  font-size: 24px;
}

.value-pair {
  display: inline-flex;
  align-items: baseline;
  gap: 4px;
  font-variant-numeric: tabular-nums;

  b {
    color: #0f172a;
  }

  i,
  span {
    color: #94a3b8;
    font-style: normal;
  }
}

.rule-board {
  min-height: 160px;
}

.rule-name {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 4px 0;

  strong {
    color: #1f2937;
    font-size: 14px;
    font-weight: 650;
    line-height: 1.4;
  }

  span {
    color: #94a3b8;
    font-size: 12px;
    line-height: 1.5;
  }

  &.off {
    opacity: 0.62;
  }
}

.rule-state {
  color: #94a3b8;
  font-size: 13px;

  &.on {
    color: #15803d;
  }
}

.ticket-links {
  margin: 0;
  padding-left: 18px;
}

:deep(.el-tabs__header) {
  margin-bottom: 14px;
}

:deep(.el-tabs__item) {
  font-weight: 650;
}

:deep(.el-table) {
  --el-table-header-bg-color: #f8fafc;
  border-radius: 10px;
}

:deep(.rule-table .el-table__cell) {
  padding: 12px 0;
}

:deep(.rule-table .cell) {
  line-height: 1.4;
}

:deep(.row-warn) {
  --el-table-tr-bg-color: #fffbeb;
}

:deep(.row-urgent) {
  --el-table-tr-bg-color: #fef2f2;
}

@media (max-width: 1100px) {
  .kpi-row,
  .latest-list {
    grid-template-columns: 1fr 1fr;
  }
}

@media (max-width: 720px) {
  .kpi-row,
  .latest-list {
    grid-template-columns: 1fr;
  }

  .hero {
    flex-direction: column;
    align-items: stretch;
  }
}
</style>

<template>
  <div class="dashboard" :class="{ 'is-loading': loading }">
    <section class="page-head">
      <div class="page-head-glow" aria-hidden="true" />
      <div class="page-head-mesh" aria-hidden="true" />
      <div class="page-head-copy">
        <div class="eyebrow"><span class="live-dot"></span>{{ periodKicker }}</div>
        <h1>智能客服业务看板</h1>
        <p>待办 / 未分配看当前存量；时段切换只影响新增与话务发生量。</p>
      </div>
      <div class="page-head-aside">
        <div class="page-head-meta">
          <span class="date-chip">{{ currentDate }}</span>
          <el-button type="primary" size="small" :icon="Refresh" :loading="loading" @click="refreshDashboard">
            刷新
          </el-button>
        </div>
        <div class="period-filter">
          <span class="period-hint">发生量时段</span>
          <el-radio-group v-model="periodMode" size="small" @change="handlePeriodModeChange">
            <el-radio-button value="day">本日</el-radio-button>
            <el-radio-button value="week">本周</el-radio-button>
            <el-radio-button value="month">本月</el-radio-button>
          </el-radio-group>
          <el-date-picker
            v-model="dateRange"
            class="period-range-picker"
            type="daterange"
            size="small"
            style="width: 200px"
            value-format="YYYY-MM-DD"
            start-placeholder="开始"
            end-placeholder="结束"
            :clearable="false"
            @change="handleDateRangeChange"
          />
        </div>
      </div>
    </section>

    <section class="metric-grid">
      <article
        v-for="item in metrics"
        :key="item.label"
        class="metric-card"
        :class="[`tone-${item.tone}`, { 'is-alert': item.alert }]"
        @click="item.onClick && item.onClick()"
      >
        <div class="metric-main">
          <span class="metric-label">{{ item.label }}</span>
          <div class="metric-value">
            <strong>{{ item.value }}</strong>
            <em v-if="item.suffix">{{ item.suffix }}</em>
          </div>
          <small :class="{ positive: item.positive, warn: item.alert }">{{ item.change }}</small>
        </div>
        <span class="metric-icon" :class="item.tone">
          <el-icon><component :is="item.icon" /></el-icon>
        </span>
      </article>
    </section>

    <section class="main-grid">
      <article class="panel overview-panel">
        <div class="panel-header">
          <div class="panel-title">
            <h2>工单概况</h2>
            <span class="panel-scope">当前状态 · 不受时段影响</span>
          </div>
          <div class="panel-header-aside">
            <span class="panel-meta">{{ periodPrefix }}新建 {{ overview?.ticketPeriodNew || 0 }}</span>
            <el-button text type="primary" @click="openTicket">查看工单</el-button>
          </div>
        </div>
        <div class="overview-body">
          <div ref="ticketChartRef" class="overview-chart" />
          <div class="overview-legend">
            <button
              v-for="item in ticketBars"
              :key="item.label"
              type="button"
              class="legend-row"
              @click="openTicketByStatus(item.status)"
            >
              <span class="legend-label">
                <i class="stat-dot" :style="{ background: item.color }" />
                {{ item.label }}
              </span>
              <strong>{{ item.value }}</strong>
            </button>
          </div>
        </div>
      </article>

      <article class="panel overview-panel">
        <div class="panel-header">
          <div class="panel-title">
            <h2>客户概况</h2>
            <span class="panel-scope">总量/分配为当前 · 新增跟时段</span>
          </div>
          <el-button text type="primary" @click="openCustomer">查看客户</el-button>
        </div>
        <div class="overview-body">
          <div ref="customerChartRef" class="overview-chart" />
          <div class="overview-legend">
            <button type="button" class="legend-row" @click="openCustomer">
              <span class="legend-label">
                <i class="stat-dot" style="background: #94a3b8" />
                当前总量
              </span>
              <strong>{{ overview?.customerTotal || 0 }}</strong>
            </button>
            <button type="button" class="legend-row" @click="openPeriodNewCustomer">
              <span class="legend-label">
                <i class="stat-dot" style="background: #2563eb" />
                {{ periodPrefix }}新增
              </span>
              <strong>{{ overview?.customerPeriodNew || 0 }}</strong>
            </button>
            <button type="button" class="legend-row is-warn" @click="openUnassignedCustomer">
              <span class="legend-label">
                <i class="stat-dot" style="background: #6366f1" />
                当前未分配
              </span>
              <strong>{{ overview?.customerUnassigned || 0 }}</strong>
            </button>
            <button type="button" class="legend-row" @click="openAssignedCustomer">
              <span class="legend-label">
                <i class="stat-dot" style="background: #0ea5e9" />
                当前已分配
              </span>
              <strong>{{ customerAssigned }}</strong>
            </button>
          </div>
        </div>
      </article>
    </section>

    <section class="panel traffic-panel">
      <div class="panel-header">
        <div class="panel-title">
          <h2>话务与任务</h2>
          <span class="panel-scope">{{ periodPrefix }}发生量 · 留言为当前待办</span>
        </div>
        <el-button text type="primary" @click="openCallRecord()">通话记录</el-button>
      </div>
      <div class="traffic-strip">
        <div
          v-for="item in trafficStats"
          :key="item.label"
          class="traffic-item"
          :class="{ 'is-click': !!item.onClick, 'is-warn': item.warn }"
          @click="item.onClick && item.onClick()"
        >
          <div class="traffic-top">
            <span>{{ item.label }}</span>
            <span class="traffic-icon">
              <el-icon><component :is="item.icon" /></el-icon>
            </span>
          </div>
          <div class="traffic-value">
            <strong>{{ item.value }}</strong>
            <em v-if="item.suffix">{{ item.suffix }}</em>
          </div>
          <div v-if="item.suffix === '%'" class="traffic-rate">
            <span :style="{ width: `${Math.min(100, Number(item.value) || 0)}%` }" />
          </div>
        </div>
      </div>
    </section>

    <section class="bottom-grid">
      <article class="panel panel-fill">
        <div class="panel-header">
          <div class="panel-title">
            <h2>待办提醒</h2>
          </div>
          <span class="panel-meta">{{ activeTodoCount ? `${activeTodoCount} 项待处理` : '状态良好' }}</span>
        </div>
        <div class="todo-list">
          <div
            v-for="todo in todos"
            :key="todo.title"
            class="todo-item is-action"
            :class="[`tone-${todo.tone}`, { 'is-urgent': todo.urgent }]"
            @click="handleTodo(todo)"
          >
            <span class="todo-icon" :class="todo.tone"><el-icon><component :is="todo.icon" /></el-icon></span>
            <div>
              <strong>{{ todo.title }}</strong>
              <small>{{ todo.description }}</small>
            </div>
            <el-tag size="small" :type="todo.tagType" effect="plain" round>{{ todo.count }}</el-tag>
            <el-icon class="todo-arrow"><ArrowRight /></el-icon>
          </div>
        </div>
      </article>

      <article class="panel panel-fill">
        <div class="panel-header">
          <div class="panel-title">
            <h2>快捷入口</h2>
          </div>
          <span class="panel-meta">常用功能</span>
        </div>
        <div class="quick-grid">
          <button
            v-for="action in quickActions"
            :key="action.label"
            type="button"
            :class="`tone-${action.tone}`"
            @click="handleQuickAction(action)"
          >
            <span class="quick-icon" :class="action.tone"><el-icon><component :is="action.icon" /></el-icon></span>
            <div class="quick-copy">
              <strong>{{ action.label }}</strong>
              <small>{{ action.desc }}</small>
            </div>
            <el-icon class="quick-arrow"><ArrowRight /></el-icon>
          </button>
        </div>
      </article>
    </section>
  </div>
</template>

<script setup name="Index" lang="ts">
import {
  ArrowRight,
  Bell,
  CircleCheck,
  DataAnalysis,
  Document,
  Phone,
  PhoneFilled,
  Refresh,
  Tickets,
  User,
  UserFilled
} from '@element-plus/icons-vue';
import { getHomeBusinessOverview, type HomeBusinessOverview } from '@/api/callcenter/home-overview';
import { ElMessage } from 'element-plus';
import * as echarts from 'echarts';
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch, type Component } from 'vue';
import type { RouteRecordNormalized } from 'vue-router';

type PeriodMode = 'day' | 'week' | 'month';

const router = useRouter();

const loading = ref(false);
const overview = ref<HomeBusinessOverview>();
const currentDate = new Intl.DateTimeFormat('zh-CN', {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
  weekday: 'long'
}).format(new Date());

const pad2 = (value: number) => String(value).padStart(2, '0');
const formatDate = (date: Date) => `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;

const today = new Date();
const todayText = formatDate(today);
const monthStartText = formatDate(new Date(today.getFullYear(), today.getMonth(), 1));
const weekStartDate = (() => {
  const date = new Date(today);
  const weekday = date.getDay();
  const offset = weekday === 0 ? 6 : weekday - 1;
  date.setDate(date.getDate() - offset);
  return date;
})();
const weekStartText = formatDate(weekStartDate);

const periodMode = ref<PeriodMode>('day');
const dateRange = ref<[string, string]>([todayText, todayText]);

const periodRange = computed(() => ({
  beginDate: dateRange.value?.[0] || todayText,
  endDate: dateRange.value?.[1] || todayText
}));

const isSingleToday = computed(
  () => periodRange.value.beginDate === todayText && periodRange.value.endDate === todayText
);

const periodPrefix = computed(() => {
  if (periodMode.value === 'month') return '本月';
  if (periodMode.value === 'week') return '本周';
  if (isSingleToday.value) return '今日';
  return '区间';
});

const periodKicker = computed(() => {
  if (periodMode.value === 'month') return '本月发生量';
  if (periodMode.value === 'week') return '本周发生量';
  if (isSingleToday.value) return '今日发生量';
  return '区间发生量';
});

const applyPeriodPreset = (mode: PeriodMode) => {
  if (mode === 'month') {
    dateRange.value = [monthStartText, todayText];
    return;
  }
  if (mode === 'week') {
    dateRange.value = [weekStartText, todayText];
    return;
  }
  dateRange.value = [todayText, todayText];
};

const syncPeriodModeByRange = () => {
  const begin = periodRange.value.beginDate;
  const end = periodRange.value.endDate;
  if (begin === monthStartText && end === todayText) {
    periodMode.value = 'month';
    return;
  }
  if (begin === weekStartText && end === todayText) {
    periodMode.value = 'week';
    return;
  }
  periodMode.value = 'day';
};

const ticketPending = computed(
  () => Number(overview.value?.ticketOpen || 0) + Number(overview.value?.ticketProcessing || 0)
);

const navigateDashboard = (key: DashboardLinkKey, query?: Record<string, string>) => {
  const path = resolveDashboardPath(key);
  if (!path || !isNavigablePath(path)) return;
  void router.push(query ? { path, query } : path);
};

const periodQuery = () => {
  const { beginDate, endDate } = periodRange.value;
  return { beginDate, endDate };
};

const openCustomer = () => navigateDashboard('customer');
const openTicket = () => navigateDashboard('ticket');
// 工单概况/待办是「当前状态存量」，不按创建日切；话务类才带时段
const openTicketByStatus = (ticketStatus: string) =>
  navigateDashboard('ticket', { ticketKind: 'ALL', ticketStatus });
const openTicketTodo = () =>
  navigateDashboard('ticket', { ticketKind: 'ALL', todo: '1' });
const openCallRecord = (extra?: Record<string, string>) =>
  navigateDashboard('callRecord', { ...periodQuery(), ...extra });
const openOutboundTask = () => navigateDashboard('outboundTask', periodQuery());
const openUnassignedCustomer = () => navigateDashboard('customer', { assignmentState: 'UNASSIGNED' });
const openAssignedCustomer = () => navigateDashboard('customer', { assignmentState: 'ASSIGNED' });
const openPeriodNewCustomer = () => navigateDashboard('customer', { periodNew: '1', ...periodQuery() });
const openVoicemail = () => navigateDashboard('voicemail', { status: 'UNHANDLED' });

const customerAssigned = computed(() =>
  Math.max(0, Number(overview.value?.customerTotal || 0) - Number(overview.value?.customerUnassigned || 0))
);

const metrics = computed(() => [
  {
    label: '当前待办工单',
    value: ticketPending.value,
    suffix: '',
    change: `当前工单总量 ${overview.value?.ticketTotal || 0}`,
    positive: ticketPending.value === 0,
    alert: ticketPending.value > 0,
    tone: 'blue',
    icon: Tickets,
    onClick: openTicketTodo
  },
  {
    label: '当前未分配客户',
    value: overview.value?.customerUnassigned || 0,
    suffix: '',
    change: `当前客户总量 ${overview.value?.customerTotal || 0}`,
    positive: (overview.value?.customerUnassigned || 0) === 0,
    alert: (overview.value?.customerUnassigned || 0) > 0,
    tone: 'blue',
    icon: UserFilled,
    onClick: openUnassignedCustomer
  },
  {
    label: `${periodPrefix.value}新增客户`,
    value: overview.value?.customerPeriodNew || 0,
    suffix: '',
    change: `跟时段 · 客户池 ${overview.value?.customerTotal || 0}`,
    positive: (overview.value?.customerPeriodNew || 0) > 0,
    alert: false,
    tone: 'blue',
    icon: User,
    onClick: openPeriodNewCustomer
  },
  {
    label: `${periodPrefix.value}接通率`,
    value: overview.value?.answerRate || 0,
    suffix: '%',
    change: `跟时段 · 呼入 ${overview.value?.inboundCount || 0} · 呼出 ${overview.value?.outboundCount || 0}`,
    positive: (overview.value?.answerRate || 0) >= 80,
    alert: false,
    tone: 'green',
    icon: Phone,
    onClick: () => openCallRecord()
  }
]);

const ticketBars = computed(() => [
  { label: '待处理', value: Number(overview.value?.ticketOpen || 0), color: '#818cf8', status: 'OPEN' },
  { label: '处理中', value: Number(overview.value?.ticketProcessing || 0), color: '#2563eb', status: 'PROCESSING' },
  { label: '已解决', value: Number(overview.value?.ticketResolved || 0), color: '#0ea5e9', status: 'RESOLVED' },
  { label: '已关闭', value: Number(overview.value?.ticketClosed || 0), color: '#94a3b8', status: 'CLOSED' }
]);

const ticketChartRef = ref<HTMLDivElement>();
const customerChartRef = ref<HTMLDivElement>();
let ticketChart: echarts.ECharts | undefined;
let customerChart: echarts.ECharts | undefined;

const doughnutOption = (data: Array<{ name: string; value: number; color: string }>, emptyText: string) => {
  const total = data.reduce((sum, item) => sum + item.value, 0);
  return {
    color: data.map((item) => item.color),
    tooltip: {
      trigger: 'item',
      backgroundColor: 'rgba(15, 23, 42, 0.92)',
      borderWidth: 0,
      borderRadius: 8,
      padding: [8, 12],
      textStyle: { color: '#fff', fontSize: 12 },
      formatter: '{b}: {c} ({d}%)'
    },
    title: {
      text: String(total),
      subtext: emptyText,
      left: 'center',
      top: '36%',
      textStyle: {
        color: '#1f2a37',
        fontSize: 26,
        fontWeight: 750,
        lineHeight: 30,
        letterSpacing: '-0.04em'
      },
      subtextStyle: { color: '#6b7a90', fontSize: 12, lineHeight: 18 }
    },
    series: [
      {
        type: 'pie',
        radius: ['56%', '74%'],
        center: ['50%', '50%'],
        avoidLabelOverlap: true,
        itemStyle: { borderRadius: 6, borderColor: '#fff', borderWidth: 3 },
        label: { show: false },
        labelLine: { show: false },
        data: total
          ? data
          : [{ name: emptyText, value: 1, itemStyle: { color: '#e8eef6' }, tooltip: { show: false } }]
      }
    ]
  };
};

const renderTicketChart = () => {
  if (!ticketChartRef.value) return;
  ticketChart ||= echarts.init(ticketChartRef.value);
  ticketChart.setOption(
    doughnutOption(
      ticketBars.value.map((item) => ({ name: item.label, value: item.value, color: item.color })),
      '当前工单'
    ),
    true
  );
};

const renderCustomerChart = () => {
  if (!customerChartRef.value) return;
  customerChart ||= echarts.init(customerChartRef.value);
  customerChart.setOption(
    doughnutOption(
      [
        { name: '未分配', value: Number(overview.value?.customerUnassigned || 0), color: '#6366f1' },
        { name: '已分配', value: customerAssigned.value, color: '#0ea5e9' }
      ],
      '客户'
    ),
    true
  );
};

const renderOverviewCharts = async () => {
  await nextTick();
  renderTicketChart();
  renderCustomerChart();
};

const resizeOverviewCharts = () => {
  ticketChart?.resize();
  customerChart?.resize();
};

const trafficStats = computed(() => [
  {
    label: `${periodPrefix.value}呼入`,
    value: overview.value?.inboundCount || 0,
    suffix: '',
    warn: false,
    icon: PhoneFilled,
    onClick: () => openCallRecord({ direction: 'INBOUND' })
  },
  {
    label: `${periodPrefix.value}呼出`,
    value: overview.value?.outboundCount || 0,
    suffix: '',
    warn: false,
    icon: Phone,
    onClick: () => openCallRecord({ direction: 'OUTBOUND' })
  },
  {
    label: `${periodPrefix.value}接通`,
    value: overview.value?.answeredCount || 0,
    suffix: '',
    warn: false,
    icon: CircleCheck,
    onClick: () => openCallRecord({ answerResult: 'ANSWERED' })
  },
  {
    label: `${periodPrefix.value}接通率`,
    value: overview.value?.answerRate || 0,
    suffix: '%',
    warn: false,
    icon: DataAnalysis,
    onClick: () => openCallRecord()
  },
  {
    label: '外呼完成率',
    value: overview.value?.outboundCompletionRate || 0,
    suffix: '%',
    warn: false,
    icon: Document,
    onClick: () => openOutboundTask()
  },
  {
    label: '当前未处理留言',
    value: overview.value?.voicemailPending || 0,
    suffix: '',
    warn: Number(overview.value?.voicemailPending || 0) > 0,
    icon: Bell,
    onClick: () => openVoicemail()
  }
]);

type TodoAction = 'TICKET' | 'CUSTOMER' | 'CALL' | 'VOICEMAIL' | 'OUTBOUND';
type TodoItem = {
  title: string;
  description: string;
  count: string;
  tone: string;
  tagType: 'success' | 'warning' | 'info' | 'primary' | 'danger';
  icon: Component;
  urgent: boolean;
  action?: TodoAction;
};

const todos = computed<TodoItem[]>(() => [
  {
    title: '当前待办工单',
    description: ticketPending.value > 0 ? '当前待处理/处理中工单' : '暂无待办工单',
    count: `${ticketPending.value} 单`,
    tone: 'blue',
    tagType: 'info',
    icon: Tickets,
    urgent: ticketPending.value > 0,
    action: 'TICKET'
  },
  {
    title: '当前未分配客户',
    description: (overview.value?.customerUnassigned || 0) > 0 ? '客户资料待分配跟进' : '客户均已分配',
    count: `${overview.value?.customerUnassigned || 0} 位`,
    tone: 'blue',
    tagType: 'info',
    icon: UserFilled,
    urgent: (overview.value?.customerUnassigned || 0) > 0,
    action: 'CUSTOMER'
  },
  {
    title: '当前未处理留言',
    description: (overview.value?.voicemailPending || 0) > 0 ? '客户留言需要回访' : '暂无待处理留言',
    count: `${overview.value?.voicemailPending || 0} 条`,
    tone: 'blue',
    tagType: 'info',
    icon: Bell,
    urgent: (overview.value?.voicemailPending || 0) > 0,
    action: 'VOICEMAIL'
  },
  {
    title: `${periodPrefix.value}呼入 / 呼出`,
    description: `时段发生量 · 接通率 ${overview.value?.answerRate || 0}%`,
    count: `${overview.value?.inboundCount || 0} / ${overview.value?.outboundCount || 0}`,
    tone: 'blue',
    tagType: 'info',
    icon: Phone,
    urgent: false,
    action: 'CALL'
  }
]);

const activeTodoCount = computed(() => todos.value.filter((item) => item.urgent).length);

type DashboardLinkKey = 'customer' | 'ticket' | 'callRecord' | 'outboundTask' | 'screenHome' | 'voicemail';
type QuickAction = {
  label: string;
  desc: string;
  tone: string;
  icon: Component;
  routeKey: DashboardLinkKey;
};

type DashboardRouteTarget = {
  titles: string[];
  names: string[];
  pathEnds: string[];
  fallbacks: string[];
};

const dashboardRouteTargets: Record<DashboardLinkKey, DashboardRouteTarget> = {
  customer: {
    titles: ['客户列表', '客户', '客户管理'],
    names: ['Customer', 'customer'],
    pathEnds: ['/customer/customer', '/biz-center/customer', '/callcenter/customer', '/customer'],
    fallbacks: ['/customer/customer', '/biz-center/customer', '/callcenter/customer']
  },
  ticket: {
    titles: ['工单列表', '工单', '工单管理'],
    names: ['Ticket', 'ticket'],
    pathEnds: ['/ticket/ticket', '/biz-center/ticket', '/callcenter/ticket', '/ticket'],
    fallbacks: ['/ticket/ticket', '/biz-center/ticket', '/callcenter/ticket']
  },
  callRecord: {
    titles: ['通话记录'],
    names: ['call-record', 'CallRecord'],
    pathEnds: ['/call-record', '/callcenter/call-record'],
    fallbacks: ['/call-record', '/callcenter/call-record']
  },
  outboundTask: {
    titles: ['外呼任务'],
    names: ['outbound-task', 'OutboundTask'],
    pathEnds: ['/outbound-task', '/callcenter/outbound-task'],
    fallbacks: ['/outbound-task', '/callcenter/outbound-task']
  },
  screenHome: {
    titles: ['首页大屏'],
    names: ['ScreenHomeMenu', 'ScreenHome'],
    pathEnds: ['/screen/home', '/data-screen/home'],
    fallbacks: ['/screen/home', '/data-screen/home']
  },
  voicemail: {
    titles: ['语音留言'],
    names: ['voicemail', 'Voicemail'],
    pathEnds: ['/voicemail', '/callcenter/voicemail'],
    fallbacks: ['/voicemail', '/callcenter/voicemail']
  }
};

const quickActions: QuickAction[] = [
  { label: '客户管理', desc: '客户资料与跟进', tone: 'blue', icon: User, routeKey: 'customer' },
  { label: '工单管理', desc: '服务闭环处理', tone: 'blue', icon: Tickets, routeKey: 'ticket' },
  { label: '通话记录', desc: '呼入呼出明细', tone: 'blue', icon: Document, routeKey: 'callRecord' },
  { label: '外呼任务', desc: '任务进度跟踪', tone: 'green', icon: Phone, routeKey: 'outboundTask' },
  { label: '首页大屏', desc: '现场实时监控', tone: 'green', icon: DataAnalysis, routeKey: 'screenHome' },
  { label: '未分配客户', desc: '待分配线索', tone: 'blue', icon: UserFilled, routeKey: 'customer' }
];

const EXCLUDED_DASHBOARD_ROUTE_NAMES = new Set(['TicketWorkflowForm', 'CustomerDetailWorkspace']);

const isDashboardPageRoute = (route: RouteRecordNormalized) => {
  const path = route.path || '';
  if (!path || path.includes('pathMatch') || path.includes('legacy') || path.includes(':')) return false;
  if (route.children?.length) return false;
  if (!route.components?.default) return false;
  if (route.meta?.hidden) return false;
  const name = String(route.name || '');
  if (!name || EXCLUDED_DASHBOARD_ROUTE_NAMES.has(name)) return false;
  return true;
};

const isNavigablePath = (path: string) => {
  try {
    const resolved = router.resolve(path);
    if (!resolved.matched.length) return false;
    if (resolved.matched.some((m) => String(m.path || '').includes('pathMatch'))) return false;
    // 目录路由 redirect=noRedirect 时也能 match，必须落到真正有页面组件的叶子
    const leaf = resolved.matched[resolved.matched.length - 1];
    return !!leaf?.components?.default && !(leaf.children && leaf.children.length);
  } catch {
    return false;
  }
};

const pickBestPath = (paths: string[]) => {
  const matched = paths
    .filter((path) => !!path && isNavigablePath(path))
    .sort((a, b) => b.length - a.length);
  return matched[0];
};

const resolveDashboardPath = (key: DashboardLinkKey) => {
  const target = dashboardRouteTargets[key];
  const pages = router.getRoutes().filter(isDashboardPageRoute);
  const sortedEnds = [...target.pathEnds].sort((a, b) => b.length - a.length);

  const byExact = pickBestPath(
    sortedEnds.filter((end) => pages.some((route) => route.path === end))
  );
  if (byExact) return byExact;

  const byPath = pickBestPath(
    pages
      .filter((route) => sortedEnds.some((end) => route.path === end || route.path.endsWith(end)))
      .map((route) => route.path)
  );
  if (byPath) return byPath;

  const byName = pickBestPath(
    pages
      .filter((route) => {
        const name = String(route.name || '');
        // 后端路由名是 capitalize(path)+menuId，如 Customer9004；避免误匹配 Customer-assignment*
        return target.names.some((item) => name === item || (name.startsWith(item) && /^\d+$/.test(name.slice(item.length))));
      })
      .map((route) => route.path)
  );
  if (byName) return byName;

  const byTitle = pickBestPath(
    pages
      .filter((route) => target.titles.includes(String(route.meta?.title || '')))
      .map((route) => route.path)
  );
  if (byTitle) return byTitle;

  return pickBestPath(target.fallbacks) || '';
};

const loadDashboard = async () => {
  loading.value = true;
  try {
    const { beginDate, endDate } = periodRange.value;
    const res = await getHomeBusinessOverview({ beginDate, endDate });
    overview.value = (res as any)?.data ?? res;
  } catch (error) {
    console.warn('加载首页统计失败', error);
  } finally {
    loading.value = false;
  }
};

const handlePeriodModeChange = (mode: PeriodMode | string | number | boolean) => {
  applyPeriodPreset(String(mode || periodMode.value) as PeriodMode);
  loadDashboard();
};

const handleDateRangeChange = () => {
  syncPeriodModeByRange();
  loadDashboard();
};

const refreshDashboard = async () => {
  await loadDashboard();
  ElMessage.success('首页数据已刷新');
};

const handleTodo = (todo: TodoItem) => {
  if (todo.action === 'TICKET') openTicketTodo();
  if (todo.action === 'CUSTOMER') openUnassignedCustomer();
  if (todo.action === 'CALL') openCallRecord();
  if (todo.action === 'VOICEMAIL') openVoicemail();
  if (todo.action === 'OUTBOUND') openOutboundTask();
};

const handleQuickAction = (action: QuickAction) => {
  if (action.label === '未分配客户') {
    openUnassignedCustomer();
    return;
  }
  navigateDashboard(action.routeKey);
};

watch(
  () => overview.value,
  () => {
    renderOverviewCharts();
  },
  { deep: true }
);

onMounted(() => {
  loadDashboard();
  window.addEventListener('resize', resizeOverviewCharts);
});

onBeforeUnmount(() => {
  window.removeEventListener('resize', resizeOverviewCharts);
  ticketChart?.dispose();
  customerChart?.dispose();
  ticketChart = undefined;
  customerChart = undefined;
});
</script>

<style lang="scss" scoped>
.dashboard {
  --ink: #1f2a37;
  --muted: #6b7a90;
  --line: rgba(31, 42, 55, 0.08);
  --soft: #f4f7fb;
  --cell: #ffffff;
  --cell-line: rgba(31, 42, 55, 0.08);
  --card: #ffffff;
  --accent: var(--el-color-primary);
  --hover: #f0f5fb;
  --warn: #c45c6a;
  --warn-soft: #fbf4f5;
  --warn-mid: #f3e4e7;
  --ok: #16a34a;
  --danger: #c45c6a;
  --shadow: 0 1px 2px rgba(15, 23, 42, 0.04), 0 8px 24px rgba(15, 23, 42, 0.04);
  --shadow-hover: 0 4px 12px rgba(15, 23, 42, 0.08), 0 14px 28px rgba(37, 99, 235, 0.08);
  --section-gap: 14px;
  --radius: 12px;
  display: flex;
  flex-direction: column;
  gap: var(--section-gap);
  min-height: calc(100vh - 84px);
  padding: 16px 18px 24px;
  color: var(--ink);
  background:
    radial-gradient(ellipse 80% 50% at 100% -10%, rgba(37, 99, 235, 0.08), transparent 55%),
    radial-gradient(ellipse 60% 40% at 0% 100%, rgba(14, 165, 233, 0.05), transparent 50%),
    linear-gradient(180deg, #f7f9fc 0%, #eef2f7 100%);
  transition: opacity 0.22s ease;

  &.is-loading > :not(.page-head) {
    opacity: 0.72;
    pointer-events: none;
  }

  > * {
    margin-top: 0 !important;
    margin-bottom: 0 !important;
  }

  .panel {
    margin-bottom: 0 !important;
  }
}

.panel {
  border: 1px solid var(--line);
  border-radius: var(--radius);
  background: var(--card);
  box-shadow: var(--shadow);
  backdrop-filter: blur(8px);
}

.page-head {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  padding: 20px 22px;
  margin-bottom: 0;
  overflow: hidden;
  color: #fff;
  border: 1px solid transparent;
  border-radius: 16px;
  background:
    linear-gradient(135deg, #1d4ed8 0%, #2563eb 42%, #0ea5e9 100%);
  box-shadow: 0 10px 28px rgba(37, 99, 235, 0.22);
}

.page-head-glow {
  position: absolute;
  right: -48px;
  top: -72px;
  width: 220px;
  height: 220px;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(255, 255, 255, 0.22), transparent 68%);
  pointer-events: none;
}

.page-head-mesh {
  position: absolute;
  inset: 0;
  opacity: 0.18;
  background-image:
    linear-gradient(rgba(255, 255, 255, 0.12) 1px, transparent 1px),
    linear-gradient(90deg, rgba(255, 255, 255, 0.12) 1px, transparent 1px);
  background-size: 28px 28px;
  mask-image: linear-gradient(120deg, transparent 10%, #000 55%, transparent 100%);
  pointer-events: none;
}

.page-head-copy {
  position: relative;
  z-index: 1;
  min-width: 0;
  flex: 1;

  h1 {
    margin: 6px 0 4px;
    font-size: 24px;
    font-weight: 750;
    letter-spacing: -0.03em;
    line-height: 1.15;
    text-shadow: 0 1px 0 rgba(0, 0, 0, 0.08);
  }

  p {
    margin: 0;
    max-width: 520px;
    color: rgba(236, 246, 255, 0.82);
    font-size: 13px;
    line-height: 1.5;
  }
}

.page-head-aside {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 12px;
  flex-shrink: 0;
}

.page-head-meta {
  display: flex;
  align-items: center;
  gap: 10px;

  :deep(.el-button--primary) {
    height: 30px;
    border-radius: 8px;
    border: 1px solid rgba(255, 255, 255, 0.28);
    color: #fff;
    background: rgba(255, 255, 255, 0.16);
    backdrop-filter: blur(6px);
  }

  :deep(.el-button--primary:hover) {
    background: rgba(255, 255, 255, 0.26);
  }
}

.date-chip {
  padding: 5px 11px;
  color: rgba(255, 255, 255, 0.96);
  font-size: 12px;
  white-space: nowrap;
  border: 1px solid rgba(255, 255, 255, 0.26);
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.14);
  backdrop-filter: blur(6px);
}

.eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 3px 10px 3px 8px;
  color: rgba(255, 255, 255, 0.95);
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.04em;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.14);
  border: 1px solid rgba(255, 255, 255, 0.18);
}

.live-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #86efac;
  box-shadow: 0 0 0 0 rgba(134, 239, 172, 0.5);
  animation: live-pulse 1.8s ease-out infinite;
}

@keyframes live-pulse {
  0%, 100% { box-shadow: 0 0 0 0 rgba(134, 239, 172, 0.45); }
  70% { box-shadow: 0 0 0 7px rgba(134, 239, 172, 0); }
}

.period-hint {
  color: rgba(255, 255, 255, 0.78);
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
}

.period-filter {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;

  :deep(.el-radio-group) {
    --el-border-radius-base: 8px;
  }

  :deep(.el-radio-button__inner) {
    min-width: 0;
    height: 28px;
    padding: 0 12px;
    font-size: 12px;
    line-height: 26px;
    color: rgba(255, 255, 255, 0.92);
    background: rgba(255, 255, 255, 0.12);
    border-color: rgba(255, 255, 255, 0.22);
    box-shadow: none;
  }

  :deep(.el-radio-button:first-child .el-radio-button__inner) {
    border-left-color: rgba(255, 255, 255, 0.22);
  }

  :deep(.el-radio-button__original-radio:checked + .el-radio-button__inner) {
    color: #1d4ed8;
    background: #fff;
    border-color: #fff;
    box-shadow: none;
  }

  :deep(.el-range-editor.el-input__wrapper) {
    height: 28px;
    padding: 0 8px;
    border-radius: 8px;
    background: rgba(255, 255, 255, 0.14);
    box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.22) inset;
  }

  :deep(.el-range-input) {
    font-size: 12px;
    color: rgba(255, 255, 255, 0.95);
    background: transparent;
  }

  :deep(.el-range-separator),
  :deep(.el-range__icon) {
    font-size: 12px;
    color: rgba(255, 255, 255, 0.75);
  }
}

.period-filter :deep(.period-range-picker.el-date-editor) {
  flex: 0 0 auto;
  width: 200px !important;
}

.period-range-picker {
  width: 200px;
}

.metric-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
  margin-bottom: 0;
}

.metric-card {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-width: 0;
  padding: 16px 16px 16px 18px;
  overflow: hidden;
  cursor: pointer;
  border: 1px solid var(--line);
  border-radius: var(--radius);
  background: linear-gradient(180deg, #ffffff 0%, #fbfcfe 100%);
  box-shadow: var(--shadow);
  transition: border-color 0.2s ease, transform 0.2s ease, box-shadow 0.2s ease;

  &::before {
    position: absolute;
    left: 0;
    top: 12px;
    bottom: 12px;
    width: 3px;
    content: '';
    border-radius: 0 4px 4px 0;
    background: var(--el-color-primary);
  }

  &::after {
    position: absolute;
    right: -20px;
    top: -28px;
    width: 88px;
    height: 88px;
    content: '';
    border-radius: 50%;
    background: radial-gradient(circle, rgba(37, 99, 235, 0.08), transparent 70%);
    pointer-events: none;
  }

  &.tone-orange::before { background: var(--warn); }
  &.tone-blue::before { background: var(--el-color-primary); }
  &.tone-green::before { background: var(--ok); }
  &.tone-red::before { background: var(--danger); }
  &.tone-purple::before,
  &.tone-cyan::before { background: var(--el-color-primary); }

  &.is-alert {
    border-color: rgba(37, 99, 235, 0.22);
    background: #fff;
  }

  &:hover {
    border-color: rgba(37, 99, 235, 0.28);
    transform: translateY(-2px);
    box-shadow: var(--shadow-hover);
  }

  small {
    color: var(--muted);
    font-size: 12px;
    line-height: 1.3;
  }

  small.positive,
  small.warn {
    color: var(--muted);
  }
}

.metric-main {
  display: grid;
  gap: 5px;
  min-width: 0;
  flex: 1;
}

.metric-label {
  color: var(--muted);
  font-size: 12px;
  font-weight: 600;
}

.metric-icon {
  position: relative;
  z-index: 1;
  display: grid;
  place-items: center;
  flex: 0 0 auto;
  width: 40px;
  height: 40px;
  border-radius: 10px;
  color: var(--el-color-primary);
  background: #eff6ff;
  font-size: 17px;
  transition: transform 0.2s ease;

  &.orange { color: #b4535f; background: #fbf4f5; }
  &.blue,
  &.purple,
  &.cyan { color: #1d4ed8; background: #eff6ff; }
  &.green { color: #15803d; background: #f0fdf4; }
  &.red { color: #b4535f; background: #fbf4f5; }
}

.metric-card:hover .metric-icon {
  transform: scale(1.06);
}

.metric-value {
  display: flex;
  align-items: baseline;
  gap: 2px;
  min-height: 0;

  strong {
    color: var(--ink);
    font-size: 28px;
    font-weight: 750;
    line-height: 1;
    font-variant-numeric: tabular-nums;
    letter-spacing: -0.04em;
  }

  em {
    color: var(--muted);
    font-size: 13px;
    font-style: normal;
    font-weight: 600;
  }
}

.blue,
.cyan,
.purple { color: #1d4ed8; background: #eff6ff; }
.green { color: #15803d; background: #f0fdf4; }
.orange { color: #b4535f; background: #fbf4f5; }
.red { color: #b4535f; background: #fbf4f5; }

.main-grid,
.bottom-grid {
  display: grid;
  gap: 14px;
  margin-bottom: 0;
}

.main-grid {
  grid-template-columns: 1fr 1fr;
}

.bottom-grid {
  grid-template-columns: 1.1fr 1fr;
  align-items: stretch;
}

.panel {
  display: flex;
  flex-direction: column;
  padding: 16px 18px;
  min-height: 0;
}

.panel-fill {
  height: 100%;
}

.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
}

.panel-meta {
  padding: 3px 10px;
  color: var(--muted);
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
  border-radius: 999px;
  background: var(--soft);
}

.panel-header-aside {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.panel-scope {
  color: var(--muted);
  font-size: 12px;
  font-weight: 500;
  line-height: 1.3;
}

.panel-title {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;

  &::before {
    width: 3px;
    height: 14px;
    content: '';
    border-radius: 3px;
    background: linear-gradient(180deg, #60a5fa, #2563eb);
  }

  h2 {
    margin: 0;
    color: var(--ink);
    font-size: 15px;
    font-weight: 700;
    letter-spacing: -0.01em;
  }
}

.overview-panel {
  min-height: 0;
}

.overview-body {
  display: grid;
  grid-template-columns: minmax(150px, 1fr) minmax(180px, 1.1fr);
  gap: 10px 16px;
  align-items: center;
  flex: 0 0 auto;
  min-height: 0;
}

.overview-chart {
  width: 100%;
  height: 176px;
  min-width: 0;
}

.overview-legend {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
}

.legend-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  width: 100%;
  min-height: 42px;
  padding: 10px 14px;
  border: 1px solid transparent;
  border-radius: 10px;
  background: var(--soft);
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition: border-color 0.18s ease, background 0.18s ease, transform 0.18s ease;

  strong {
    color: var(--ink);
    font-size: 18px;
    font-weight: 720;
    font-variant-numeric: tabular-nums;
    line-height: 1;
  }

  &:hover {
    border-color: rgba(37, 99, 235, 0.16);
    background: #fff;
    transform: translateX(2px);
  }

  &.is-static {
    cursor: default;

    &:hover {
      border-color: transparent;
      background: var(--soft);
      transform: none;
    }
  }

  &.is-warn {
    background: #f5f3ff;
    border-color: rgba(99, 102, 241, 0.16);

    strong {
      color: #4f46e5;
    }

    &:hover {
      border-color: rgba(99, 102, 241, 0.28);
      background: #f5f3ff;
    }
  }
}

.legend-label {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  color: var(--muted);
  font-size: 13px;
  font-weight: 600;
}

.stat-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  flex: 0 0 auto;
  box-shadow: 0 0 0 3px rgba(15, 23, 42, 0.04);
}

.traffic-panel {
  margin-bottom: 0;
}

.traffic-strip {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 10px;
  width: 100%;
}

.traffic-item {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 100%;
  min-width: 0;
  min-height: 0;
  padding: 12px 12px;
  overflow: hidden;
  border: 1px solid var(--cell-line);
  border-radius: 10px;
  background: linear-gradient(180deg, #fff 0%, #f8fafc 100%);
  box-sizing: border-box;
  transition: border-color 0.18s ease, background 0.18s ease, transform 0.18s ease, box-shadow 0.18s ease;

  &.is-click {
    cursor: pointer;
  }

  &:hover {
    border-color: rgba(37, 99, 235, 0.22);
    background: #fff;
    transform: translateY(-1px);
    box-shadow: 0 6px 16px rgba(15, 23, 42, 0.06);
  }

  &.is-warn {
    border-color: rgba(196, 92, 106, 0.22);
    background: #fff;

    &::before {
      position: absolute;
      left: 0;
      top: 10px;
      bottom: 10px;
      width: 3px;
      content: '';
      border-radius: 0 3px 3px 0;
      background: var(--warn);
    }

    .traffic-value strong {
      color: #b4535f;
    }
  }
}

.traffic-rate {
  height: 4px;
  overflow: hidden;
  border-radius: 999px;
  background: #e8eef6;

  span {
    display: block;
    height: 100%;
    border-radius: inherit;
    background: linear-gradient(90deg, #60a5fa, #2563eb);
    transition: width 0.35s ease;
  }
}

.traffic-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;

  > span:first-child {
    color: var(--muted);
    font-size: 12px;
    font-weight: 600;
  }
}

.traffic-icon {
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  border-radius: 8px;
  color: #1d4ed8;
  background: #eff6ff;
  font-size: 13px;
}

.traffic-value {
  display: flex;
  align-items: baseline;
  gap: 1px;

  strong {
    color: var(--ink);
    font-size: 22px;
    font-weight: 740;
    line-height: 1;
    font-variant-numeric: tabular-nums;
    letter-spacing: -0.03em;
  }

  em {
    color: var(--muted);
    font-size: 12px;
    font-style: normal;
    font-weight: 600;
  }
}

.todo-list {
  display: grid;
  gap: 8px;
  flex: 1;
  align-content: start;
}

.todo-item {
  position: relative;
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 52px;
  padding: 10px 12px 10px 14px;
  overflow: hidden;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: #fff;
  transition: background 0.18s ease, border-color 0.18s ease, transform 0.18s ease, box-shadow 0.18s ease;

  &::before {
    position: absolute;
    left: 0;
    top: 12px;
    bottom: 12px;
    width: 3px;
    content: '';
    border-radius: 0 3px 3px 0;
    background: #c0c4cc;
  }

  &.tone-orange::before { background: var(--warn); }
  &.tone-blue::before { background: var(--el-color-primary); }
  &.tone-green::before { background: var(--ok); }
  &.tone-red::before { background: var(--danger); }
  &.tone-purple::before,
  &.tone-cyan::before { background: var(--el-color-primary); }

  &.is-urgent {
    border-color: rgba(37, 99, 235, 0.2);
    background: #fff;
  }

  &.is-action {
    cursor: pointer;
  }

  &.is-action:hover {
    border-color: rgba(37, 99, 235, 0.22);
    transform: translateX(2px);
    box-shadow: 0 6px 16px rgba(15, 23, 42, 0.05);

    .todo-arrow {
      color: #64748b;
      transform: translateX(3px);
    }
  }

  > div {
    display: grid;
    flex: 1;
    gap: 2px;
    min-width: 0;

    strong {
      color: var(--ink);
      font-size: 13px;
    }

    small {
      color: var(--muted);
      font-size: 11px;
    }
  }
}

.todo-icon {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border-radius: 9px;
  font-size: 14px;
}

.todo-arrow {
  flex: 0 0 auto;
  color: #cbd5e1;
  font-size: 13px;
  transition: color 0.18s ease, transform 0.18s ease;
}

.quick-grid {
  display: grid;
  flex: 1;
  grid-template-columns: 1fr 1fr;
  grid-auto-rows: 1fr;
  gap: 8px;
  min-height: 0;

  button {
    position: relative;
    display: flex;
    align-items: center;
    gap: 10px;
    width: 100%;
    min-height: 58px;
    padding: 11px 12px;
    overflow: hidden;
    color: inherit;
    font: inherit;
    text-align: left;
    cursor: pointer;
    border: 1px solid var(--line);
    border-radius: 10px;
    background: linear-gradient(180deg, #fff 0%, #f8fafc 100%);
    box-sizing: border-box;
    transition: border-color 0.18s ease, background 0.18s ease, transform 0.18s ease, box-shadow 0.18s ease;

    &::after {
      display: none;
    }
  }

  button:hover {
    border-color: rgba(37, 99, 235, 0.22);
    background: #fff;
    transform: translateY(-1px);
    box-shadow: 0 8px 18px rgba(15, 23, 42, 0.06);

    .quick-arrow {
      color: #64748b;
      transform: translateX(3px);
    }

    .quick-icon {
      transform: scale(1.05);
    }
  }
}

.quick-icon {
  display: grid;
  place-items: center;
  flex: 0 0 auto;
  width: 36px;
  height: 36px;
  border-radius: 10px;
  font-size: 16px;
  transition: transform 0.18s ease;
}

.quick-copy {
  position: relative;
  z-index: 1;
  display: grid;
  flex: 1;
  gap: 2px;
  min-width: 0;

  strong {
    color: var(--ink);
    font-size: 13px;
    font-weight: 700;
  }

  small {
    color: var(--muted);
    font-size: 11px;
  }
}

.quick-arrow {
  position: relative;
  z-index: 1;
  flex: 0 0 auto;
  color: #cbd5e1;
  font-size: 14px;
  transition: color 0.18s ease, transform 0.18s ease;
}

@media (max-width: 1200px) {
  .metric-grid,
  .traffic-strip {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .main-grid,
  .bottom-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 640px) {
  .overview-body {
    grid-template-columns: 1fr;
  }

  .overview-chart {
    height: 150px;
  }
}

@media (max-width: 900px) {
  .metric-grid {
    grid-template-columns: 1fr;
  }

  .page-head {
    flex-direction: column;
    align-items: stretch;
  }

  .page-head-aside {
    align-items: stretch;
  }

  .page-head-meta,
  .period-filter {
    justify-content: flex-start;
  }

  .period-range-picker {
    width: 100%;
  }

  .quick-grid {
    grid-template-columns: 1fr;
  }
}
</style>

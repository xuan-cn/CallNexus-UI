<template>
  <div class="dashboard" :class="{ 'is-loading': loading }">
    <section class="page-head">
      <div class="page-head-glow" aria-hidden="true" />
      <div class="page-head-mesh" aria-hidden="true" />
      <div class="page-head-copy">
        <div class="eyebrow"><span class="live-dot"></span>{{ periodKicker }}</div>
        <h1>{{ dashboardTitle }}</h1>
        <p>{{ dashboardSubtitle }}</p>
      </div>
      <div class="page-head-aside">
        <div class="page-head-meta">
          <span class="date-chip">{{ currentDate }}</span>
          <el-button type="primary" size="small" :icon="Refresh" :loading="loading" @click="refreshDashboard">
            刷新
          </el-button>
        </div>
        <div v-if="showPeriodFilter" class="period-filter">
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

    <section v-if="metrics.length" class="metric-grid" :style="{ '--metric-cols': String(Math.min(metrics.length, 5)) }">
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

    <section v-if="showTicketPanel || showAiPanel" class="main-grid" :class="{ 'is-single': !(showTicketPanel && showAiPanel) }">
      <article v-if="showTicketPanel" class="panel overview-panel">
        <div class="panel-header">
          <div class="panel-title">
            <h2>工单 · 按节点</h2>
            <span class="panel-scope">只统计在办环节</span>
          </div>
          <div class="panel-header-aside">
            <span class="panel-meta">在办 {{ ticketActiveTotal }} · 办结 {{ ticketResolvedTotal }}</span>
            <el-button v-if="ticketPanelActionLabel" text type="primary" @click="openTicketPanel">{{ ticketPanelActionLabel }}</el-button>
          </div>
        </div>
        <div class="overview-body overview-body--nodes">
          <div ref="ticketChartRef" class="overview-chart overview-chart--nodes" />
          <div class="node-list">
            <button
              v-for="item in ticketActiveBars"
              :key="item.label"
              type="button"
              class="node-row"
              :class="{ 'is-attention': item.warn }"
              @click="openTicketByNode(item.node)"
            >
              <span class="node-row__name">
                <i class="stat-dot" :style="{ background: item.color }" />
                {{ item.label }}
              </span>
              <span class="node-row__bar" aria-hidden="true">
                <i :style="{ width: nodeShare(item.value), background: item.color }" />
              </span>
              <strong class="node-row__num">{{ item.value }}</strong>
            </button>
            <p v-if="!ticketActiveBars.length" class="node-empty">当前无在办工单</p>
          </div>
        </div>
      </article>

      <article v-if="showAiPanel" class="panel overview-panel">
        <div class="panel-header">
          <div class="panel-title">
            <h2>智能体状态</h2>
            <span class="panel-scope">{{ periodPrefix }}发生量</span>
          </div>
          <el-button text type="primary" @click="openAiTickets">{{ hasAiDrafts ? '智能体草稿' : '智能体工单' }}</el-button>
        </div>
        <div class="overview-body">
          <div ref="aiChartRef" class="overview-chart" />
          <div class="overview-legend">
            <button
              v-for="item in aiBars"
              :key="item.label"
              type="button"
              class="legend-row"
              @click="item.onClick()"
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
    </section>

    <section v-if="hasCallRecord" class="panel traffic-panel">
      <div class="panel-header">
        <div class="panel-title">
          <h2>{{ periodPrefix }}呼入</h2>
          <span class="panel-scope">智能体 / 人工 / 自动回访</span>
        </div>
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

    <section v-if="showTodoPanel || visibleQuickActions.length" class="bottom-grid" :class="{ 'is-single': !(showTodoPanel && visibleQuickActions.length) }">
      <article v-if="showTodoPanel" class="panel panel-fill">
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

      <article
        v-if="visibleQuickActions.length"
        class="panel panel-fill quick-entry"
        :class="{ 'is-one': visibleQuickActions.length === 1 }"
      >
        <div class="panel-header">
          <div class="panel-title">
            <h2>快捷入口</h2>
          </div>
          <span class="quick-entry__badge">常用功能</span>
        </div>
        <div
          class="quick-entry__grid"
          :class="{
            'is-one': visibleQuickActions.length === 1,
            'is-odd': visibleQuickActions.length > 1 && visibleQuickActions.length % 2 === 1
          }"
        >
          <button
            v-for="action in visibleQuickActions"
            :key="action.label"
            type="button"
            class="quick-tile"
            :class="`is-${action.tone}`"
            @click="handleQuickAction(action)"
          >
            <span class="quick-tile__icon"><el-icon><component :is="action.icon" /></el-icon></span>
            <span class="quick-tile__text">
              <span class="quick-tile__title">{{ action.label }}</span>
              <span class="quick-tile__desc">{{ action.desc }}</span>
            </span>
            <el-icon class="quick-tile__arrow"><ArrowRight /></el-icon>
            <span v-if="visibleQuickActions.length === 1" class="quick-tile__enter">
              进入
              <el-icon><ArrowRight /></el-icon>
            </span>
          </button>
        </div>
      </article>
    </section>
  </div>
</template>

<script setup name="Index" lang="ts">
import {
  ArrowRight,
  Cpu,
  DataAnalysis,
  Document,
  Headset,
  Monitor,
  Phone,
  Refresh,
  Share,
  Tickets,
  Warning
} from '@element-plus/icons-vue';
import { getHomeBusinessOverview, type HomeBusinessOverview } from '@/api/callcenter/home-overview';
import { ElMessage } from 'element-plus';
import * as echarts from 'echarts';
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch, type Component } from 'vue';
import type { RouteRecordRaw } from 'vue-router';
import { usePermissionStore } from '@/store/modules/permission';

type PeriodMode = 'day' | 'week' | 'month';

const router = useRouter();
const permissionStore = usePermissionStore();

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
  if (!showPeriodFilter.value) return hasTicketMenu.value ? '工单存量' : '业务入口';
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

const periodQuery = () => {
  const { beginDate, endDate } = periodRange.value;
  return { beginDate, endDate };
};

const metrics = computed(() => {
  const items = [];
  if (hasTicketListMenu.value) {
    items.push({
      label: '工单总量',
      value: overview.value?.ticketTotal || 0,
      suffix: '',
      change: '当前存量',
      positive: true,
      alert: false,
      tone: 'blue',
      icon: Tickets,
      onClick: () => openTicket()
    });
  }
  if (hasSimpleTicket.value) {
    items.push({
      label: '简易工单',
      value: overview.value?.ticketSimple || 0,
      suffix: '',
      change: '当前存量',
      positive: true,
      alert: false,
      tone: 'blue',
      icon: Document,
      onClick: () => openTicketByKind('simple')
    });
  }
  if (hasFormalTicket.value) {
    items.push({
      label: '正式工单',
      value: overview.value?.ticketFormalSecondary ?? overview.value?.ticketFormal ?? 0,
      suffix: '',
      change: '二级推送',
      positive: true,
      alert: false,
      tone: 'blue',
      icon: Tickets,
      onClick: () => openTicketByKind('formal')
    });
  }
  if (hasInternalTicket.value) {
    items.push({
      label: '内部工单',
      value: overview.value?.ticketFormalInternal || 0,
      suffix: '',
      change: '当前存量',
      positive: true,
      alert: false,
      tone: 'blue',
      icon: Tickets,
      onClick: () => openTicketByKind('internal')
    });
  }
  if (hasGovTicket.value) {
    items.push({
      label: '政府工单',
      value: overview.value?.ticketGov || 0,
      suffix: '',
      change: '来源 12345',
      positive: true,
      alert: false,
      tone: 'green',
      icon: Share,
      onClick: () => openTicket({ ticketKind: 'ALL', callSource: 'GOV' })
    });
  }
  return items;
});

const TICKET_NODE_COLORS: Record<string, string> = {
  未推送: '#94a3b8',
  待签收: '#f59e0b',
  已签收: '#3b82f6',
  派工: '#6366f1',
  进场: '#8b5cf6',
  处理中: '#2563eb',
  上报: '#f97316',
  办结: '#10b981',
  终止: '#94a3b8'
};

const ticketBars = computed(() => {
  const nodes = overview.value?.ticketNodes;
  if (nodes?.length) {
    return nodes.map((item) => ({
      label: item.node,
      node: item.node,
      value: Number(item.count || 0),
      color: TICKET_NODE_COLORS[item.node] || '#64748b',
      warn: item.node === '未推送' || item.node === '待签收' || item.node === '上报'
    }));
  }
  // 后端未返回节点时，回退工单状态（兼容旧接口）
  return [
    { label: '待处理', node: '', value: Number(overview.value?.ticketOpen || 0), color: '#818cf8', warn: true },
    { label: '处理中', node: '', value: Number(overview.value?.ticketProcessing || 0), color: '#2563eb', warn: false },
    { label: '已办结', node: '', value: Number(overview.value?.ticketResolved || 0), color: '#0ea5e9', warn: false },
    { label: '已关闭', node: '', value: Number(overview.value?.ticketClosed || 0), color: '#94a3b8', warn: false }
  ];
});

/** 终态节点：办结量过大，不进环图，避免把在办挤没 */
const TICKET_SETTLED_NODES = new Set(['办结', '终止', '已办结', '已关闭']);
const ticketActiveBars = computed(() =>
  ticketBars.value
    .filter((item) => !TICKET_SETTLED_NODES.has(item.label) && item.value > 0)
    .sort((a, b) => b.value - a.value)
);
const ticketActiveTotal = computed(() => ticketActiveBars.value.reduce((sum, item) => sum + item.value, 0));
const ticketResolvedTotal = computed(() => {
  const hit = ticketBars.value.find((item) => item.label === '办结' || item.label === '已办结');
  return hit?.value || Number(overview.value?.ticketResolved || 0);
});
const nodeShare = (value: number) => {
  const total = ticketActiveTotal.value || 1;
  return `${Math.max(4, Math.round((value / total) * 100))}%`;
};

const aiBars = computed(() => [
  {
    label: '智能接听',
    value: Number(overview.value?.aiAnswerCount || 0),
    color: '#2563eb',
    onClick: () => openCallRecord({ direction: 'INBOUND' })
  },
  {
    label: '生成工单',
    value: Number(overview.value?.aiTicketCount || 0),
    color: '#0ea5e9',
    onClick: () => openAiTickets()
  },
  {
    label: '转人工',
    value: Number(overview.value?.aiTransferCount || 0),
    color: '#818cf8',
    onClick: () => openCallRecord()
  }
]);

const ticketChartRef = ref<HTMLDivElement>();
const aiChartRef = ref<HTMLDivElement>();
let ticketChart: echarts.ECharts | undefined;
let aiChart: echarts.ECharts | undefined;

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
      ticketActiveBars.value.map((item) => ({ name: item.label, value: item.value, color: item.color })),
      '在办'
    ),
    true
  );
};

const renderAiChart = () => {
  if (!aiChartRef.value) return;
  aiChart ||= echarts.init(aiChartRef.value);
  aiChart.setOption(
    doughnutOption(
      aiBars.value.map((item) => ({ name: item.label, value: item.value, color: item.color })),
      '智能体'
    ),
    true
  );
};

const renderOverviewCharts = async () => {
  await nextTick();
  renderTicketChart();
  renderAiChart();
};

const resizeOverviewCharts = () => {
  ticketChart?.resize();
  aiChart?.resize();
};

const trafficStats = computed(() => [
  {
    label: '智能体接待',
    value: overview.value?.aiAnswerCount || 0,
    suffix: '',
    warn: false,
    icon: Cpu,
    onClick: () => openCallRecord({ direction: 'INBOUND' })
  },
  {
    label: '人工接待',
    value: overview.value?.agentAnswerCount || 0,
    suffix: '',
    warn: false,
    icon: Headset,
    onClick: () => openCallRecord({ direction: 'INBOUND' })
  },
  {
    label: '自动回访',
    value: overview.value?.autoCallbackCount || 0,
    suffix: '',
    warn: false,
    icon: Share,
    onClick: () => hasTicketListMenu.value && openTicket({ ...periodQuery(), visitMode: 'AI' })
  }
]);

type TodoAction = 'VISIT' | 'FLOW' | 'RESOLVE';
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

const todos = computed<TodoItem[]>(() => {
  const items: TodoItem[] = [];
  if (hasTicketListMenu.value) {
    items.push({
      title: '待回访客户',
      description: (overview.value?.ticketVisitPending || 0) > 0 ? '人工 / 智能体待回访' : '暂无待回访',
      count: `${overview.value?.ticketVisitPending || 0} 单`,
      tone: 'blue',
      tagType: 'warning',
      icon: Share,
      urgent: (overview.value?.ticketVisitPending || 0) > 0,
      action: 'VISIT'
    });
  }
  if (showTicketPanel.value) {
    items.push({
      title: '待流转工单',
      description: (overview.value?.ticketFlowPending || 0) > 0 ? '正式单待处理' : '暂无待流转',
      count: `${overview.value?.ticketFlowPending || 0} 单`,
      tone: 'blue',
      tagType: 'info',
      icon: Document,
      urgent: (overview.value?.ticketFlowPending || 0) > 0,
      action: 'FLOW'
    });
  }
  if (hasTicketListMenu.value) {
    items.push({
      title: '待办结工单',
      description: (overview.value?.ticketResolvePending || 0) > 0 ? '处理中待办结' : '暂无待办结',
      count: `${overview.value?.ticketResolvePending || 0} 单`,
      tone: 'green',
      tagType: 'success',
      icon: Tickets,
      urgent: (overview.value?.ticketResolvePending || 0) > 0,
      action: 'RESOLVE'
    });
  }
  return items;
});

const activeTodoCount = computed(() => todos.value.filter((item) => item.urgent).length);

type DashboardLinkKey =
  | 'ticket'
  | 'callRecord'
  | 'workspace'
  | 'report'
  | 'screenHome'
  | 'outage'
  | 'ticketVisit';
type QuickAction = {
  label: string;
  desc: string;
  tone: string;
  icon: Component;
  routeKey: DashboardLinkKey;
};

const quickActions: QuickAction[] = [
  { label: '工作台', desc: '坐席接听处理', tone: 'blue', icon: Headset, routeKey: 'workspace' },
  { label: '工单管理', desc: '工单闭环处理', tone: 'blue', icon: Tickets, routeKey: 'ticket' },
  { label: '通话记录', desc: '呼入呼出明细', tone: 'blue', icon: Phone, routeKey: 'callRecord' },
  { label: '报表', desc: '话务与业务统计', tone: 'green', icon: DataAnalysis, routeKey: 'report' },
  { label: '大屏', desc: '现场实时监控', tone: 'green', icon: Monitor, routeKey: 'screenHome' },
  { label: '停水管理', desc: '停水计划发布', tone: 'blue', icon: Warning, routeKey: 'outage' }
];

const joinRoutePath = (parent: string, path?: string) => {
  const current = String(path || '');
  if (!current) return parent || '/';
  if (current.startsWith('/')) return current;
  const base = !parent || parent === '/' ? '' : parent.replace(/\/$/, '');
  return `${base}/${current}`.replace(/\/+/g, '/');
};

type SidebarPage = { path: string; title: string; name: string; query: Record<string, string> };

const parseRouteQuery = (query: unknown): Record<string, string> => {
  if (!query) return {};
  if (typeof query === 'string') {
    try {
      const parsed = JSON.parse(query);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }
  if (typeof query === 'object') {
    return Object.fromEntries(
      Object.entries(query as Record<string, unknown>).map(([key, value]) => [key, String(value ?? '')])
    );
  }
  return {};
};

const lastPathSeg = (path: string) => path.split('/').filter(Boolean).pop() || '';

const collectSidebarPages = (routes: RouteRecordRaw[] = [], parent = ''): SidebarPage[] => {
  const pages: SidebarPage[] = [];
  routes.forEach((route) => {
    if (route.hidden) return;
    const fullPath = joinRoutePath(parent, route.path);
    if (route.children?.length) {
      pages.push(...collectSidebarPages(route.children, fullPath));
      return;
    }
    const title = String(route.meta?.title || '');
    if (!title) return;
    pages.push({
      path: fullPath,
      title,
      name: String(route.name || ''),
      query: parseRouteQuery((route as RouteRecordRaw & { query?: unknown }).query)
    });
  });
  return pages;
};

const sidebarPages = computed(() => collectSidebarPages(permissionStore.sidebarRouters as RouteRecordRaw[]));

const isWaterReportPage = (page: SidebarPage) => page.path.includes('/water-report') || page.path.includes('water-hotline');
const isTicketListPage = (page: SidebarPage) =>
  !isWaterReportPage(page) && ['ticket', 'ticket-simple', 'ticket-all', 'ticket-internal', 'ticket-gov'].includes(lastPathSeg(page.path));
const isCallRecordPage = (page: SidebarPage) => lastPathSeg(page.path) === 'call-record';
const isWorkspacePage = (page: SidebarPage) => lastPathSeg(page.path) === 'agent-workspace';
const isPlanReportPage = (page: SidebarPage) =>
  page.path.includes('/plan/') && ['ops', 'flow', 'sla', 'ai', 'topic', 'agent'].includes(lastPathSeg(page.path));
const isHotlineScreenPage = (page: SidebarPage) => lastPathSeg(page.path) === 'screen' && page.path.includes('water-report');
const isOutagePage = (page: SidebarPage) => lastPathSeg(page.path) === 'water-outage';
const isAiDraftPage = (page: SidebarPage) => lastPathSeg(page.path) === 'ticket-ai-drafts';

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

const matchDashboardPages = (key: DashboardLinkKey) => {
  const pages = sidebarPages.value;
  if (key === 'ticket' || key === 'ticketVisit') return pages.filter(isTicketListPage);
  if (key === 'callRecord') return pages.filter(isCallRecordPage);
  if (key === 'workspace') return pages.filter(isWorkspacePage);
  if (key === 'report') return pages.filter(isPlanReportPage);
  if (key === 'screenHome') return pages.filter(isHotlineScreenPage);
  if (key === 'outage') return pages.filter(isOutagePage);
  return [];
};

const resolveDashboardPath = (key: DashboardLinkKey) => {
  const pages = matchDashboardPages(key);
  if (!pages.length) return '';
  if (key === 'ticket' || key === 'ticketVisit') {
    const order = ['ticket-all', 'ticket', 'ticket-simple', 'ticket-internal', 'ticket-gov'];
    for (const leaf of order) {
      const hit = pages.find((page) => lastPathSeg(page.path) === leaf);
      if (hit && isNavigablePath(hit.path)) return hit.path;
    }
  }
  if (key === 'report') {
    const order = ['ops', 'flow', 'sla', 'ai', 'topic', 'agent'];
    for (const leaf of order) {
      const hit = pages.find((page) => lastPathSeg(page.path) === leaf);
      if (hit && isNavigablePath(hit.path)) return hit.path;
    }
  }
  return pickBestPath(pages.map((page) => page.path)) || '';
};

const hasDashboardLink = (key: DashboardLinkKey) => !!resolveDashboardPath(key);
const hasPageLeaf = (leaf: string) => sidebarPages.value.some((page) => lastPathSeg(page.path) === leaf && !isWaterReportPage(page));
const hasCallRecord = computed(() => sidebarPages.value.some(isCallRecordPage));
const hasFormalTicket = computed(() => hasPageLeaf('ticket'));
const hasSimpleTicket = computed(() => hasPageLeaf('ticket-simple'));
const hasAllTicket = computed(() => hasPageLeaf('ticket-all'));
const hasInternalTicket = computed(() => hasPageLeaf('ticket-internal'));
const hasGovTicket = computed(() => hasPageLeaf('ticket-gov'));
const hasAiDrafts = computed(() => sidebarPages.value.some(isAiDraftPage));
const hasTicketListMenu = computed(
  () =>
    hasFormalTicket.value ||
    hasSimpleTicket.value ||
    hasAllTicket.value ||
    hasInternalTicket.value ||
    hasGovTicket.value
);
const hasTicketMenu = computed(() => hasTicketListMenu.value || hasAiDrafts.value);
const showTicketPanel = computed(() => hasFormalTicket.value || hasInternalTicket.value || hasAllTicket.value);
const showTodoPanel = computed(() => hasTicketListMenu.value);
const ticketPanelActionLabel = computed(() => {
  if (hasFormalTicket.value) return '正式工单';
  if (hasInternalTicket.value) return '内部工单';
  if (hasAllTicket.value) return '全部工单';
  return '';
});
const showAiPanel = computed(() => hasCallRecord.value || hasAiDrafts.value);
const showPeriodFilter = computed(() => showAiPanel.value || hasCallRecord.value);
const dashboardTitle = computed(() => {
  if (hasCallRecord.value) return '智能客服业务看板';
  if (hasTicketMenu.value) return '工单业务看板';
  return '业务看板';
});
const dashboardSubtitle = computed(() => {
  if (hasCallRecord.value) return '电话与智能体跟所选时段；工单看当前存量。';
  if (hasTicketMenu.value) return '按当前账号可见的工单菜单汇总存量与待办。';
  return '首页只展示当前账号已授权菜单对应的入口。';
});
const visibleQuickActions = computed(() => quickActions.filter((action) => hasDashboardLink(action.routeKey)));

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

const navigateDashboard = (key: DashboardLinkKey, query?: Record<string, string>) => {
  const path = resolveDashboardPath(key);
  if (!path || !isNavigablePath(path)) return;
  if (key === 'screenHome' && (path.includes('water-hotline-screen') || path.includes('/screen/') || path.endsWith('/screen'))) {
    window.open(path.includes('/water-report/screen') ? '/water-hotline-screen' : path, '_blank');
    return;
  }
  void router.push(query ? { path, query } : path);
};

const resolveTicketPathByKind = (ticketKind?: string, callSource?: string) => {
  const source = String(callSource || '').toUpperCase();
  const kind =
    source === 'GOV' || source === 'GOVERNMENT' || source === 'GOV_12345' ? 'gov' : String(ticketKind || 'ALL');
  const leafMap: Record<string, string[]> = {
    formal: ['ticket'],
    simple: ['ticket-simple'],
    ALL: ['ticket-all', 'ticket'],
    gov: ['ticket-gov'],
    internal: ['ticket-internal'],
    aiDrafts: ['ticket-ai-drafts']
  };
  const leaves = leafMap[kind] || leafMap.ALL;
  const pages = sidebarPages.value.filter((page) => leaves.includes(lastPathSeg(page.path)) && !isWaterReportPage(page));
  const byLeaf = pickBestPath(pages.map((page) => page.path));
  if (byLeaf) return byLeaf;
  return resolveDashboardPath('ticket');
};

const openTicket = (query: Record<string, string> = {}) => {
  const handlePath = String(query.handlePath || '').trim().toUpperCase();
  const kind =
    handlePath === 'INTERNAL' ? 'internal' : query.ticketKind || 'ALL';
  const path = resolveTicketPathByKind(kind, query.callSource);
  if (!path || !isNavigablePath(path)) return;
  const nextQuery = { ticketKind: 'ALL', ...query };
  if (String(nextQuery.callSource || '').toUpperCase() === 'GOV_12345') {
    nextQuery.callSource = 'GOV';
  }
  if (handlePath === 'INTERNAL') {
    nextQuery.ticketKind = 'formal';
    nextQuery.handlePath = 'INTERNAL';
  } else if (String(nextQuery.ticketKind || '') === 'formal' && !nextQuery.handlePath) {
    nextQuery.handlePath = 'SECONDARY';
  }
  void router.push({ path, query: nextQuery });
};
const openTicketByKind = (ticketKind: string) => openTicket({ ticketKind });
const openTicketPanel = () => {
  if (hasFormalTicket.value) {
    openTicket({ ticketKind: 'formal' });
    return;
  }
  if (hasInternalTicket.value) {
    openTicket({ ticketKind: 'internal', handlePath: 'INTERNAL' });
    return;
  }
  openTicket({ ticketKind: 'ALL' });
};
const openTicketByNode = (dispatchStatus?: string) => {
  if (!dispatchStatus) {
    openTicketPanel();
    return;
  }
  if (hasFormalTicket.value) {
    openTicket({ ticketKind: 'formal', dispatchStatus });
    return;
  }
  if (hasInternalTicket.value) {
    openTicket({ ticketKind: 'internal', handlePath: 'INTERNAL', dispatchStatus });
    return;
  }
  openTicket({ ticketKind: 'ALL', dispatchStatus });
};
const openCallRecord = (extra?: Record<string, string>) => {
  if (!hasCallRecord.value) return;
  navigateDashboard('callRecord', { ...periodQuery(), ...extra });
};
const openAiTickets = () => {
  if (hasAiDrafts.value) {
    const path = pickBestPath(sidebarPages.value.filter(isAiDraftPage).map((page) => page.path));
    if (path && isNavigablePath(path)) {
      void router.push({ path, query: { ticketKind: 'aiDrafts' } });
      return;
    }
  }
  if (!hasTicketListMenu.value) return;
  openTicket({ ...periodQuery(), ticketKind: 'ALL', aiSource: '1' });
};
const openTicketVisit = () => {
  // 回访入口统一落到工单列表（带 visitOnly），不再依赖独立回访菜单
  openTicket({ visitOnly: '1', ticketKind: 'ALL' });
};

const handleTodo = (todo: TodoItem) => {
  if (todo.action === 'VISIT') openTicketVisit();
  if (todo.action === 'FLOW') openTicket({ ticketKind: 'formal', ticketStatus: 'OPEN' });
  if (todo.action === 'RESOLVE') openTicket({ ticketStatus: 'PROCESSING' });
};

const handleQuickAction = (action: QuickAction) => {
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
  aiChart?.dispose();
  ticketChart = undefined;
  aiChart = undefined;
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
  grid-template-columns: repeat(var(--metric-cols, 4), minmax(0, 1fr));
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

.main-grid.is-single,
.bottom-grid.is-single {
  grid-template-columns: 1fr;
}

.bottom-grid {
  grid-template-columns: 1.05fr 1fr;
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
  align-self: stretch;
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

.overview-body--nodes {
  align-items: center;
  grid-template-columns: minmax(132px, 0.85fr) minmax(200px, 1.25fr);
  gap: 8px 18px;
}

.overview-chart {
  width: 100%;
  height: 176px;
  min-width: 0;
}

.overview-chart--nodes {
  height: 168px;
}

.overview-legend {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
}

.node-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.node-row {
  display: grid;
  grid-template-columns: 72px minmax(0, 1fr) 40px;
  align-items: center;
  gap: 10px;
  width: 100%;
  min-height: 32px;
  padding: 4px 2px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition: background 0.15s ease;

  &:hover {
    background: var(--soft);
  }

  &.is-attention .node-row__num {
    color: #c2410c;
  }
}

.node-row__name {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  color: var(--ink);
  font-size: 13px;
  font-weight: 600;
  white-space: nowrap;
}

.node-row__bar {
  display: block;
  height: 6px;
  overflow: hidden;
  border-radius: 999px;
  background: #eef2f7;

  i {
    display: block;
    height: 100%;
    border-radius: inherit;
    opacity: 0.85;
  }
}

.node-row__num {
  color: var(--ink);
  font-size: 15px;
  font-weight: 720;
  font-variant-numeric: tabular-nums;
  text-align: right;
  line-height: 1;
}

.node-empty {
  margin: 0;
  padding: 12px 4px;
  color: var(--muted);
  font-size: 13px;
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

  &.legend-row--compact {
    min-height: 34px;
    padding: 6px 10px;
    border-radius: 8px;

    strong {
      font-size: 15px;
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
  grid-template-columns: repeat(3, minmax(0, 1fr));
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

.quick-entry {
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.quick-entry__badge {
  padding: 3px 10px;
  border-radius: 999px;
  border: 1px solid var(--line);
  background: #f8fafc;
  font-size: 12px;
  color: var(--muted);
}

.quick-entry__grid {
  display: grid;
  flex: 1;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  grid-auto-rows: minmax(58px, 1fr);
  gap: 8px;
  align-content: stretch;
  min-height: 0;
}

.quick-entry__grid.is-one {
  grid-template-columns: 1fr;
  grid-auto-rows: minmax(0, 1fr);
}

.quick-entry__grid.is-odd .quick-tile:last-child {
  grid-column: 1 / -1;
}

.quick-entry.is-one .quick-entry__grid {
  min-height: 148px;
}

.quick-entry.is-one .quick-tile {
  height: 100%;
  min-height: 148px;
  padding: 24px 22px;
  gap: 16px;
  overflow: hidden;
  border-radius: 14px;
  border-color: rgba(37, 99, 235, 0.12);
  background:
    linear-gradient(135deg, rgba(37, 99, 235, 0.1) 0%, rgba(14, 165, 233, 0.05) 42%, #fff 100%);
}

.quick-entry.is-one .quick-tile.is-green {
  border-color: rgba(15, 118, 110, 0.14);
  background:
    linear-gradient(135deg, rgba(15, 118, 110, 0.1) 0%, rgba(20, 184, 166, 0.05) 42%, #fff 100%);
}

.quick-entry.is-one .quick-tile::after {
  content: '';
  position: absolute;
  right: -36px;
  bottom: -48px;
  width: 168px;
  height: 168px;
  border-radius: 50%;
  background: rgba(37, 99, 235, 0.06);
  pointer-events: none;
}

.quick-entry.is-one .quick-tile.is-green::after {
  background: rgba(15, 118, 110, 0.07);
}

.quick-entry.is-one .quick-tile__icon {
  width: 52px;
  height: 52px;
  border-radius: 16px;
  font-size: 24px;
}

.quick-entry.is-one .quick-tile__title {
  font-size: 18px;
}

.quick-entry.is-one .quick-tile__desc {
  margin-top: 2px;
  font-size: 13px;
}

.quick-entry.is-one .quick-tile__arrow {
  display: none;
}

.quick-tile__enter {
  display: none;
}

.quick-entry.is-one .quick-tile__enter {
  position: relative;
  z-index: 1;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex: 0 0 auto;
  margin-left: auto;
  padding: 8px 14px;
  border-radius: 999px;
  background: #2563eb;
  color: #fff;
  font-size: 13px;
  font-weight: 600;
  line-height: 1;
}

.quick-entry.is-one .quick-tile.is-green .quick-tile__enter {
  background: #0f766e;
}

.quick-entry.is-one .quick-tile:hover .quick-tile__enter {
  filter: brightness(1.05);
}

.quick-tile {
  position: relative;
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 10px;
  width: 100%;
  min-height: 58px;
  padding: 11px 12px;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: linear-gradient(180deg, #fff 0%, #f8fafc 100%);
  box-sizing: border-box;
  transition: border-color 0.18s ease, background 0.18s ease, transform 0.18s ease, box-shadow 0.18s ease;

  &:hover {
    border-color: rgba(37, 99, 235, 0.22);
    background: #fff;
    transform: translateY(-1px);
    box-shadow: 0 8px 18px rgba(15, 23, 42, 0.06);

    .quick-tile__arrow {
      color: #64748b;
      transform: translateX(3px);
    }

    .quick-tile__icon {
      transform: scale(1.05);
    }
  }
}

.quick-tile__icon {
  display: grid;
  place-items: center;
  flex: 0 0 auto;
  width: 36px;
  height: 36px;
  border-radius: 10px;
  font-size: 16px;
  transition: transform 0.18s ease;
}

.quick-tile.is-blue .quick-tile__icon {
  color: #2563eb;
  background: rgba(37, 99, 235, 0.1);
}

.quick-tile.is-green .quick-tile__icon {
  color: #0f766e;
  background: rgba(15, 118, 110, 0.12);
}

.quick-tile__text {
  display: grid;
  flex: 1;
  gap: 2px;
  min-width: 0;
}

.quick-tile__title,
.quick-tile__desc {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  writing-mode: horizontal-tb;
  letter-spacing: normal;
}

.quick-tile__title {
  color: var(--ink);
  font-size: 13px;
  font-weight: 700;
}

.quick-tile__desc {
  color: var(--muted);
  font-size: 11px;
}

.quick-tile__arrow {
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
  .overview-body,
  .overview-body--nodes {
    grid-template-columns: 1fr;
  }

  .overview-chart {
    height: 150px;
  }

  .overview-chart--nodes {
    height: 140px;
  }

  .node-row {
    grid-template-columns: 68px minmax(0, 1fr) 36px;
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

  .quick-entry__grid {
    grid-template-columns: 1fr;
  }
}
</style>

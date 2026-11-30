import type { RouteRecordRaw } from 'vue-router';

/** false = 按权限全量展示侧栏 */
export const SIDEBAR_MENU_FILTER_ENABLED = false;

/** 仅保留这些业务（标题全等或包含） */
const ALLOW_TITLE_EXACT = new Set([
  '首页',
  '供水热线',
  '供水对接',
  '客户管理',
  '工单管理',
  '表单模板',
  '坐席工作台',
  '热线数据大屏',
  '话务量一览',
  '办理事项详单',
  '交办事项一览',
  '客服日报',
  '智能客服概况'
]);

const ALLOW_TITLE_INCLUDES = [
  '供水',
  '客户管理',
  '工单管理',
  '表单模板',
  '坐席工作台',
  '客户列表',
  '工单列表',
  '热线数据大屏',
  '话务量',
  '办理事项',
  '交办事项',
  '客服日报',
  '智能客服概况'
];

/** 路径白名单（更稳，避免靠宽词误伤/误留） */
const ALLOW_PATH_INCLUDES = [
  '/index',
  'water-hotline',
  'water-integration',
  '/customer',
  'callcenter/customer',
  'callcenter/ticket',
  'callcenter/form-template',
  'form-template',
  'agent-workspace'
];

/** 一律屏蔽（通用运营菜单；不误伤供水「报表中心 / 热线数据大屏」） */
const DENY_TITLE_INCLUDES = [
  'IPPBX',
  'SIP',
  '网关',
  '分机',
  '任务',
  '外呼',
  '系统管理',
  '系统监控',
  '通话监控',
  '通话管理',
  '质检',
  '统计报表',
  '报表管理',
  '租户',
  '许可证',
  'License',
  '开放接口',
  '短信',
  '缓存',
  '日志',
  '定时',
  '代码生成',
  'AI策略',
  '监控大屏',
  '坐席状态',
  '首页大屏',
  'AI大屏'
];

const titleOf = (route: RouteRecordRaw) => String(route.meta?.title || '').trim();
const pathOf = (route: RouteRecordRaw) => String(route.path || '');

const isDenied = (route: RouteRecordRaw) => {
  const title = titleOf(route);
  return DENY_TITLE_INCLUDES.some((kw) => title.includes(kw));
};

const isAllowedSelf = (route: RouteRecordRaw) => {
  if (isDenied(route)) return false;
  const title = titleOf(route);
  const path = pathOf(route);
  if (!title && !path) return false;
  if (title && ALLOW_TITLE_EXACT.has(title)) return true;
  if (title && ALLOW_TITLE_INCLUDES.some((kw) => title.includes(kw))) return true;
  if (ALLOW_PATH_INCLUDES.some((kw) => path.includes(kw))) return true;
  return false;
};

const hasVisibleChildren = (route: RouteRecordRaw) =>
  Array.isArray(route.children) && route.children.some((child) => !child.hidden);

const isHomeRoute = (route: RouteRecordRaw) => {
  const title = titleOf(route);
  const path = pathOf(route);
  if (title === '首页' || path === '/index' || path === 'index') return true;
  return Array.isArray(route.children) && route.children.some((child) => isHomeRoute(child));
};

const isAgentWorkspaceRoute = (route: RouteRecordRaw) => {
  const title = titleOf(route);
  const path = pathOf(route);
  if (title === '坐席工作台' || path.includes('agent-workspace')) return true;
  return Array.isArray(route.children) && route.children.some((child) => isAgentWorkspaceRoute(child));
};

/** 侧栏置顶「首页」，避免空 path / hidden 导致丢菜单 */
const HOME_SIDEBAR_ROUTE: RouteRecordRaw = {
  path: '/index',
  name: 'IndexSidebar',
  meta: { title: '首页', icon: 'dashboard' },
  children: [
    {
      path: '',
      name: 'Index',
      meta: { title: '首页', icon: 'dashboard', affix: true }
    }
  ]
};

const AGENT_WORKSPACE_SIDEBAR_ROUTE: RouteRecordRaw = {
  path: '/callcenter/agent-workspace',
  name: 'AgentWorkspaceSidebar',
  meta: { title: '坐席工作台', icon: 'phone' },
  children: [
    {
      path: '',
      name: 'AgentCallWorkspace',
      meta: { title: '坐席工作台', icon: 'phone', noCache: true }
    }
  ]
};

export const filterSidebarMenus = (routes: RouteRecordRaw[] = []): RouteRecordRaw[] => {
  const walk = (list: RouteRecordRaw[]): RouteRecordRaw[] => {
    const result: RouteRecordRaw[] = [];
    for (const route of list) {
      // 隐藏路由不进侧栏展示列表，避免空白项
      if (route.hidden) continue;

      const filteredChildren = route.children ? walk(route.children) : [];
      const selfOk = !SIDEBAR_MENU_FILTER_ENABLED || isAllowedSelf(route);

      if (selfOk) {
        const nextChildren = filteredChildren.length
          ? filteredChildren
          : (route.children || []).filter((child) => {
              if (child.hidden) return false;
              if (SIDEBAR_MENU_FILTER_ENABLED && isDenied(child)) return false;
              // 父级已放行时，子级只要有标题就留
              return Boolean(titleOf(child) || pathOf(child));
            });

        // 目录型但过滤后没有可展示子项 → 丢弃，避免空壳菜单
        if (hasVisibleChildren(route) && nextChildren.length === 0) continue;
        // 无标题且无子项 → 丢弃
        if (!titleOf(route) && nextChildren.length === 0) continue;

        result.push({
          ...route,
          children: nextChildren.length ? nextChildren : undefined
        });
        continue;
      }

      if (filteredChildren.length) {
        // 仅因子级命中而保留的父级：必须有标题，否则也是空白项
        if (!titleOf(route)) {
          result.push(...filteredChildren);
        } else {
          result.push({
            ...route,
            alwaysShow: true,
            children: filteredChildren
          });
        }
      }
    }
    return result;
  };

  if (!SIDEBAR_MENU_FILTER_ENABLED) {
    return routes.filter((route) => !route.hidden);
  }

  const filtered = walk(routes);
  const withoutPinned = filtered.filter((route) => !isHomeRoute(route) && !isAgentWorkspaceRoute(route));
  return [HOME_SIDEBAR_ROUTE, AGENT_WORKSPACE_SIDEBAR_ROUTE, ...withoutPinned];
};

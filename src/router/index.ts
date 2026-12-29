import { createWebHistory, createRouter, RouteRecordRaw } from 'vue-router';
/* Layout */
import Layout from '@/layout/index.vue';

/**
 * Note: 路由配置项
 *
 * hidden: true                     // 当设置 true 的时候该路由不会再侧边栏出现 如401，login等页面，或者如一些编辑页面/edit/1
 * alwaysShow: true                 // 当你一个路由下面的 children 声明的路由大于1个时，自动会变成嵌套的模式--如组件页面
 *                                  // 只有一个时，会将那个子路由当做根路由显示在侧边栏--如引导页面
 *                                  // 若你想不管路由下面的 children 声明的个数都显示你的根路由
 *                                  // 你可以设置 alwaysShow: true，这样它就会忽略之前定义的规则，一直显示根路由
 * redirect: noRedirect             // 当设置 noRedirect 的时候该路由在面包屑导航中不可被点击
 * name:'router-name'               // 设定路由的名字，一定要填写不然使用<keep-alive>时会出现各种问题
 * query: '{"id": 1, "name": "ry"}' // 访问路由的默认传递参数
 * roles: ['admin', 'common']       // 访问路由的角色权限
 * permissions: ['a:a:a', 'b:b:b']  // 访问路由的菜单权限
 * meta : {
    noCache: true                   // 如果设置为true，则不会被 <keep-alive> 缓存(默认 false)
    title: 'title'                  // 设置该路由在侧边栏和面包屑中展示的名字
    icon: 'svg-name'                // 设置该路由的图标，对应路径src/assets/icons/svg
    breadcrumb: false               // 如果设置为false，则不会在breadcrumb面包屑中显示
    activeMenu: '/system/user'      // 当路由设置了该属性，则会高亮相对应的侧边栏。
  }
 */

// 公共路由
export const constantRoutes: RouteRecordRaw[] = [
  {
    path: '/redirect',
    component: Layout,
    hidden: true,
    children: [
      {
        path: '/redirect/:path(.*)',
        component: () => import('@/views/redirect/index.vue')
      }
    ]
  },
  {
    path: '/social-callback',
    hidden: true,
    component: () => import('@/layout/components/SocialCallback/index.vue')
  },
  {
    path: '/login',
    component: () => import('@/views/login-callops.vue'),
    hidden: true
  },
  {
    path: '/register',
    component: () => import('@/views/register.vue'),
    hidden: true
  },
  {
    path: '/chat/:channelKey',
    component: () => import('@/views/public/chat/index.vue'),
    hidden: true,
    meta: { title: '在线客服' }
  },
  {
    path: '/screen/home',
    component: () => import('@/views/screen/home/index.vue'),
    hidden: true,
    meta: { title: '首页大屏', noCache: true }
  },
  {
    path: '/screen/ai',
    component: () => import('@/views/screen/ai/index.vue'),
    hidden: true,
    meta: { title: 'AI大屏', noCache: true }
  },
  {
    path: '/:pathMatch(.*)*',
    component: () => import('@/views/error/404.vue'),
    hidden: true
  },
  {
    path: '/401',
    component: () => import('@/views/error/401.vue'),
    hidden: true
  },
  {
    path: '/',
    component: Layout,
    redirect: '/index',
    children: [
      {
        path: 'index',
        component: () => import('@/views/index.vue'),
        name: 'Index',
        meta: { title: '首页', icon: 'dashboard', affix: true }
      }
    ]
  },
  {
    path: '/user',
    component: Layout,
    hidden: true,
    redirect: 'noredirect',
    children: [
      {
        path: 'profile',
        component: () => import('@/views/system/user/profile/index.vue'),
        name: 'Profile',
        meta: { title: '个人中心', icon: 'user' }
      }
    ]
  },
  {
    path: '/water-hotline-screen',
    component: () => import('@/views/water-hotline/screen/SituationView.vue'),
    name: 'WaterHotlineScreen',
    hidden: true,
    meta: { title: '热线数据大屏', noCache: true }
  },
  {
    path: '/water-report',
    component: Layout,
    redirect: '/water-report/legacy/traffic',
    hidden: true,
    meta: { title: '统计报表', icon: 'chart' },
    children: [
      {
        path: 'legacy',
        component: () => import('@/components/ParentView/index.vue'),
        name: 'WaterReportLegacy',
        redirect: '/water-report/legacy/traffic',
        meta: { title: '客服业务报表', icon: 'list' },
        children: [
          {
            path: 'traffic',
            component: () => import('@/views/water-hotline/report/DetailView.vue'),
            name: 'WaterHotlineReportTraffic',
            meta: { title: '话务量一览', icon: 'chart', reportId: 'traffic' }
          },
          {
            path: 'detail',
            component: () => import('@/views/water-hotline/report/DetailView.vue'),
            name: 'WaterHotlineReportDetail',
            meta: { title: '办理事项详单', icon: 'table', reportId: 'detail' }
          },
          {
            path: 'ticket',
            component: () => import('@/views/water-hotline/report/DetailView.vue'),
            name: 'WaterHotlineReportTicket',
            meta: { title: '交办事项一览', icon: 'form', reportId: 'ticket' }
          },
          {
            path: 'daily',
            component: () => import('@/views/water-hotline/report/DetailView.vue'),
            name: 'WaterHotlineReportDaily',
            meta: { title: '客服日报', icon: 'time', reportId: 'daily' }
          }
        ]
      },
      {
        path: 'plan',
        component: () => import('@/components/ParentView/index.vue'),
        name: 'WaterReportPlan',
        redirect: '/water-report/plan/ops',
        meta: { title: '运营分析报表', icon: 'chart' },
        children: [
          {
            path: 'ops',
            component: () => import('@/views/water-hotline/report/DetailView.vue'),
            name: 'WaterHotlineReportOps',
            meta: { title: '话务运营', icon: 'chart', reportId: 'ops' }
          },
          {
            path: 'ai',
            component: () => import('@/views/water-hotline/report/DetailView.vue'),
            name: 'WaterHotlineReportAi',
            meta: { title: 'AI效能分析', icon: 'guide', reportId: 'ai' }
          },
          {
            path: 'flow',
            component: () => import('@/views/water-hotline/report/DetailView.vue'),
            name: 'WaterHotlineReportFlow',
            meta: { title: '工单分类与流转', icon: 'tree-table', reportId: 'flow' }
          },
          {
            path: 'sla',
            component: () => import('@/views/water-hotline/report/DetailView.vue'),
            name: 'WaterHotlineReportSla',
            meta: { title: '处置时效与回访', icon: 'time', reportId: 'sla' }
          },
          {
            path: 'topic',
            component: () => import('@/views/water-hotline/report/DetailView.vue'),
            name: 'WaterHotlineReportTopic',
            meta: { title: '业务专题', icon: 'list', reportId: 'topic' }
          },
          {
            path: 'agent',
            component: () => import('@/views/water-hotline/report/DetailView.vue'),
            name: 'WaterHotlineReportAgent',
            meta: { title: '坐席绩效', icon: 'peoples', reportId: 'agent' }
          }
        ]
      },
      {
        path: 'workstats',
        component: () => import('@/views/water-hotline/report/DetailView.vue'),
        name: 'WaterHotlineReportWorkStats',
        meta: { title: '工单统计分析', icon: 'chart', reportId: 'workstats' }
      },
      // 兼容旧路径
      { path: 'traffic', redirect: '/water-report/legacy/traffic', hidden: true },
      { path: 'detail', redirect: '/water-report/legacy/detail', hidden: true },
      { path: 'ticket', redirect: '/water-report/legacy/ticket', hidden: true },
      { path: 'daily', redirect: '/water-report/legacy/daily', hidden: true },
      { path: 'ops', redirect: '/water-report/plan/ops', hidden: true },
      { path: 'ai', redirect: '/water-report/plan/ai', hidden: true },
      { path: 'sla', redirect: '/water-report/plan/sla', hidden: true },
      { path: 'topic', redirect: '/water-report/plan/topic', hidden: true },
      {
        path: 'screen',
        component: () => import('@/views/screen/ScreenLaunch.vue'),
        name: 'WaterHotlineScreenLaunch',
        meta: { title: '热线数据大屏', icon: 'monitor', screenPath: '/water-hotline-screen', noCache: true }
      },
      {
        path: 'opinion',
        component: () => import('@/views/water-hotline/opinion/index.vue'),
        name: 'WaterHotlineOpinion',
        meta: { title: '舆情分析前置预警', icon: 'warning', noCache: true }
      }
    ]
  },
  {
    path: '/water-manage',
    component: Layout,
    redirect: '/callcenter/water-outage',
    hidden: true,
    meta: { title: '业务管理', icon: 'tool' },
    children: [
      {
        path: 'water-outage',
        redirect: '/callcenter/water-outage',
        hidden: true,
        meta: { title: '停水管理' }
      },
      {
        path: 'business-config',
        redirect: '/callcenter/water-business-config',
        hidden: true,
        meta: { title: '回访分流' }
      },
      {
        path: 'visit-conditions',
        redirect: '/callcenter/water-visit-conditions',
        hidden: true,
        meta: { title: '分流条件' }
      },
      {
        path: 'water-integration',
        redirect: '/callcenter/water-integration',
        hidden: true,
        meta: { title: '供水对接' }
      }
    ]
  },
  {
    path: '/water-hotline',
    component: Layout,
    redirect: '/water-report/legacy/traffic',
    hidden: true,
    meta: { title: '供水热线', icon: 'phone' },
    children: [
      {
        path: 'ai-flow',
        redirect: '/water-report/plan/ai',
        hidden: true,
        meta: { title: 'AI效能分析' }
      },
      {
        path: 'call',
        redirect: '/water-report/legacy/traffic',
        hidden: true,
        meta: { title: '来电弹屏' }
      },
      {
        path: 'tickets/internal',
        redirect: '/callcenter/ticket-internal',
        hidden: true,
        meta: { title: '内部工单' }
      },
      {
        path: 'tickets/query',
        redirect: '/callcenter/ticket',
        hidden: true,
        meta: { title: '工单综合查询' }
      },
      {
        path: 'tickets/simple',
        redirect: '/callcenter/ticket',
        hidden: true,
        meta: { title: '简易工单' }
      },
      {
        path: 'visits',
        redirect: '/callcenter/ticket-visit',
        hidden: true,
        meta: { title: '回访列表' }
      },
      {
        path: 'tickets',
        redirect: '/callcenter/ticket',
        hidden: true,
        meta: { title: '内部工单' }
      },
      {
        path: 'reports',
        redirect: '/water-report/legacy/traffic',
        hidden: true,
        meta: { title: '报表中心', activeMenu: '/water-report/legacy/traffic' }
      },
      {
        path: 'report/:id',
        redirect: (to) => {
          const id = String(to.params.id || '')
          const legacy = new Set(['traffic', 'detail', 'ticket', 'daily'])
          const plan = new Set(['ops', 'ai', 'flow', 'sla', 'topic', 'agent'])
          if (legacy.has(id)) return `/water-report/legacy/${id}`
          if (plan.has(id)) return `/water-report/plan/${id}`
          if (id === 'opinion') return '/water-report/opinion'
          return `/water-report/${id}`
        },
        hidden: true
      },
      {
        path: 'screen',
        redirect: '/water-report/screen',
        hidden: true,
        meta: { title: '热线数据大屏' }
      },
      {
        path: 'ticket/:id',
        redirect: (to) => `/callcenter/ticket/process/${to.params.id}`,
        hidden: true,
        meta: { title: '工单详情' }
      }
    ]
  },
  {
    path: '/callcenter/ticket',
    component: Layout,
    hidden: true,
    children: [
      {
        path: '',
        component: () => import('@/views/callcenter/ticket/index.vue'),
        name: 'TicketWorkflowForm',
        meta: { title: '正式工单', activeMenu: '/callcenter/callcenter-operation/ticket' }
      },
      {
        path: 'process/:id',
        component: () => import('@/views/callcenter/ticket/process.vue'),
        name: 'TicketProcess',
        meta: {
          title: '工单处理',
          activeMenu: '/callcenter/callcenter-operation/ticket',
          noCache: true
        }
      }
    ]
  },
  {
    path: '/callcenter/ticket-internal',
    component: Layout,
    hidden: true,
    children: [
      {
        path: '',
        component: () => import('@/views/callcenter/ticket/index.vue'),
        name: 'TicketInternalList',
        meta: {
          title: '内部工单',
          activeMenu: '/callcenter/callcenter-operation/ticket-internal'
        }
      }
    ]
  },
  {
    path: '/callcenter/ticket-visit',
    component: Layout,
    hidden: true,
    children: [
      {
        path: '',
        component: () => import('@/views/callcenter/ticket/visit/index.vue'),
        name: 'TicketVisitList',
        meta: { title: '回访列表', activeMenu: '/callcenter/ticket-visit' }
      }
    ]
  },
  {
    path: '/call-history/call-record',
    component: Layout,
    hidden: true,
    children: [
      {
        path: '',
        component: () => import('@/views/callcenter/call-record/index.vue'),
        name: 'CallRecordDrill',
        meta: { title: '通话记录', activeMenu: '/call-history/call-record', noCache: true }
      }
    ]
  },
  // 兼容旧路径
  {
    path: '/callcenter/call-record',
    redirect: '/call-history/call-record',
    hidden: true
  },
  {
    path: '/callcenter/water-integration',
    component: Layout,
    children: [
      {
        path: '',
        component: () => import('@/views/callcenter/water-integration/index.vue'),
        name: 'WaterIntegration',
        meta: { title: '供水对接', icon: 'guide' }
      }
    ]
  },
  {
    path: '/callcenter/water-business-config',
    component: Layout,
    children: [
      {
        path: '',
        component: () => import('@/views/callcenter/water-business-config/index.vue'),
        name: 'WaterBusinessConfig',
        meta: { title: '回访分流', icon: 'edit' }
      }
    ]
  },
  {
    path: '/callcenter/water-visit-conditions',
    component: Layout,
    children: [
      {
        path: '',
        component: () => import('@/views/callcenter/water-visit-conditions/index.vue'),
        name: 'WaterVisitConditions',
        meta: { title: '分流条件', icon: 'list' }
      }
    ]
  },
  {
    path: '/callcenter/water-outage',
    component: Layout,
    children: [
      {
        path: '',
        component: () => import('@/views/callcenter/water-outage/index.vue'),
        name: 'WaterOutage',
        meta: { title: '停水管理', icon: 'warning' }
      }
    ]
  },
  {
    path: '/callcenter/water-arrears-outage',
    redirect: '/callcenter/water-outage?type=ARREARS',
    hidden: true
  },
  {
    path: '/callcenter/water-affected-users',
    component: Layout,
    children: [
      {
        path: '',
        component: () => import('@/views/callcenter/water-affected-users/index.vue'),
        name: 'WaterAffectedUsers',
        meta: { title: '受影响用户查询', icon: 'guide' }
      }
    ]
  },
  {
    path: '/water-arrears-outage',
    redirect: '/callcenter/water-outage?type=ARREARS',
    hidden: true
  },
  // 兼容旧路径
  {
    path: '/water-hotline/water-integration',
    redirect: '/callcenter/water-integration',
    hidden: true
  },
  {
    path: '/water-hotline/water-business-config',
    redirect: '/callcenter/water-business-config',
    hidden: true
  },
  {
    path: '/water-hotline/business-config',
    redirect: '/callcenter/water-business-config',
    hidden: true
  },
  {
    path: '/water-hotline/visit-conditions',
    redirect: '/callcenter/water-visit-conditions',
    hidden: true
  },
  {
    path: '/water-manage/visit-conditions',
    redirect: '/callcenter/water-visit-conditions',
    hidden: true
  },
  {
    path: '/water-hotline/water-outage',
    redirect: '/callcenter/water-outage',
    hidden: true
  },
  {
    path: '/water-business-config',
    redirect: '/callcenter/water-business-config',
    hidden: true
  },
  {
    path: '/water-integration',
    redirect: '/callcenter/water-integration',
    hidden: true
  },
  {
    path: '/water-outage',
    redirect: '/callcenter/water-outage',
    hidden: true
  },
  {
    path: '/water-affected-users',
    redirect: '/callcenter/water-affected-users',
    hidden: true
  },
  {
    path: '/water-hotline/water-affected-users',
    redirect: '/callcenter/water-affected-users',
    hidden: true
  },
  {
    path: '/water-integration/config',
    redirect: '/callcenter/water-integration',
    hidden: true
  },
  {
    // 侧栏由 sys_menu 提供；此处仅作路由兜底
    path: '/callcenter/agent-workspace',
    component: Layout,
    hidden: true,
    children: [
      {
        path: '',
        component: () => import('@/views/callcenter/agent-workspace/index.vue'),
        name: 'AgentCallWorkspace',
        meta: { title: '坐席工作台', icon: 'phone', noCache: true }
      }
    ]
  },
  {
    path: '/callcenter/customer-detail',
    component: Layout,
    hidden: true,
    children: [
      {
        path: ':customerId',
        component: () => import('@/views/callcenter/customer/detail.vue'),
        name: 'CustomerDetailWorkspace',
        meta: { title: '客户详情', noCache: true, activeMenu: '/customer/customer' }
      }
    ]
  }
];

// 动态路由，基于用户权限动态去加载
export const dynamicRoutes: RouteRecordRaw[] = [

];

/**
 * 创建路由
 */
const router = createRouter({
  history: createWebHistory(import.meta.env.VITE_APP_CONTEXT_PATH),
  routes: constantRoutes,
  // 刷新时，滚动条位置还原
  scrollBehavior(to, from, savedPosition) {
    if (savedPosition) {
      return savedPosition;
    }
    return { top: 0 };
  }
});

export default router;

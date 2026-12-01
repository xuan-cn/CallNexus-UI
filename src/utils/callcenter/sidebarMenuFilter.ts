import type { RouteRecordRaw } from 'vue-router';

/**
 * 侧栏菜单以 sys_menu + 角色授权为准，不再做前端白名单过滤。
 * 保留函数是为了兼容 permission store 调用点。
 */
export const SIDEBAR_MENU_FILTER_ENABLED = false;

export const filterSidebarMenus = (routes: RouteRecordRaw[] = []): RouteRecordRaw[] =>
  routes.filter((route) => !route.hidden);

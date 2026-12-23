import { to as tos } from 'await-to-js';
import router from './router';
import NProgress from 'nprogress';
import 'nprogress/nprogress.css';
import { getToken } from '@/utils/auth';
import { isHttp, isPathMatch } from '@/utils/validate';
import { isRelogin } from '@/utils/request';
import { useUserStore } from '@/store/modules/user';
import { useSettingsStore } from '@/store/modules/settings';
import { usePermissionStore } from '@/store/modules/permission';
import { ElMessage } from 'element-plus/es';
import { beginWorkspace, failWorkspace, finishWorkspace, workspacePhase } from './workspaceTransition';

// 默认 trickle 偏慢，菜单切换时顶栏会拖很久
NProgress.configure({ showSpinner: false, speed: 180, trickleSpeed: 120, minimum: 0.25 });
const whiteList = ['/login', '/register', '/social-callback', '/register*', '/register/*', '/chat/*'];
const screenPathPattern = '/screen/*';

const isWhiteList = (path: string) => {
  return whiteList.some((pattern) => isPathMatch(pattern, path));
};

const isScreenPath = (path: string) => isPathMatch(screenPathPattern, path);

const isAccessibleRoute = (fullPath: string) => {
  const resolved = router.resolve(fullPath);
  return resolved.matched.length > 0 && !resolved.matched.some((record) => record.path === '/:pathMatch(.*)*');
};

const registerAccessRoutes = async () => {
  const accessRoutes = await usePermissionStore().generateRoutes();
  accessRoutes.forEach((route) => {
    if (!isHttp(route.path)) {
      router.addRoute(route);
    }
  });
};

router.beforeEach(async (to) => {
  if (workspacePhase.value === 'idle' && (!getToken() || useUserStore().roles.length > 0)) NProgress.start();
  if (getToken()) {
    to.meta.title && useSettingsStore().setTitle(to.meta.title as string);
    /* has token*/
    if (to.path === '/login') {
      NProgress.done();
      return { path: '/' };
    }
    if (isWhiteList(to.path)) {
      return true;
    }
    if (useUserStore().roles.length === 0) {
      isRelogin.show = true;
      beginWorkspace();
      // 判断当前用户是否已拉取完user_info信息
      const [err] = await tos(useUserStore().getInfo());
      if (err) {
        try {
          await useUserStore().logout();
        } finally {
          isRelogin.show = false;
          failWorkspace();
        }
        ElMessage.error(err);
        return { path: '/' };
      }
      isRelogin.show = false;

      // 大屏是常量路由，先放行进页；菜单权限后台补齐，避免整屏卡在启动加载
      if (isScreenPath(to.path)) {
        void registerAccessRoutes();
        return true;
      }

      await registerAccessRoutes();
      // 登录页可能携带上一个账号访问过的地址。当前账号没有该菜单时回到首页，
      // 避免动态路由加载完成后仍重新进入 catch-all 404。
      if (!isAccessibleRoute(to.fullPath)) {
        return { path: '/index', replace: true };
      }
      // hack：确保 addRoute 完成后按目标路由重新进入
      return { path: to.path, replace: true, query: to.query, hash: to.hash };
    }
    return true;
  }

  // 没有token
  if (isWhiteList(to.path)) {
    // 在免登录白名单，直接进入
    return true;
  }
  const redirect = encodeURIComponent(to.fullPath || '/');
  NProgress.done(true);
  return `/login?redirect=${redirect}`; // 否则全部重定向到登录页
});

router.onError(() => {
  NProgress.done();
  failWorkspace();
});

router.afterEach((_to, _from, failure) => {
  // 初始化使用全屏过渡，普通菜单跳转沿用顶部进度条。
  NProgress.done();
  if (failure) failWorkspace();
  else if (workspacePhase.value === 'loading') void finishWorkspace();
});

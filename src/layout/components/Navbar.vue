<template>
  <div class="navbar" :class="'nav' + navType">
    <template v-if="navType !== NavTypeEnum.TOP">
      <el-tooltip :content="$t('navbar.sidebarToggle')" placement="bottom">
        <button id="hamburger-container" type="button" class="nav-icon" :aria-label="$t('navbar.sidebarToggle')" :aria-expanded="appStore.sidebar.opened" @click="toggleSideBar">
          <el-icon><Fold v-if="appStore.sidebar.opened" /><Expand v-else /></el-icon>
        </button>
      </el-tooltip>
      <span class="navbar-split" aria-hidden="true" />
    </template>
    <top-nav v-if="navType == NavTypeEnum.MIX" id="topmenu-container" class="topmenu-container" />

    <template v-if="navType == NavTypeEnum.TOP">
      <logo v-show="showLogo" :collapse="false"></logo>
      <top-bar id="topbar-container" class="topbar-container" />
    </template>

    <agent-toolbar v-if="phoneVisible" ref="agentToolbarRef" />
    <el-button v-else type="primary" plain @click="phoneVisible = true">{{ $t('navbar.agentPhone') }}</el-button>
    <span class="navbar-split tools-divider" aria-hidden="true" />
    <div v-click-outside="closeTools" class="tools" @keydown.esc="closeTools">
      <el-tooltip :content="$t('navbar.tools')" placement="bottom">
        <button type="button" class="nav-icon tools-toggle" :aria-label="$t('navbar.tools')" :aria-expanded="toolsOpen" @click="toolsOpen = !toolsOpen">
          <el-icon><More /></el-icon>
        </button>
      </el-tooltip>
      <div class="communication" :class="{ expanded: toolsOpen }">
        <el-popover placement="bottom" trigger="click" :width="300" :persistent="false">
          <template #reference>
            <button type="button" class="nav-icon" :aria-label="$t('navbar.message')" :title="$t('navbar.message')">
              <el-badge :value="newNotice" :hidden="!newNotice" :max="99"><el-icon><Bell /></el-icon></el-badge>
            </button>
          </template>
          <notice />
        </el-popover>
        <AiAssistantDrawer v-if="canUseAiAssistant" />
      </div>
    </div>
    <span class="navbar-split user-divider" aria-hidden="true" />
    <el-dropdown trigger="click" @command="handleCommand" @visible-change="userOpen = $event">
      <button type="button" class="avatar-wrapper" :class="{ expanded: userOpen }" :aria-label="userStore.name" :title="userStore.name">
        <el-avatar :key="userStore.avatar" :size="32" :src="userStore.avatar === defaultAvatar ? undefined : userStore.avatar">
          <el-icon><User /></el-icon>
        </el-avatar>
        <span class="username">{{ userStore.name }}</span>
        <el-icon class="user-arrow"><ArrowDown /></el-icon>
      </button>
          <template #dropdown>
            <el-dropdown-menu>
              <router-link v-if="!dynamic" to="/user/profile">
                <el-dropdown-item>{{ proxy.$t('navbar.personalCenter') }}</el-dropdown-item>
              </router-link>
              <el-dropdown-item v-if="settingsStore.showSettings" command="setLayout">
                <span>{{ proxy.$t('navbar.layoutSetting') }}</span>
              </el-dropdown-item>
              <el-dropdown-item divided command="logout">
                <span>{{ proxy.$t('navbar.logout') }}</span>
              </el-dropdown-item>
            </el-dropdown-menu>
          </template>
    </el-dropdown>
  </div>
</template>

<script setup lang="ts">
import { Fold, Expand, Bell, ArrowDown, More, User } from '@element-plus/icons-vue';
import { ClickOutside as vClickOutside } from 'element-plus';
import defaultAvatar from '@/assets/images/profile.jpg';
import { useAppStore } from '@/store/modules/app';
import { useUserStore } from '@/store/modules/user';
import { useSettingsStore } from '@/store/modules/settings';
import { useNoticeStore } from '@/store/modules/notice';
import { getTenantList } from '@/api/login';
import { dynamicClear, dynamicTenant } from '@/api/system/tenant';
import { TenantVO } from '@/api/types';
import notice from './notice/index.vue';
import router from '@/router';
import { ElMessageBoxOptions } from 'element-plus/es/components/message-box/src/message-box.type';
import { NavTypeEnum } from '@/enums/NavTypeEnum';
import Logo from '@/layout/components/Sidebar/Logo.vue';
import TopBar from './TopBar';
import AiAssistantDrawer from './AiAssistantDrawer.vue';
import AgentToolbar from './AgentToolbar.vue';

const appStore = useAppStore();
const userStore = useUserStore();
const settingsStore = useSettingsStore();
const noticeStore = storeToRefs(useNoticeStore());
const newNotice = computed(() => noticeStore.state.value.notices.filter(item => !item.read).length);
const userOpen = ref(false);
const toolsOpen = ref(false);
const closeTools = () => { toolsOpen.value = false; };
// Mobile starts without a phone session. Keep an active session mounted across resizes.
const phoneVisible = ref(appStore.device !== 'mobile');
watch(() => appStore.device, device => { if (device !== 'mobile') phoneVisible.value = true; });
const agentToolbarRef = ref<InstanceType<typeof AgentToolbar>>();

const { proxy } = getCurrentInstance() as ComponentInternalInstance;

const userId = ref(userStore.userId);
const canUseAiAssistant = computed(() => userStore.permissions.includes('*:*:*') || userStore.permissions.includes('callcenter:ai-conversation:chat'));
const navType = computed(() => settingsStore.navType);
const showLogo = computed(() => settingsStore.sidebarLogo);

const companyName = ref(undefined);
const tenantList = ref<TenantVO[]>([]);
// 是否切换了租户
const dynamic = ref(false);
// 租户开关
const tenantEnabled = ref(true);

// 动态切换
const dynamicTenantEvent = async (tenantId: string) => {
  if (companyName.value != null && companyName.value !== '') {
    await dynamicTenant(tenantId);
    dynamic.value = true;
    await proxy?.$router.push('/');
    await proxy?.$tab.closeAllPage();
    await proxy?.$tab.refreshPage();
  }
};

const dynamicClearEvent = async () => {
  await dynamicClear();
  dynamic.value = false;
  await proxy?.$router.push('/');
  await proxy?.$tab.closeAllPage();
  await proxy?.$tab.refreshPage();
};

/** 租户列表 */
const initTenantList = async () => {
  const { data } = await getTenantList(true);
  tenantEnabled.value = data.tenantEnabled === undefined ? true : data.tenantEnabled;
  if (tenantEnabled.value) {
    tenantList.value = data.voList;
  }
};

defineExpose({
  initTenantList,
  agentToolbarRef
});

const toggleSideBar = () => {
  appStore.toggleSideBar(false);
};

const logout = async () => {
  await ElMessageBox.confirm('确定注销并退出系统吗？', '提示', {
    confirmButtonText: '确定',
    cancelButtonText: '取消',
    type: 'warning'
  } as ElMessageBoxOptions);
  userStore.logout().then(() => {
    router.replace({
      path: '/login',
      query: {
        redirect: encodeURIComponent(router.currentRoute.value.fullPath || '/')
      }
    });
    proxy?.$tab.closeAllPage();
  });
};

const emits = defineEmits(['setLayout']);
const setLayout = () => {
  emits('setLayout');
};
// 定义Command方法对象 通过key直接调用方法
const commandMap: { [key: string]: any } = {
  setLayout,
  logout
};
const handleCommand = (command: string) => {
  // 判断是否存在该方法
  if (commandMap[command]) {
    commandMap[command]();
  }
};
</script>
<style lang="scss" scoped>
.navbar {
  container: header / inline-size;
  position:relative; display:flex; align-items:center; box-sizing:border-box;
  height:56px; padding:0 24px; gap:20px;
  background:var(--nav-bg);border-bottom:1px solid var(--nav-border);
  color:var(--nav-text);font-size:14px;
}
.navbar-split {flex:none;width:1px;height:20px;background:var(--nav-line)}
.topmenu-container,.topbar-container{min-width:0;flex:0 1 auto;overflow:auto;max-width:30%}
.tools {position:relative;margin-left:auto}
.communication,.avatar-wrapper,.nav-icon,.navbar :deep(.ai-entry) {
  display:flex;align-items:center;gap:8px;
}
.avatar-wrapper,.nav-icon,.navbar :deep(.ai-entry){
  flex:none;justify-content:center;cursor:pointer;border:0;background:transparent;border-radius:8px;
  transition:background-color .18s,color .18s;
}
.nav-icon,.navbar :deep(.ai-entry){
  width:36px;height:36px;padding:0;font-size:20px;color:var(--nav-icon);
  &:hover{background:var(--nav-hover);color:var(--nav-blue)}
}
.nav-icon :deep(.el-badge){display:flex}
.nav-icon :deep(.el-badge__content.is-fixed){top:1px;right:4px;height:16px;line-height:14px;font-size:10px;padding:0 4px;}
.avatar-wrapper {
 height:40px;padding:0 8px;font-family:inherit;font-size:14px;font-weight:500;color:var(--nav-text);
 &:hover,&.expanded{background:var(--nav-avatar-hover)}
 .el-avatar{background:#e8f0ff;color:#3b82f6;font-size:18px}
 .username{max-width:100px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
 .user-arrow{font-size:14px;color:var(--nav-muted);transition:transform .18s}
 &.expanded .user-arrow{transform:rotate(180deg)}
}
.nav-icon.tools-toggle{display:none}
@media(max-width:1599px){.navbar{padding-inline:18px;gap:14px}}
@media(max-width:1365px){.navbar{padding-inline:12px;gap:10px}}
@container header (max-width:1060px){.username{display:none}}
@container header (max-width:820px){
 .nav-icon.tools-toggle{display:flex}
 .tools-divider,.user-divider,.user-arrow{display:none}
 .avatar-wrapper{padding:0}
 .communication{display:none;position:absolute;right:0;top:42px;z-index:1300;padding:6px;border-radius:8px;background:var(--nav-bg);border:1px solid var(--nav-line)}
 .communication.expanded{display:flex}
}
@media(max-width:650px){.navbar{padding-inline:6px;gap:4px}.navbar-split{display:none}}
</style>

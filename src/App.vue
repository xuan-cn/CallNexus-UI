<template>
  <el-config-provider :locale="appStore.locale" :size="appStore.size">
    <router-view />
    <WorkspaceLoader v-if="orbAnchor || workspacePhase !== 'idle'" />
  </el-config-provider>
</template>

<script setup lang="ts">
import WorkspaceLoader from './WorkspaceLoader.vue';
import { orbAnchor, workspacePhase } from './workspaceTransition';
import { useSettingsStore } from '@/store/modules/settings';
import { handleThemeStyle } from '@/utils/theme';
import { useAppStore } from '@/store/modules/app';

const appStore = useAppStore();

onMounted(() => {
  nextTick(() => {
    // 初始化主题样式
    handleThemeStyle(useSettingsStore().theme);
  });
});
</script>

<template>
  <span v-if="showSummary && !profile?.tags.length" class="caller-profile-summary" role="status">
    <template v-if="profile">{{ profile.total ? `近 7 天呼入 ${profile.total} 通，未达到标记条件` : '近 7 天无已结束的呼入' }}</template>
    <template v-else-if="status === 'loading'">正在统计近 7 天来电…</template>
    <template v-else-if="status === 'unavailable'">暂时无法读取来电记录</template>
    <template v-else>无主号码，无法统计来电</template>
  </span>
  <el-tooltip v-for="tag in profile?.tags || []" :key="tag" :content="profileHint" placement="top">
    <el-tag size="small" effect="plain" type="info">{{ tag }}</el-tag>
  </el-tooltip>
</template>

<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue';
import { listCallRecords } from '@/api/callcenter/call-record';
import { recentCallerProfile } from './recentCallerProfile';

const props = defineProps<{ phone?: string; showSummary?: boolean }>();
const profile = shallowRef<ReturnType<typeof recentCallerProfile>>();
const status = shallowRef<'idle' | 'loading' | 'ready' | 'unavailable'>('idle');
const profileHint = computed(() => {
  const value = profile.value;
  return value ? `近 7 天最近 ${value.total} 通已结束的呼入，24 小时内 ${value.daily} 通，未接通 ${value.missed} 通` : '';
});

watch(() => props.phone?.trim(), async (number, _, onCleanup) => {
  profile.value = undefined;
  status.value = number ? 'loading' : 'idle';
  if (!number) return;
  let current = true;
  onCleanup(() => { current = false; });
  try {
    const response = await listCallRecords({
      pageNum: 1,
      pageSize: 10,
      participantNumber: number,
      callerNumber: number,
      direction: 'INBOUND',
      callStatus: 'ENDED'
    });
    if (current) {
      profile.value = recentCallerProfile(response.rows || [], number);
      status.value = 'ready';
    }
  } catch {
    if (current) status.value = 'unavailable';
  }
}, { immediate: true });
</script>

<style scoped>
.caller-profile-summary {
  color: var(--el-text-color-secondary);
  font-size: 12px;
}
</style>

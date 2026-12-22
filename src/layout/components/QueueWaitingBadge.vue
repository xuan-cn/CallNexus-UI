<template>
  <span
    class="queue-waiting"
    :class="{ active: count != null && count > 0 }"
    :title="count == null ? '暂未获取排队人数' : allQueues ? '全部队列，含振铃未接听' : '所属技能组队列，含振铃未接听'"
    role="status"
  >
    当前排队
    <strong>{{ count ?? '--' }}</strong>人
  </span>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue';
import { getQueueWaitingCount } from '@/api/callcenter/call-queue-monitor';

defineProps<{ allQueues: boolean }>();
const count = ref<number>();
let loading = false;
let timer: ReturnType<typeof setInterval>;

const refresh = async () => {
  if (document.hidden || loading) return;
  loading = true;
  try {
    const { data } = await getQueueWaitingCount();
    count.value = /^\d+$/.test(String(data)) ? Number(data) : undefined;
  } catch {
    count.value = undefined;
  } finally {
    loading = false;
  }
};

onMounted(() => {
  refresh();
  timer = setInterval(refresh, 10000);
  document.addEventListener('visibilitychange', refresh);
});

onUnmounted(() => {
  clearInterval(timer);
  document.removeEventListener('visibilitychange', refresh);
});
</script>

<style scoped>
.queue-waiting {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 4px;
  padding: 0 9px;
  border-radius: 6px;
  background: var(--el-fill-color-light);
  color: var(--el-text-color-regular);
  font-size: 13px;
  line-height: 28px;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

.active {
  color: var(--el-color-warning-dark-2);
  background: var(--el-color-warning-light-9);
}

@media (max-width: 1280px) {
  .queue-waiting {
    gap: 2px;
    padding: 0 4px;
  }
}
</style>

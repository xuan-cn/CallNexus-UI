<template>
  <div class="affected-page">
    <div class="toolbar">
      <span class="title">受影响用户查询</span>
      <label>
        iframe 基址
        <input v-model="iframeBase" type="text" spellcheck="false" placeholder="http://host/webgis/iframe.html" />
      </label>
      <label>
        Token
        <input v-model="token" type="text" spellcheck="false" placeholder="后端换取或手工粘贴" />
      </label>
      <button type="button" :disabled="loading" @click="fetchToken">从后端换票</button>
      <button type="button" :disabled="loading" @click="reload">重新加载</button>
      <span class="status" :class="{ ok: statusOk }">{{ statusText }}</span>
    </div>
    <div class="main">
      <div class="frame-wrap">
        <iframe
          v-if="frameUrl"
          ref="frameRef"
          :src="frameUrl"
          title="受影响用户查询"
        />
        <div v-else class="frame-empty">
          {{ emptyHint }}
        </div>
      </div>
      <aside class="result">
        <div class="result-head">
          <h2>postMessage 结果</h2>
          <button type="button" @click="replay">回显测试</button>
          <button type="button" @click="copyJson">复制 JSON</button>
        </div>
        <div class="summary">{{ summaryText }}</div>
        <pre>{{ resultJson }}</pre>
      </aside>
    </div>
  </div>
</template>

<script setup lang="ts" name="WaterAffectedUsers">
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import { getWaterOutageMapUrl } from '@/api/callcenter/water-outage';

const DEFAULT_IFRAME_BASE = 'http://198.40.1.2:8877/webgis/iframe.html';
const HASH_ROUTE = '/queryAffectedUsers';

const route = useRoute();
const router = useRouter();

const iframeBase = ref(DEFAULT_IFRAME_BASE);
const token = ref('');
const frameUrl = ref('');
const loading = ref(false);
const statusText = ref('等待接入结果...');
const statusOk = ref(false);
const summaryText = ref('尚未收到结果');
const resultJson = ref('{}');
const latestResult = ref<Record<string, any> | null>(null);
const frameRef = ref<HTMLIFrameElement | null>(null);
const lastError = ref('');

const emptyHint = computed(() => {
  if (lastError.value) return lastError.value;
  return '请先「从后端换票」或填写 Token 后点击「重新加载」';
});

const buildIframeUrl = () => {
  const base = (iframeBase.value || DEFAULT_IFRAME_BASE).trim();
  if (!base) return '';
  try {
    const url = new URL(base);
    const t = token.value.trim();
    if (t) url.searchParams.set('token', t);
    else url.searchParams.delete('token');
    url.hash = HASH_ROUTE;
    return url.toString();
  } catch {
    const t = token.value.trim();
    const sep = base.includes('?') ? '&' : '?';
    return `${base}${t ? `${sep}token=${encodeURIComponent(t)}` : ''}#${HASH_ROUTE}`;
  }
};

const syncQuery = () => {
  const query: Record<string, string> = {};
  if (token.value.trim()) query.token = token.value.trim();
  if (iframeBase.value.trim() && iframeBase.value.trim() !== DEFAULT_IFRAME_BASE) {
    query.base = iframeBase.value.trim();
  }
  router.replace({ query }).catch(() => undefined);
};

const reload = () => {
  statusText.value = '加载中...';
  statusOk.value = false;
  summaryText.value = '尚未收到结果';
  resultJson.value = '{}';
  latestResult.value = null;
  lastError.value = '';
  syncQuery();
  const url = buildIframeUrl();
  if (!url) {
    frameUrl.value = '';
    statusText.value = 'iframe 基址无效';
    return;
  }
  if (!token.value.trim()) {
    frameUrl.value = '';
    statusText.value = '缺少 Token';
    lastError.value = '请先从后端换票，或手工粘贴 Token';
    return;
  }
  // remount iframe
  frameUrl.value = '';
  requestAnimationFrame(() => {
    frameUrl.value = url;
  });
};

const parseBackendMapUrl = (mapUrl: string) => {
  try {
    const url = new URL(mapUrl);
    const t = url.searchParams.get('token') || '';
    url.searchParams.delete('token');
    const hash = url.hash || '';
    url.hash = '';
    return {
      base: url.toString().replace(/\?$/, ''),
      token: t,
      hash
    };
  } catch {
    const m = mapUrl.match(/[?&]token=([^&#]+)/);
    return {
      base: mapUrl.split('?')[0].split('#')[0] || DEFAULT_IFRAME_BASE,
      token: m ? decodeURIComponent(m[1]) : '',
      hash: ''
    };
  }
};

const fetchToken = async () => {
  loading.value = true;
  statusText.value = '正在从后端换票...';
  statusOk.value = false;
  lastError.value = '';
  try {
    const data = await getWaterOutageMapUrl();
    if (!data?.configured || data.source !== 'GIS') {
      throw new Error(data?.message || '供水对接未启用受影响用户 GIS');
    }
    if (!data.mapUrl) {
      throw new Error(data.message || 'GIS 已配置，但当前环境访问不到内网换票地址');
    }
    const parsed = parseBackendMapUrl(data.mapUrl);
    if (parsed.base) iframeBase.value = parsed.base;
    if (parsed.token) token.value = parsed.token;
    statusText.value = '换票成功，正在加载...';
    reload();
  } catch (e: any) {
    const msg = e?.message || '换票失败';
    lastError.value = msg;
    statusText.value = msg;
    ElMessage.warning(msg);
  } finally {
    loading.value = false;
  }
};

const resolveAllowedOrigin = () => {
  try {
    return new URL((iframeBase.value || DEFAULT_IFRAME_BASE).trim()).origin;
  } catch {
    return 'http://198.40.1.2:8877';
  }
};

const onMessage = (event: MessageEvent) => {
  const frame = frameRef.value;
  if (frame?.contentWindow && event.source && event.source !== frame.contentWindow) return;
  const allowedOrigin = resolveAllowedOrigin();
  if (event.origin && event.origin !== allowedOrigin && event.origin !== window.location.origin) {
    return;
  }
  const data = event?.data;
  if (!data || data.type !== 'AFFECTED_USERS_RESULT') return;

  const payload = data.data || {};
  const userIds = Array.isArray(payload.userIds) ? payload.userIds : [];
  const burstPoint = Array.isArray(payload.burstPoint) ? payload.burstPoint.join(', ') : '无';

  statusText.value = '已收到结果';
  statusOk.value = true;
  summaryText.value = `用户数：${userIds.length}，爆管点：${burstPoint}`;
  resultJson.value = JSON.stringify(payload, null, 2);
  latestResult.value = payload;
};

/** 文档：#/queryAffectedUsers?geometry=…&burstPoint=x,y */
const buildEchoUrl = (payload: Record<string, any>) => {
  const url = new URL((iframeBase.value || DEFAULT_IFRAME_BASE).trim());
  const t = token.value.trim();
  if (t) url.searchParams.set('token', t);
  const routeQuery = new URLSearchParams();
  if (payload?.geometry) {
    routeQuery.set(
      'geometry',
      typeof payload.geometry === 'string' ? payload.geometry : JSON.stringify(payload.geometry)
    );
  }
  if (Array.isArray(payload?.burstPoint) && payload.burstPoint.length >= 2) {
    routeQuery.set('burstPoint', `${payload.burstPoint[0]},${payload.burstPoint[1]}`);
  } else if (typeof payload?.burstPoint === 'string' && payload.burstPoint) {
    routeQuery.set('burstPoint', payload.burstPoint);
  }
  const qs = routeQuery.toString();
  url.hash = `${HASH_ROUTE}${qs ? `?${qs}` : ''}`;
  return url.toString();
};

const replay = () => {
  if (!latestResult.value?.geometry) {
    statusText.value = '尚未收到可回显的结果';
    statusOk.value = false;
    return;
  }
  try {
    const echoUrl = buildEchoUrl(latestResult.value);
    // 当前页 iframe 直接回显，同时保留新开页便于对照
    frameUrl.value = '';
    requestAnimationFrame(() => {
      frameUrl.value = echoUrl;
    });
    statusText.value = '已按结果回显范围';
    statusOk.value = true;
  } catch (e: any) {
    ElMessage.error(e?.message || '回显打开失败');
  }
};

const copyJson = async () => {
  const text = resultJson.value || '';
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
    } else {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    ElMessage.success('已复制');
  } catch {
    ElMessage.error('复制失败');
  }
};

onMounted(() => {
  const q = route.query;
  if (typeof q.token === 'string' && q.token) token.value = q.token;
  if (typeof q.base === 'string' && q.base) iframeBase.value = q.base;
  window.addEventListener('message', onMessage);
  if (token.value) reload();
  else fetchToken();
});

onUnmounted(() => {
  window.removeEventListener('message', onMessage);
});
</script>

<style scoped lang="scss">
.affected-page {
  display: flex;
  flex-direction: column;
  height: calc(100vh - 84px);
  margin: -12px -12px 0;
  background: #0f172a;
  color: #e2e8f0;
}

.toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  padding: 10px 16px;
  background: #1e293b;
  border-bottom: 1px solid #334155;
}

.title {
  font-size: 14px;
  font-weight: 600;
  white-space: nowrap;
}

.toolbar label {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: #94a3b8;
  white-space: nowrap;
}

.toolbar input {
  width: 260px;
  height: 28px;
  padding: 0 8px;
  color: #e2e8f0;
  background: #0f172a;
  border: 1px solid #475569;
  border-radius: 4px;
  outline: none;
  font-size: 12px;
}

.toolbar input:focus {
  border-color: #38bdf8;
}

.toolbar button {
  height: 28px;
  padding: 0 14px;
  color: #0f172a;
  background: #38bdf8;
  border: 0;
  border-radius: 4px;
  cursor: pointer;
  font-size: 12px;
  font-weight: 600;
}

.toolbar button:hover:not(:disabled) {
  background: #7dd3fc;
}

.toolbar button:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.status {
  margin-left: auto;
  font-size: 12px;
  color: #94a3b8;
}

.status.ok {
  color: #4ade80;
}

.main {
  display: flex;
  flex: 1;
  min-height: 0;
}

.frame-wrap {
  flex: 1;
  min-width: 0;
  background: #ffffff;
}

.frame-wrap iframe {
  display: block;
  width: 100%;
  height: 100%;
  border: 0;
}

.frame-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
  padding: 24px;
  color: #64748b;
  background: #f8fafc;
  font-size: 13px;
  text-align: center;
}

.result {
  display: flex;
  flex-direction: column;
  width: 380px;
  border-left: 1px solid #334155;
  background: #0f172a;
}

.result-head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 14px;
  border-bottom: 1px solid #334155;
}

.result-head h2 {
  flex: 1;
  margin: 0;
  font-size: 13px;
  font-weight: 600;
}

.result-head button {
  height: 24px;
  padding: 0 10px;
  color: #cbd5e1;
  background: #1e293b;
  border: 1px solid #475569;
  border-radius: 4px;
  cursor: pointer;
  font-size: 12px;
}

.summary {
  padding: 10px 14px;
  color: #cbd5e1;
  border-bottom: 1px solid #334155;
  font-size: 12px;
  line-height: 18px;
  word-break: break-all;
}

.result pre {
  flex: 1;
  margin: 0;
  padding: 12px 14px;
  overflow: auto;
  color: #93c5fd;
  font-family: Consolas, Monaco, monospace;
  font-size: 12px;
  line-height: 18px;
  white-space: pre-wrap;
  word-break: break-all;
}

@media (max-width: 900px) {
  .main {
    flex-direction: column;
  }

  .result {
    width: 100%;
    height: 220px;
    border-top: 1px solid #334155;
    border-left: 0;
  }

  .toolbar input {
    width: 180px;
  }
}
</style>

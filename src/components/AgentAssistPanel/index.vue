<template>
  <section class="agent-assist-panel" :class="`variant-${variant}`">
    <header v-if="showHeader" class="assist-header">
      <strong>{{ headerTitle }}</strong>
      <el-tag :type="connected ? 'success' : 'info'" effect="plain" round>
        {{ connected ? '实时接收中' : realtime ? '连接中' : '已同步' }}
      </el-tag>
    </header>

    <div
      v-if="variant !== 'assist'"
      ref="transcriptRef"
      class="assist-transcript"
      :class="{ 'is-empty': !dialogueItems.length }"
      @scroll="handleTranscriptScroll"
    >
      <div v-if="dialogueItems.length" class="dialogue-list">
        <article
          v-for="item in dialogueItems"
          :key="String(item.segment.id)"
          class="dialogue-turn"
          :class="`speaker-${String(item.segment.speaker || 'UNKNOWN').toLowerCase()}`"
        >
          <div class="dialogue-row">
            <span class="speaker-avatar" aria-hidden="true">{{ speakerAvatar(item.segment.speaker) }}</span>
            <div class="dialogue-main">
              <div class="dialogue-meta">
                <span class="speaker-label">{{ speakerLabel(item.segment.speaker) }}</span>
              </div>
              <div class="dialogue-bubble">
                <p class="dialogue-text">{{ item.segment.textContent }}</p>
              </div>
              <button
                v-if="item.segment.speaker === 'CUSTOMER' && extractAccountNo(item.segment.textContent)"
                type="button"
                class="account-chip"
                @click="emitApplyAccount(item.segment.textContent)"
              >
                带入户号 {{ extractAccountNo(item.segment.textContent) }}
              </button>
            </div>
          </div>

          <div
            v-if="variant === 'full' && item.segment.speaker === 'CUSTOMER' && (item.suggestion || detail?.assistAgentId)"
            class="segment-suggestion"
            :class="{ 'is-open': isSuggestionExpanded(item.segment.id) }"
          >
            <button class="suggestion-heading" type="button" @click="toggleSuggestion(item.segment.id)">
              <span class="suggestion-badge">建议话术</span>
              <span
                class="suggestion-heading-text"
                :class="{ 'is-expanded': isSuggestionExpanded(item.segment.id) }"
                :title="suggestionTitle(item.suggestion)"
              >
                {{ isSuggestionExpanded(item.segment.id) ? '' : suggestionTitle(item.suggestion) }}
              </span>
              <span class="suggestion-heading-meta">
                {{ isSuggestionExpanded(item.segment.id) ? '收起' : '展开' }}
              </span>
            </button>
            <div v-show="isSuggestionExpanded(item.segment.id)" class="suggestion-body">
              <div v-if="!item.suggestion || item.suggestion.status === 'PROCESSING'" class="assist-thinking">
                <i></i><i></i><i></i><span>正在生成建议</span>
                <el-button v-if="isSuggestionStalled(item.suggestion)" link type="primary" @click.stop="regenerate(item.suggestion!)">
                  重新生成
                </el-button>
              </div>
              <div v-else-if="item.suggestion.status === 'FAILED'" class="assist-failed">
                <span>{{ item.suggestion.failureReason || '建议生成失败' }}</span>
                <el-button link type="primary" @click.stop="regenerate(item.suggestion)">重新生成</el-button>
              </div>
              <template v-else>
                <p class="suggestion-reply">{{ item.suggestion.suggestedReply }}</p>
                <div class="suggestion-actions">
                  <el-button size="small" type="primary" plain @click.stop="copySuggestion(item.suggestion.suggestedReply)">
                    复制话术
                  </el-button>
                  <el-button size="small" plain @click.stop="regenerate(item.suggestion)">换一条</el-button>
                </div>
              </template>
            </div>
          </div>
        </article>
      </div>
      <el-empty v-else description="接通后显示智能体 / 客户对话" :image-size="52" />
    </div>

    <div v-else class="assist-only" :class="{ 'is-empty': !assistCards.length }">
      <div v-if="assistCards.length" class="assist-card-list">
        <article v-for="card in assistCards" :key="String(card.id)" class="assist-card">
          <p class="assist-card-q">{{ card.customerText || '客户诉求' }}</p>
          <div v-if="card.status === 'PROCESSING'" class="assist-thinking">
            <i></i><i></i><i></i><span>正在生成建议</span>
          </div>
          <div v-else-if="card.status === 'FAILED'" class="assist-failed">
            <span>{{ card.failureReason || '建议生成失败' }}</span>
            <el-button link type="primary" @click="regenerate(card)">重新生成</el-button>
          </div>
          <template v-else>
            <span class="suggestion-badge">建议话术</span>
            <p class="assist-card-a">{{ card.suggestedReply || '暂无话术' }}</p>
            <div class="suggestion-actions">
              <el-button size="small" type="primary" plain @click="copySuggestion(card.suggestedReply)">复制话术</el-button>
              <el-button size="small" plain @click="regenerate(card)">换一条</el-button>
            </div>
          </template>
        </article>
      </div>
      <el-empty v-else description="客户开口后，这里给出建议话术" :image-size="52" />
    </div>
  </section>
</template>

<script setup lang="ts">
import { ElMessage } from 'element-plus';
import { getAgentAssist, regenerateAgentAssistSuggestion, streamAgentAssist } from '@/api/callcenter/agent-assist';
import type { AgentAssistDetailVO, AgentAssistStreamEvent, AgentAssistSuggestionVO } from '@/api/callcenter/agent-assist/types';
import type { AiCallTranscriptSegmentVO } from '@/api/callcenter/ai-speech/types';
import type { AiTicketDraftVO } from '@/api/callcenter/ai-ticket-draft';
import { mergeConsecutiveAiSegments } from '@/utils/callcenter/transcript';

const props = withDefaults(
  defineProps<{
    businessCallId?: string;
    /** full=对话+话术, transcript=仅对话, assist=仅话术 */
    variant?: 'full' | 'transcript' | 'assist';
    /** 是否建立实时流；同屏多实例时仅保留一个 realtime */
    realtime?: boolean;
    showHeader?: boolean;
    title?: string;
  }>(),
  {
    businessCallId: '',
    variant: 'full',
    realtime: true,
    showHeader: true,
    title: ''
  }
);

const emit = defineEmits<{
  (e: 'apply-account', accountNo: string): void;
  (e: 'ticket-draft', draft: AiTicketDraftVO): void;
}>();

const headerTitle = computed(() => {
  if (props.title) return props.title;
  if (props.variant === 'transcript') return '智能体对话';
  if (props.variant === 'assist') return '坐席辅助';
  return '通话辅助';
});

/** 从对话文本提取户号（如「户号是 86001234」） */
const extractAccountNo = (text?: string) => {
  const raw = String(text || '');
  const matched =
    raw.match(/户\s*号\s*[是为:：]?\s*([0-9]{6,16})/) ||
    raw.match(/(?:account(?:\s*no)?|户号)\s*[:：]?\s*([0-9]{6,16})/i);
  return matched?.[1] || '';
};

const emitApplyAccount = (text?: string) => {
  const accountNo = extractAccountNo(text);
  if (!accountNo) return;
  emit('apply-account', accountNo);
};

const detail = ref<AgentAssistDetailVO>();
const assistCards = computed(() => [...(detail.value?.suggestions || [])].reverse());
const connected = ref(false);
const transcriptRef = ref<HTMLElement>();
const expandedSuggestionId = ref('');
let streamController: AbortController | undefined;
let reconnectTimer: ReturnType<typeof setTimeout> | undefined;
let reconcileTimer: ReturnType<typeof setInterval> | undefined;
let streamCallId = '';
let loadingDetail = false;
const followLatest = ref(true);

const callId = computed(() => props.businessCallId?.trim() || '');
const segments = computed(() => mergeConsecutiveAiSegments(detail.value?.transcriptSegments || []));
const dialogueItems = computed(() => {
  const suggestions = new Map((detail.value?.suggestions || []).map((item) => [String(item.transcriptSegmentId), item]));
  return segments.value.map((segment) => ({ segment, suggestion: suggestions.get(String(segment.id)) }));
});

const speakerLabel = (speaker?: string) => ({ CUSTOMER: '客户', AGENT: '坐席', AI: '智能体' })[speaker || ''] || '通话方';
const speakerAvatar = (speaker?: string) => ({ CUSTOMER: '客', AGENT: '席', AI: '智' })[speaker || ''] || '通';
const suggestionTitle = (suggestion?: AgentAssistSuggestionVO) => {
  if (suggestion?.status === 'COMPLETED' && suggestion.suggestedReply?.trim()) return suggestion.suggestedReply.trim();
  if (suggestion?.status === 'FAILED') return suggestion.failureReason || '建议生成失败，点击展开重试';
  return '正在生成建议...';
};
const isSuggestionStalled = (suggestion?: AgentAssistSuggestionVO) => {
  if (!suggestion || suggestion.status !== 'PROCESSING' || !suggestion.createTime) return false;
  return Date.now() - new Date(suggestion.createTime).getTime() > 30_000;
};
const suggestionKey = (segmentId: string | number) => String(segmentId);
const isSuggestionExpanded = (segmentId: string | number) => expandedSuggestionId.value === suggestionKey(segmentId);
const toggleSuggestion = (segmentId: string | number) => {
  const key = suggestionKey(segmentId);
  expandedSuggestionId.value = expandedSuggestionId.value === key ? '' : key;
};

const handleTranscriptScroll = () => {
  const element = transcriptRef.value;
  if (!element) return;
  followLatest.value = element.scrollHeight - element.scrollTop - element.clientHeight <= 48;
};

const scrollToBottom = async (force = false) => {
  if (!force && !followLatest.value) return;
  await nextTick();
  const element = transcriptRef.value;
  if (!element) return;
  element.scrollTo({ top: element.scrollHeight, behavior: force ? 'auto' : 'smooth' });
};

const load = async () => {
  if (!callId.value || loadingDetail) {
    if (!callId.value) detail.value = undefined;
    return;
  }
  loadingDetail = true;
  try {
    const shouldFollow = followLatest.value;
    detail.value = (await getAgentAssist(callId.value)).data;
    if (detail.value?.ticketDraft) emit('ticket-draft', detail.value.ticketDraft);
    if (shouldFollow) await scrollToBottom();
  } finally {
    loadingDetail = false;
  }
};

const upsertSegment = (segment?: AiCallTranscriptSegmentVO) => {
  if (!segment) return;
  const current = detail.value || ({ businessCallId: callId.value, transcriptSegments: [], suggestions: [] } as AgentAssistDetailVO);
  const index = current.transcriptSegments.findIndex((item) => String(item.id) === String(segment.id));
  if (index >= 0) current.transcriptSegments[index] = segment;
  else current.transcriptSegments.push(segment);
  detail.value = { ...current, transcriptSegments: [...current.transcriptSegments] };
  void scrollToBottom();
};

const upsertSuggestion = (suggestion?: AgentAssistSuggestionVO) => {
  if (!suggestion) return;
  const current = detail.value || ({ businessCallId: callId.value, transcriptSegments: [], suggestions: [] } as AgentAssistDetailVO);
  const index = current.suggestions.findIndex((item) => String(item.id) === String(suggestion.id));
  if (index >= 0) current.suggestions[index] = suggestion;
  else current.suggestions.push(suggestion);
  detail.value = { ...current, suggestions: [...current.suggestions] };
  void scrollToBottom();
};

const handleStreamEvent = (event: string, payload: AgentAssistStreamEvent) => {
  if (event === 'connected') connected.value = true;
  if (event === 'segment') upsertSegment(payload.segment);
  if (event === 'suggestion') upsertSuggestion(payload.suggestion);
  if (event === 'ticket-draft' && payload.ticketDraft) emit('ticket-draft', payload.ticketDraft);
};

const stopStream = () => {
  if (reconnectTimer) clearTimeout(reconnectTimer);
  reconnectTimer = undefined;
  streamController?.abort();
  streamController = undefined;
  streamCallId = '';
  connected.value = false;
};

const stopReconcile = () => {
  if (reconcileTimer) clearInterval(reconcileTimer);
  reconcileTimer = undefined;
};

const startReconcile = () => {
  stopReconcile();
  if (!callId.value) return;
  reconcileTimer = setInterval(() => void load().catch(() => undefined), props.realtime ? 2000 : 3000);
};

const startStream = () => {
  stopStream();
  if (!props.realtime) {
    connected.value = Boolean(detail.value);
    return;
  }
  const currentCallId = callId.value;
  if (!currentCallId) return;
  streamCallId = currentCallId;
  const connect = () => {
    if (streamCallId !== currentCallId) return;
    const controller = new AbortController();
    streamController = controller;
    streamAgentAssist(currentCallId, handleStreamEvent, controller.signal)
      .catch((error) => {
        if (error?.name !== 'AbortError') console.warn('Agent assist stream disconnected', error);
      })
      .finally(() => {
        connected.value = false;
        if (controller.signal.aborted || streamCallId !== currentCallId) return;
        reconnectTimer = setTimeout(connect, 1500);
      });
  };
  connect();
};

const copySuggestion = async (content?: string) => {
  if (!content) return;
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(content);
  } else {
    const textarea = document.createElement('textarea');
    textarea.value = content;
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand('copy');
    textarea.remove();
  }
  ElMessage.success('建议话术已复制');
};

const regenerate = async (suggestion: AgentAssistSuggestionVO) => {
  if (!callId.value) return;
  await regenerateAgentAssistSuggestion(callId.value, suggestion.id);
  suggestion.status = 'PROCESSING';
  suggestion.suggestedReply = undefined;
  suggestion.failureReason = undefined;
  upsertSuggestion(suggestion);
};

watch(
  callId,
  async () => {
    stopStream();
    stopReconcile();
    expandedSuggestionId.value = '';
    followLatest.value = true;
    await load().catch(() => undefined);
    await scrollToBottom(true);
    startStream();
    startReconcile();
  },
  { immediate: true }
);

onBeforeUnmount(() => {
  stopStream();
  stopReconcile();
});
</script>

<style scoped lang="scss">
.agent-assist-panel {
  padding: 14px;
  border: 1px solid #dbe7f5;
  border-radius: 12px;
  background: #fff;
}

.assist-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 10px;

  strong {
    color: #303133;
    font-size: 15px;
  }
}

.assist-transcript {
  width: 100%;
  box-sizing: border-box;
  min-width: 0;
  min-height: 280px;
  max-height: 560px;
  overflow-y: auto;
  overflow-x: hidden;
  scrollbar-color: #b9c5d6 transparent;
  scrollbar-width: thin;
  padding: 12px 10px;
  border: 1px solid #ebeef5;
  border-radius: 10px;
  background:
    linear-gradient(180deg, #f7fafc 0%, #f5f7fa 100%);

  &::-webkit-scrollbar {
    width: 6px;
  }

  &::-webkit-scrollbar-track {
    background: transparent;
  }

  &::-webkit-scrollbar-thumb {
    border-radius: 6px;
    background: #b9c5d6;
  }
}

.assist-transcript.is-empty,
.assist-only.is-empty {
  display: flex;
  align-items: center;
  justify-content: center;
}

.assist-only {
  min-height: 220px;
  max-height: 560px;
  overflow: auto;
  padding: 8px;
  border: 1px solid #ebeef5;
  border-radius: 8px;
  background: #fff;
}
.assist-card-list {
  display: grid;
  gap: 10px;
}
.assist-card {
  padding: 12px 14px;
  border: 1px solid #dbeafe;
  border-radius: 12px;
  background: linear-gradient(180deg, #ffffff 0%, #ffffff 100%);
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
}
.assist-card-q {
  margin: 0 0 10px;
  color: #909399;
  font-size: 12px;
  line-height: 1.55;
}
.assist-card-a {
  margin: 8px 0 10px;
  color: #0f172a;
  font-size: 13px;
  line-height: 1.65;
  font-weight: 500;
  white-space: pre-wrap;
}
.variant-transcript .assist-transcript,
.variant-assist .assist-only,
.variant-full .assist-transcript {
  min-height: 0;
  max-height: none;
  height: auto;
  flex: 1;
}
.variant-transcript,
.variant-assist,
.variant-full {
  height: 100%;
  min-height: 0;
  display: flex;
  flex-direction: column;
  border: 0;
  padding: 0;
  background: transparent;
  overflow: hidden;
}
.variant-transcript .assist-header,
.variant-assist .assist-header,
.variant-full .assist-header {
  flex-shrink: 0;
  margin-bottom: 8px;
}

.assist-transcript.is-empty :deep(.el-empty) {
  width: 100%;
}

.dialogue-list {
  display: grid;
  min-width: 0;
  gap: 14px;
}

.dialogue-turn {
  display: grid;
  min-width: 0;
  gap: 8px;
}

.dialogue-row {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  max-width: 92%;
}

.dialogue-turn.speaker-agent .dialogue-row,
.dialogue-turn.speaker-ai .dialogue-row {
  margin-left: auto;
  flex-direction: row-reverse;
}

.dialogue-turn.speaker-agent .dialogue-main,
.dialogue-turn.speaker-ai .dialogue-main {
  align-items: flex-end;
}

.dialogue-turn.speaker-agent .dialogue-meta,
.dialogue-turn.speaker-ai .dialogue-meta {
  justify-content: flex-end;
}

.speaker-avatar {
  flex: none;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  font-size: 11px;
  font-weight: 700;
  color: #fff;
  background: #909399;
}

.dialogue-turn.speaker-customer .speaker-avatar {
  background: #0f766e;
}
.dialogue-turn.speaker-agent .speaker-avatar {
  background: var(--el-color-primary);
}
.dialogue-turn.speaker-ai .speaker-avatar {
  background: #0369a1;
}

.dialogue-main {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
  min-width: 0;
}

.dialogue-meta {
  display: flex;
  align-items: center;
  gap: 6px;
}

.speaker-label {
  color: #909399;
  font-size: 11px;
  font-weight: 600;
}

.dialogue-bubble {
  max-width: 100%;
  padding: 9px 12px;
  border-radius: 12px;
  border: 1px solid #e2e8f0;
  background: #fff;
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
}

.dialogue-turn.speaker-customer .dialogue-bubble {
  border-color: #d1fae5;
  background: #fff;
  border-radius: 4px 12px 12px 12px;
}

.dialogue-turn.speaker-agent .dialogue-bubble,
.dialogue-turn.speaker-ai .dialogue-bubble {
  border-color: #bfdbfe;
  background: #ecf5ff;
  border-radius: 12px 4px 12px 12px;
}

.account-chip {
  display: inline-flex;
  align-items: center;
  margin-top: 2px;
  padding: 3px 10px;
  border: 1px solid #93c5fd;
  border-radius: 999px;
  background: #ecf5ff;
  color: var(--el-color-primary);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}
.account-chip:hover {
  background: #dbeafe;
}
.dialogue-text {
  margin: 0;
  overflow-wrap: anywhere;
  color: #0f172a;
  font-size: 13px;
  line-height: 1.6;
  white-space: pre-wrap;
}

.segment-suggestion {
  width: calc(100% - 36px);
  max-width: calc(100% - 36px);
  box-sizing: border-box;
  margin-left: 36px;
  padding: 10px 12px;
  border: 1px solid #bfdbfe;
  border-radius: 12px;
  background: linear-gradient(180deg, #f5f7fa 0%, #ecf5ff 100%);
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.03);
}

.segment-suggestion.is-open {
  border-color: #93c5fd;
  background: linear-gradient(180deg, #ffffff 0%, #ecf5ff 100%);
}

.suggestion-badge {
  display: inline-flex;
  align-items: center;
  flex: none;
  height: 20px;
  padding: 0 8px;
  border-radius: 999px;
  background: #dbeafe;
  color: var(--el-color-primary);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.02em;
}

.suggestion-heading {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 0;
  border: 0;
  color: #1e3a8a;
  font: inherit;
  font-size: 12px;
  text-align: left;
  background: transparent;
  cursor: pointer;
}

.suggestion-heading-text {
  display: -webkit-box;
  min-width: 0;
  overflow: hidden;
  color: #475569;
  line-height: 1.5;
  overflow-wrap: anywhere;
  text-overflow: ellipsis;
  white-space: normal;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 1;
}

.suggestion-heading-text.is-expanded {
  display: none;
}

.suggestion-heading-meta {
  flex: none;
  color: #909399;
  font-size: 11px;
}

.suggestion-body {
  width: 100%;
  min-width: 0;
  padding-top: 10px;
}

.suggestion-reply {
  margin: 0 0 10px;
  padding: 10px 12px;
  border-radius: 10px;
  background: #fff;
  border: 1px solid #e2e8f0;
  color: #0f172a;
  font-size: 13px;
  line-height: 1.65;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.suggestion-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 2px;
}

.assist-thinking,
.assist-failed {
  display: flex;
  align-items: center;
  gap: 6px;
  min-height: 32px;
  color: #909399;
  font-size: 11px;
}

.assist-thinking i {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #c0c4cc;
  animation: assist-dot 1.1s ease-in-out infinite;

  &:nth-child(2) {
    animation-delay: 0.14s;
  }

  &:nth-child(3) {
    margin-right: 4px;
    animation-delay: 0.28s;
  }
}

@keyframes assist-dot {
  0%,
  100% {
    transform: translateY(1px);
    opacity: 0.45;
  }
  50% {
    transform: translateY(-4px);
    opacity: 1;
  }
}
</style>

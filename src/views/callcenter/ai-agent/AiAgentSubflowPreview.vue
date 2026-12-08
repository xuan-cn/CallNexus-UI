<template>
  <section class="subflow-preview">
    <el-alert type="info" :closable="false" show-icon title="仅运行模拟流程，不影响正式助手，也不会建单或转接。" />
    <div class="preview-mode">
      <el-radio-group v-model="mode" size="small" :disabled="sending || resetting || Boolean(messages.length)">
        <el-radio-button value="saved">已保存能力</el-radio-button>
        <el-radio-button value="draft">临时草稿</el-radio-button>
      </el-radio-group>
      <small v-if="mode === 'saved'">从已启用能力中自动选择，一次只执行一项。</small>
    </div>
    <el-collapse v-if="mode === 'draft'" v-model="openConfig" class="preview-config">
      <el-collapse-item title="联调配置" name="config">
        <el-form label-position="top" :disabled="sending || resetting || Boolean(pending)">
          <el-form-item label="业务子流程">
            <el-select v-model="workflowId" filterable :loading="loading" placeholder="请选择子流程" style="width: 100%">
              <el-option v-for="flow in flows" :key="String(flow.id)" :value="flow.id" :label="flow.workflowName" />
            </el-select>
          </el-form-item>
          <el-form-item label="能力名称">
            <el-input v-model="capabilityName" maxlength="120" placeholder="本次联调使用的名称" />
          </el-form-item>
          <el-form-item label="什么情况下调用">
            <el-input
              v-model="triggerGuidance"
              type="textarea"
              :rows="3"
              maxlength="2000"
              show-word-limit
              placeholder="描述适用诉求和不应调用的情况，可填写业务示例"
            />
          </el-form-item>
        </el-form>
      </el-collapse-item>
    </el-collapse>
    <div ref="messageList" class="preview-messages" role="log" aria-label="联调对话记录" tabindex="0">
      <p v-if="!messages.length" class="preview-empty">发送消息后，用户输入和助手回复会显示在这里。</p>
      <div v-for="(message, index) in messages" :key="index" class="preview-turn">
        <p><strong>用户：</strong>{{ message.input }}</p>
        <p><strong>助手：</strong>{{ message.reply }}</p>
        <p v-if="message.passedFields" class="preview-fields">
          <strong>本轮传入子流程：</strong>{{ formatFields(message.passedFields) }}
        </p>
        <el-tag size="small" effect="plain">{{ actionLabels[message.action] || message.action }}</el-tag>
        <el-tag v-if="message.capabilityName" class="reply-source" size="small" effect="plain">{{ message.capabilityName }}</el-tag>
        <el-tag v-if="message.replySource && message.replySource !== 'SUBFLOW'" class="reply-source" size="small"
          :type="message.replySource === 'UNAVAILABLE' ? 'warning' : 'info'" effect="plain">
          {{ replySourceLabel(message.replySource) }}
        </el-tag>
      </div>
    </div>
    <el-collapse v-if="execution" class="preview-trace">
      <el-collapse-item :title="`子流程执行轨迹 · v${execution.workflowVersionNo}`" name="trace">
        <el-timeline>
          <el-timeline-item v-for="(trace, index) in execution.traces" :key="index">
            第 {{ trace.turnNo }} 轮 · {{ trace.nodeName || trace.nodeType }}
            <small v-if="trace.branchValue"> / {{ trace.branchValue }}</small>
          </el-timeline-item>
        </el-timeline>
        <el-alert v-if="execution.failureMessage" type="error" :title="execution.failureMessage" :closable="false" />
      </el-collapse-item>
    </el-collapse>
    <div class="preview-composer">
      <el-input v-model="input" type="textarea" :rows="2" maxlength="1000" show-word-limit :disabled="sending || resetting"
        :placeholder="pending ? '模拟用户回答，或改口取消当前事项' : '输入一句用户的话，验证是否调用该能力'"
        @keydown.ctrl.enter.prevent="send" />
      <div class="preview-actions">
        <el-button :disabled="sending || !messages.length" :loading="resetting" @click="reset">重开联调</el-button>
        <el-button type="primary" :loading="sending" :disabled="!canSend" @click="send">发送</el-button>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { listAiWorkflows, previewAiAgentSubflow, previewBoundAiAgentSubflow, terminateAiWorkflowTest } from '@/api/callcenter/ai-workflow';
import type { AiWorkflowTestExecutionVO, AiWorkflowVO, Id } from '@/api/callcenter/ai-workflow/types';

const props = defineProps<{ agentId: Id }>();
const mode = ref<'saved' | 'draft'>('saved');
const flows = ref<AiWorkflowVO[]>([]);
const workflowId = ref<Id>();
const capabilityName = ref('');
const triggerGuidance = ref('');
const loading = ref(false);
const sending = ref(false);
const resetting = ref(false);
const input = ref('');
const openConfig = ref(['config']);
const messageList = ref<HTMLElement>();
const messages = ref<Array<{
  input: string;
  reply: string;
  action: string;
  replySource?: string;
  capabilityName?: string;
  passedFields?: Record<string, string> | null;
}>>([]);
const execution = ref<AiWorkflowTestExecutionVO>();
const pending = computed(() => execution.value && ['WAITING_SUBFLOW_INPUT', 'WAITING_SPOKEN_DIGITS'].includes(execution.value.status)
  ? execution.value : undefined);
const canSend = computed(() => !sending.value && !resetting.value && Boolean(
  input.value.trim() && (mode.value === 'saved' || workflowId.value && capabilityName.value.trim() && triggerGuidance.value.trim())
));
const actionLabels: Record<string, string> = {
  WAITING_SPOKEN_DIGITS: '等待口述数字或确认',
  CHOOSE_CAPABILITY: '待选择办理事项',
  NEEDS_INPUT: '等待补参', SUCCESS: '模拟成功', NOT_FOUND: '未匹配结果', TEMP_FAILURE: '模拟失败',
  HANDOFF_REQUIRED: '需要人工', RETURN_TO_DIALOGUE: '返回主对话', NO_MATCH: '未调用子流程', FAILED: '执行失败',
  MISSING_WITHOUT_RESUME: '缺参但未配置续跑'
};
const replySourceLabel = (source: string) => {
  if (source === 'UNAVAILABLE') return '主助手暂不可用';
  if (source === 'STRICT') return '无可用知识';
  if (source.startsWith('FAQ') || source.startsWith('DOCUMENT')) return '主助手 · 知识库';
  return '主助手 · 模型';
};
const formatFields = (fields: Record<string, string>) =>
  Object.entries(fields).map(([name, value]) => `${name}：${value}`).join('；') || '未提取到可用参数';

watch(mode, async (value) => {
  if (value !== 'draft' || flows.value.length) return;
  loading.value = true;
  try {
    flows.value = ((await listAiWorkflows()).data || []).filter((flow) => flow.sceneType === 'BUSINESS_SUBFLOW' && flow.draftVersionId);
  } finally {
    loading.value = false;
  }
});

async function send() {
  if (!canSend.value) return;
  sending.value = true;
  const text = input.value.trim();
  try {
    const inputData = {
      message: text,
      inputId: globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`,
      executionId: pending.value?.executionId,
      waitingToken: pending.value?.waitingToken,
      history: messages.value.slice(-8).map(({ input, reply }) => ({ input, reply: reply.slice(0, 2000) }))
    };
    const { data } = mode.value === 'saved' ? await previewBoundAiAgentSubflow(props.agentId, inputData)
      : await previewAiAgentSubflow(props.agentId, {
        ...inputData,
        workflowId: workflowId.value!,
        capabilityName: capabilityName.value.trim(),
        triggerGuidance: triggerGuidance.value.trim()
      });
    if (!messages.value.length) openConfig.value = [];
    messages.value.push({
      input: text, reply: data.reply, action: data.action, replySource: data.replySource, passedFields: data.passedFields,
      capabilityName: data.capabilityName
    });
    execution.value = data.execution;
    input.value = '';
    await nextTick();
    if (messageList.value) messageList.value.scrollTop = messageList.value.scrollHeight;
  } finally {
    sending.value = false;
  }
}

async function reset() {
  resetting.value = true;
  try {
    if (pending.value) await terminateAiWorkflowTest(pending.value.executionId);
    execution.value = undefined;
    messages.value = [];
    input.value = '';
  } finally {
    resetting.value = false;
  }
}
</script>

<style scoped>
.subflow-preview {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
  gap: 10px;
  overflow: auto;
  padding: 12px 4px 0;
}
.subflow-preview > :not(.preview-messages) { flex-shrink: 0; }
.preview-mode { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; }
.preview-mode small { color: var(--el-text-color-secondary); }
.preview-config :deep(.el-collapse-item__content) { padding-bottom: 0; }
.preview-trace :deep(.el-collapse-item__content) {
  max-height: min(160px, 24vh);
  overflow: auto;
}
.preview-messages {
  display: grid;
  flex: 1 1 auto;
  align-content: start;
  min-height: clamp(224px, 36vh, 400px);
  gap: 8px;
  overflow: auto;
  padding: 10px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
}
.preview-empty { margin: 8px 0; color: var(--el-text-color-secondary); }
.preview-composer {
  position: sticky;
  bottom: 0;
  z-index: 1;
  display: grid;
  gap: 8px;
  padding: 4px 0 2px;
  background: var(--el-bg-color);
}
.preview-turn { padding: 10px 12px; background: var(--el-fill-color-light); border-radius: 6px; overflow-wrap: anywhere; }
.preview-turn p { margin: 0 0 6px; white-space: pre-wrap; }
.reply-source { margin-inline-start: 6px; }
.preview-fields { color: var(--el-text-color-secondary); font-size: 12px; }
.preview-actions { display: flex; justify-content: flex-end; }
</style>

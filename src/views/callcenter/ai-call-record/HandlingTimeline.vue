<template>
  <section class="trace-list" v-loading="loading">
    <el-empty v-if="!loading && !turns.length" description="暂无对话轮次，请查看通话原文" :image-size="68" />
    <article v-for="turn in turns" :key="turn.id">
      <header>
        <span>第 {{ turn.sequenceNo }} 轮 · {{ turn.recognizedAt?.slice(-8) }}</span>
        <span>{{ label(turn.turnState) }}</span>
      </header>
      <p v-if="turn.userText"><b>客户</b>{{ turn.userText }}</p>
      <p v-if="turn.assistantText"><b>智能体</b>{{ turn.assistantText }}</p>
      <div v-if="turn.handlingTrace" class="detail">
        <div class="path">
          {{ turn.handlingTrace.businessPath || '未判定业务分类' }}
          <small v-if="turn.handlingTrace.categorySource">
            {{ turn.handlingTrace.categorySource === 'CONFIG' ? '能力配置' : '模型分类' }}
          </small>
        </div>
        <div>
          处理方式：{{ [turn.handlingTrace.route, turn.handlingTrace.action, turn.answerSource].filter(Boolean).map(label).join(' · ') || '未记录' }}
        </div>
        <div v-if="turn.handlingTrace.capabilityName || turn.handlingTrace.result">
          {{ turn.handlingTrace.executionId ? '执行能力' : '候选能力' }}：{{ turn.handlingTrace.capabilityName || '未记录名称' }}
          <span v-if="turn.handlingTrace.result"> · {{ label(turn.handlingTrace.result) }}</span>
        </div>
        <div v-else-if="turn.handlingTrace.route === 'LIVE_QUERY'">本轮未启动查询子流程</div>
        <ol v-if="turn.handlingTrace.nodes?.length">
          <li v-for="(node, i) in turn.handlingTrace.nodes" :key="i">
            {{ node.name }} · {{ label(node.status) }}<span v-if="node.branch && node.branch !== node.status"> · {{ label(node.branch) }}</span>
            <small v-if="node.durationMs != null">{{ node.durationMs }} ms</small>
          </li>
        </ol>
        <div v-if="turn.handlingTrace.handoffReason" class="handoff">转人工原因：{{ label(turn.handlingTrace.handoffReason) }}</div>
      </div>
      <small v-else>{{ label(turn.answerSource) || '本轮' }} · 未记录详细轨迹</small>
    </article>
  </section>
</template>

<script setup lang="ts">
import type { AiCallTurnVO } from '@/api/callcenter/ai-speech/types';

defineProps<{ turns: AiCallTurnVO[]; loading: boolean }>();
const labels: Record<string, string> = {
  THINKING: '处理中',
  SPEAKING: '播报中',
  COMPLETED: '完成',
  CANCELLED: '已取消',
  INTERRUPTED: '已打断',
  FAILED: '失败',
  GUIDED: '对话办事',
  BUSINESS_SUBFLOW: '业务子流程',
  GUIDED_HANDOFF: '转人工',
  GUIDED_HANDOFF_FAILED: '转接失败',
  DIRECT_CAPABILITY: '整句直接触发',
  LIVE_QUERY: '实时查询意图',
  KNOWLEDGE_RETRIEVAL: '知识检索',
  MODEL_NO_KNOWLEDGE: '直接决策',
  PROCEDURE: '办理咨询',
  FAQ_DIRECT: '常见问题命中',
  START_CAPABILITY: '申请启动能力',
  ASK_CAPABILITY_CONFIRMATION: '询问办理意向',
  ACCEPT_CAPABILITY: '确认办理',
  REJECT_CAPABILITY: '拒绝办理',
  REASK_CAPABILITY: '澄清意向',
  CONTINUE_SUBFLOW: '继续子流程',
  CONFIRM_CAPABILITY: '确认能力',
  CHAT: '普通答复',
  TRANSFER: '请求转人工',
  COLLECT: '工单采集',
  CONFIRM_FIELDS: '核对工单信息',
  ACCEPT_CONFIRMATION: '确认登记',
  CHECK_MORE: '询问其他需求',
  END_CALL: '结束对话',
  CANCEL: '取消登记',
  RULE_END: '结束规则命中',
  SILENCE: '静默处理',
  LANDMARK: '记录地标',
  CALLBACK: '回拨号码处理',
  CONFIRMATION: '确认登记',
  FIELD_REPROMPT: '补问字段',
  SUCCESS: '成功',
  NO_MATCH: '未命中',
  TEMP_FAILURE: '暂时失败',
  NEEDS_INPUT: '等待补参',
  HANDOFF_REQUIRED: '需要人工',
  NOT_STARTED: '未启动',
  NO_CONTINUATION: '无法继续',
  WAITING_SPOKEN_DIGITS: '等待语音报号',
  WAITING_DIGITS: '等待按键',
  TRUE: '条件成立',
  FALSE: '条件不成立',
  WAITING: '等待中',
  CONTINUE: '继续',
  AI_ERROR: '办事执行异常',
  AI_TIMEOUT: '决策超时',
  AI_SUBFLOW_ERROR: '子流程异常',
  BUSINESS_SUBFLOW_HANDOFF: '子流程要求转接',
  ASR_ERROR: '识别异常',
  TTS_ERROR: '合成异常',
  TTS_TIMEOUT: '合成超时',
  DIRECT_HANDOFF: '转接规则命中',
  GUIDED_DIRECT_HANDOFF: '明确要求人工',
  GUIDED_SEMANTIC_HANDOFF: '模型决定转接',
  GUIDED_QUESTION_LIMIT: '达到追问上限'
};
const label = (code?: string) => (code ? labels[code] || code : '');
</script>

<style scoped>
.trace-list {
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding-right: 6px;
}
article {
  padding: 14px 4px;
  border-bottom: 1px solid var(--el-border-color-lighter);
  line-height: 1.65;
  overflow-wrap: anywhere;
}
header {
  display: flex;
  justify-content: space-between;
}
header,
small {
  color: var(--el-text-color-secondary);
  font-size: 12px;
}
p {
  display: grid;
  grid-template-columns: 58px 1fr;
  margin: 6px 0;
}
b {
  font-weight: 500;
  color: var(--el-text-color-secondary);
}
.detail {
  padding: 10px 14px;
  border-radius: 8px;
  background: var(--el-fill-color-light);
  color: var(--el-text-color-regular);
  font-size: 13px;
}
.path {
  font-size: 14px;
  font-weight: 500;
  color: var(--el-text-color-primary);
}
.detail small {
  margin-left: 8px;
}
ol {
  margin: 6px 0 0;
  padding-left: 20px;
}
.handoff {
  color: var(--el-color-warning-dark-2);
}
</style>

<template>
  <div>
    <el-card class="mb-2" shadow="never">
      <el-form :model="query" inline class="draft-query">
        <el-form-item label="审核状态">
          <el-select v-model="query.status" clearable style="width: 160px">
            <el-option label="待审核" value="PENDING_REVIEW" /><el-option label="低置信度" value="LOW_CONFIDENCE" />
            <el-option label="已建单" value="CREATED" /><el-option label="已驳回" value="REJECTED" />
            <el-option label="生成中" value="GENERATING" /><el-option label="失败" value="FAILED" />
          </el-select>
        </el-form-item>
        <el-form-item label="客户号码"><el-input v-model="query.callerNumber" clearable @keyup.enter="load" /></el-form-item>
        <el-form-item><el-button type="primary" @click="load">查询</el-button><el-button @click="reset">重置</el-button></el-form-item>
      </el-form>
    </el-card>
    <el-card shadow="never">
      <div class="batch-toolbar">
        <div class="batch-selection">已选择 <strong>{{ selectedRows.length }}</strong> 条待审核草稿</div>
        <div>
          <el-button v-hasPermi="['callcenter:ai-ticket-draft:review']" type="primary" plain :disabled="!selectedRows.length" :loading="batchLoading" @click="batchApprove">批量通过</el-button>
          <el-button v-hasPermi="['callcenter:ai-ticket-draft:review']" type="danger" plain :disabled="!selectedRows.length" :loading="batchLoading" @click="batchReject">批量驳回</el-button>
        </div>
      </div>
      <el-table v-loading="loading || batchLoading" :data="rows" @selection-change="handleSelectionChange">
        <el-table-column type="selection" width="48" :selectable="isRowReviewable" />
        <el-table-column label="草稿标题" min-width="220"><template #default="{ row }"><el-button link type="primary" @click="open(row)">{{ row.title || '未命名草稿' }}</el-button></template></el-table-column>
        <el-table-column label="客户号码" prop="callerNumber" width="145" />
        <el-table-column label="置信度" width="100"><template #default="{ row }">{{ confidence(row.confidence) }}</template></el-table-column>
        <el-table-column label="状态" width="115"><template #default="{ row }"><el-tag :type="statusType(row.status)">{{ statusText(row.status) }}</el-tag></template></el-table-column>
        <el-table-column label="来源通话" min-width="110" align="center">
          <template #default="{ row }">{{ row.sourceCallId ? '已关联' : '-' }}</template>
        </el-table-column>
        <el-table-column label="生成时间" prop="createTime" width="170" />
        <el-table-column label="操作" fixed="right" width="100"><template #default="{ row }"><el-button link type="primary" @click="open(row)">审核</el-button></template></el-table-column>
      </el-table>
      <pagination v-show="total > 0" v-model:page="query.pageNum" v-model:limit="query.pageSize" :total="total" @pagination="load" />
    </el-card>

    <el-drawer v-model="visible" title="智能体工单草稿审核" size="92%" destroy-on-close @closed="releaseRecordingUrl">
      <div v-if="current" v-loading="detailLoading" class="draft-detail">
        <el-alert v-if="missingFieldLabels.length" type="warning" :closable="false" :title="`缺少必填字段：${missingFieldLabels.join('、')}`" />
        <div class="review-layout">
          <div class="review-left">
            <section class="review-panel recording-section">
              <div class="section-title"><h4>通话录音</h4><span>{{ current.recordingFileName }}</span></div>
              <div v-if="current.recordingOssId" v-loading="recordingLoading" class="native-player">
                <audio v-if="recordingUrl" ref="audioRef" :src="recordingUrl" controls preload="metadata" />
                <el-empty v-else-if="!recordingLoading" description="录音加载失败" :image-size="54" />
                <div v-if="recordingUrl" class="playback-rate">
                  <span>播放速度</span>
                  <el-segmented v-model="playbackRate" :options="playbackRateOptions" size="small" @change="changePlaybackRate" />
                </div>
              </div>
              <el-empty v-else description="暂无通话录音" :image-size="54" />
            </section>
            <section class="review-panel conversation-section">
              <h4>通话对话</h4>
              <ol v-if="conversationTurns.length" class="conversation" aria-label="通话转写">
                <li
                  v-for="(turn, index) in conversationTurns"
                  :key="index"
                  class="conversation-turn"
                  :class="'is-' + turn.speaker"
                >
                  <span class="conversation-speaker">{{ conversationSpeakerLabels[turn.speaker] }}</span>
                  <p class="conversation-bubble">{{ turn.text }}</p>
                </li>
              </ol>
              <el-empty v-else description="暂无可用转写" :image-size="54" />
            </section>
          </div>
          <div class="review-right">
            <section class="review-panel"><h4>{{ current.guidedDraft ? '对话办事留存' : current.workflowDraft ? '流程留存' : '模型提取' }}</h4><el-form label-position="top">
              <el-form-item label="草稿标题"><el-input v-model="current.title" maxlength="256" /></el-form-item>
              <el-form-item label="办单类型" :required="current.guidedDraft">
                <el-select v-model="current.ticketKind" placeholder="待确认" :disabled="!reviewable" style="width: 100%">
                  <el-option label="正式工单" value="formal" />
                  <el-option label="简易工单" value="simple" />
                  <el-option label="反馈工单" value="feedback" />
                </el-select>
              </el-form-item>
              <el-form-item label="问题摘要"><el-input v-model="current.summary" type="textarea" :rows="4" maxlength="4000" show-word-limit /></el-form-item>
            </el-form></section>
            <section v-if="sampleClassification" class="review-panel sample-evidence" aria-label="样本分类依据">
              <header class="sample-evidence__header">
                <h4>样本分类依据</h4>
                <span v-if="sampleClassification.status === 'SUGGESTED'" class="sample-evidence__hint">可在下方工单信息中更正</span>
              </header>
              <template v-if="sampleClassification.status === 'SUGGESTED'">
                <div class="sample-evidence__classification">
                  <div class="sample-evidence__choice">
                    <span class="sample-evidence__label">初始建议</span>
                    <div class="sample-evidence__route">
                      <span>{{ sampleClassification.category || '类别待核验' }}</span>
                      <span class="sample-evidence__separator">/</span>
                      <strong>{{ sampleClassification.topic || '子主题待核验' }}</strong>
                    </div>
                    <small v-if="sampleClassification.sampleSource" class="sample-evidence__source">参考样本 {{ sampleClassification.sampleSource }}</small>
                  </div>
                  <div v-if="sampleClassification.similarity != null" class="sample-evidence__score">
                    <strong>{{ sampleClassification.similarity }}%</strong>
                    <span>{{ sampleClassification.lowSimilarity ? '低相似度 · 待核验' : '样本相似度' }}</span>
                  </div>
                </div>
                <div v-if="sampleClassification.quote" class="sample-evidence__quote">
                  <span class="sample-evidence__label">本单摘要依据</span>
                  <p>{{ sampleClassification.quote }}</p>
                </div>
                <div v-if="sampleClassification.candidates?.length > 1" class="sample-evidence__candidates">
                  <div class="sample-evidence__ranking-heading">
                    <span>其他候选</span>
                    <span class="sample-evidence__label">按样本相似度排序</span>
                  </div>
                  <ol start="2" role="list">
                    <li v-for="(candidate, index) in sampleClassification.candidates.slice(1)" :key="candidate.sampleId">
                      <span class="sample-evidence__rank">{{ index + 2 }}</span>
                      <div class="sample-evidence__choice">
                        <div class="sample-evidence__route">
                          <span>{{ candidate.category }}</span>
                          <span class="sample-evidence__separator">/</span>
                          <strong>{{ candidate.topic }}</strong>
                        </div>
                        <small class="sample-evidence__source">{{ candidate.sampleSource }}</small>
                      </div>
                      <div class="sample-evidence__score">
                        <strong>{{ candidate.similarity }}%</strong>
                        <span v-if="candidate.lowSimilarity">低相似度</span>
                      </div>
                    </li>
                  </ol>
                </div>
              </template>
              <el-alert v-else type="warning" :closable="false" :title="sampleClassification.message || '请人工核验类别和子主题'" />
            </section>
            <section class="review-panel"><div class="section-title"><h4>工单信息</h4><span>{{ template?.templateName }}</span></div>
              <el-table v-if="fieldChanges.length" :data="fieldChanges" size="small" class="mb-3" max-height="190">
                <el-table-column label="字段" prop="name" min-width="90" />
                <el-table-column label="初始值" prop="before" min-width="110" show-overflow-tooltip />
                <el-table-column label="当前值" prop="after" min-width="110" show-overflow-tooltip />
              </el-table>
              <el-form label-position="top"><el-row :gutter="16"><el-col v-for="field in template?.fields || []" :key="field.fieldCode" :span="field.layoutSpan || 12">
                <el-form-item :label="field.fieldName" :required="field.required">
                   <el-input v-if="field.fieldType === 'INPUT'" v-model="current.formData[field.fieldCode]" />
                   <el-input v-else-if="field.fieldType === 'TEXTAREA'" v-model="current.formData[field.fieldCode]" type="textarea" :rows="3" />
                   <el-input-number v-else-if="field.fieldType === 'NUMBER'" v-model="current.formData[field.fieldCode]" style="width:100%" />
                   <file-upload v-else-if="field.fieldType === 'FILE'" v-model="current.formData[field.fieldCode]" :limit="5" :file-size="20" />
                   <el-date-picker v-else-if="field.fieldType === 'DATE' || field.fieldType === 'DATETIME'" v-model="current.formData[field.fieldCode]" :type="field.fieldType === 'DATE' ? 'date' : 'datetime'" value-format="YYYY-MM-DD HH:mm:ss" style="width:100%" />
                  <el-radio-group v-else-if="field.fieldType === 'RADIO'" v-model="current.formData[field.fieldCode]"><el-radio v-for="option in field.options" :key="option.value" :value="option.value">{{ option.label }}</el-radio></el-radio-group>
                  <el-checkbox-group v-else-if="field.fieldType === 'CHECKBOX'" v-model="current.formData[field.fieldCode]"><el-checkbox v-for="option in field.options" :key="option.value" :value="option.value">{{ option.label }}</el-checkbox></el-checkbox-group>
                  <DynamicFormSelect v-else :field="field" :fields="template?.fields || []" :values="current.formData" />
                </el-form-item></el-col></el-row></el-form>
            </section>
          </div>
        </div>
      </div>
      <template #footer><div class="drawer-actions">
        <el-button @click="visible=false">关闭</el-button>
        <el-button v-if="canRegenerate" v-hasPermi="['callcenter:ai-ticket-draft:regenerate']" @click="regenerate">重新生成</el-button>
        <el-button v-if="reviewable" v-hasPermi="['callcenter:ai-ticket-draft:review']" type="danger" plain @click="reject">驳回</el-button>
        <el-button v-if="reviewable" v-hasPermi="['callcenter:ai-ticket-draft:edit']" @click="save">保存修改</el-button>
        <el-button v-if="reviewable" v-hasPermi="['callcenter:ai-ticket-draft:review']" type="primary" @click="approve">确认并创建工单</el-button>
      </div></template>
    </el-drawer>

    <el-dialog v-model="batchResultVisible" title="批量审核结果" width="760px" append-to-body>
      <el-alert
        :title="`共处理 ${batchResult?.total || 0} 条，成功 ${batchResult?.success || 0} 条，失败 ${batchResult?.failed || 0} 条`"
        :type="batchResult?.failed ? 'warning' : 'success'"
        :closable="false"
        show-icon
      />
      <el-table :data="batchResult?.items || []" class="batch-result-table" max-height="420">
        <el-table-column label="草稿ID" prop="draftId" min-width="165" show-overflow-tooltip />
        <el-table-column label="结果" width="90"><template #default="{ row }"><el-tag :type="row.success ? 'success' : 'danger'">{{ row.success ? '成功' : '失败' }}</el-tag></template></el-table-column>
        <el-table-column label="工单ID" prop="ticketId" min-width="165"><template #default="{ row }">{{ row.ticketId || '-' }}</template></el-table-column>
        <el-table-column label="处理说明" prop="message" min-width="220" show-overflow-tooltip />
      </el-table>
      <template #footer>
        <el-button @click="exportBatchResult">导出结果</el-button>
        <el-button v-if="batchResult?.failed" type="warning" :loading="batchLoading" @click="retryFailed">重试失败项</el-button>
        <el-button type="primary" @click="batchResultVisible = false">关闭</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { getFormTemplate } from '@/api/callcenter/form-template';
import type { FormTemplate } from '@/api/callcenter/form-template/types';
import DynamicFormSelect from '@/components/callcenter/DynamicFormSelect.vue';
import { approveAiTicketDraft, batchApproveAiTicketDrafts, batchRejectAiTicketDrafts, getAiTicketDraft, listAiTicketDrafts, regenerateAiTicketDraft, rejectAiTicketDraft, updateAiTicketDraft, type AiTicketDraftBatchItem, type AiTicketDraftBatchResult, type AiTicketDraftQuery, type AiTicketDraftVO } from '@/api/callcenter/ai-ticket-draft';
import { armSimpleTicketCallback, armTicketAiCallback, getTicket } from '@/api/callcenter/ticket';
import { globalHeaders } from '@/utils/request';
import axios from 'axios';
import { ElMessage, ElMessageBox } from 'element-plus';
import { conversationSpeakerLabels, parseDraftConversation } from './draftConversation';
const emit = defineEmits<{ openTicket: [id: string | number] }>();
const query = reactive<AiTicketDraftQuery>({ pageNum: 1, pageSize: 10, status: 'PENDING_REVIEW' });
const rows = ref<AiTicketDraftVO[]>([]); const total = ref(0); const loading = ref(false); const visible = ref(false); const detailLoading = ref(false);
const current = ref<AiTicketDraftVO>(); const template = ref<FormTemplate>();
const conversationTurns = computed(() => parseDraftConversation(current.value?.conversation));
const sampleClassification = computed(() => current.value?.evidence?.find((item) => item?.type === 'SAMPLE_CLASSIFICATION'));
const fieldChanges = computed(() => {
  const draft = current.value;
  const initial = draft?.initialFormData;
  if (!draft || !initial) return [];
  return (template.value?.fields || []).flatMap((field) => {
    const display = (value: unknown) => {
      if (value == null || value === '' || (Array.isArray(value) && !value.length)) return '未填写';
      const label = (item: unknown) => field.options?.find((option) => option.value === String(item))?.label ?? String(item);
      return Array.isArray(value) ? value.map(label).join('、') : label(value);
    };
    const before = display(initial[field.fieldCode]);
    const after = display(draft.formData[field.fieldCode]);
    return before === after ? [] : [{ name: field.fieldName, before, after }];
  });
});
const selectedRows = ref<AiTicketDraftVO[]>([]);
const batchLoading = ref(false);
const batchResultVisible = ref(false);
const batchResult = ref<AiTicketDraftBatchResult>();
const lastBatchAction = ref<'approve' | 'reject'>('approve');
const lastBatchReason = ref('');
const lastBatchItems = ref<AiTicketDraftBatchItem[]>([]);
const audioRef = ref<HTMLAudioElement>();
const recordingUrl = ref('');
const recordingLoading = ref(false);
const playbackRate = ref(1);
const playbackRateOptions = [
  { label: '0.75x', value: 0.75 },
  { label: '1.0x', value: 1 },
  { label: '1.25x', value: 1.25 },
  { label: '1.5x', value: 1.5 },
  { label: '2.0x', value: 2 }
];
const reviewable = computed(() => ['PENDING_REVIEW','LOW_CONFIDENCE'].includes(current.value?.status || ''));
const canRegenerate = computed(() => !current.value?.guidedDraft && !current.value?.workflowDraft
  && ['PENDING_REVIEW', 'LOW_CONFIDENCE', 'FAILED'].includes(current.value?.status || ''));
const missingFieldLabels = computed(() => {
  if (current.value?.workflowDraft && template.value) {
    return template.value.fields.filter((field) => {
      const value = current.value?.formData[field.fieldCode];
      return field.enabled !== false && field.required
        && (value == null || (typeof value === 'string' && !value.trim()) || (Array.isArray(value) && !value.length));
    }).map((field) => field.fieldName);
  }
  return (current.value?.missingFields || []).map((code) => template.value?.fields.find((field) => field.fieldCode === code)?.fieldName || code);
});
const isRowReviewable = (row: AiTicketDraftVO) => ['PENDING_REVIEW', 'LOW_CONFIDENCE'].includes(row.status);
const handleSelectionChange = (selection: AiTicketDraftVO[]) => { selectedRows.value = selection; };
const selectedBatchItems = () => selectedRows.value.map(({ id, version }) => ({ id, version }));
const load = async () => { loading.value=true; try { const r=await listAiTicketDrafts(query); rows.value=r.rows || []; total.value=r.total || 0; } finally { loading.value=false; } };
const reset = () => { Object.assign(query,{pageNum:1,pageSize:10,status:'PENDING_REVIEW',callerNumber:undefined}); load(); };
const releaseRecordingUrl = () => {
  if (recordingUrl.value) URL.revokeObjectURL(recordingUrl.value);
  recordingUrl.value = '';
  playbackRate.value = 1;
};
const loadRecording = async (ossId?: string | number) => {
  releaseRecordingUrl();
  if (ossId == null) return;
  recordingLoading.value = true;
  try {
    const response = await axios.get(`${import.meta.env.VITE_APP_BASE_API}/resource/oss/download/${ossId}`, {
      headers: globalHeaders(),
      responseType: 'blob'
    });
    recordingUrl.value = URL.createObjectURL(response.data);
  } catch (error) {
    console.error('加载工单草稿录音失败', error);
    ElMessage.warning('通话录音加载失败');
  } finally {
    recordingLoading.value = false;
  }
};
const changePlaybackRate = (rate: string | number | boolean) => {
  if (audioRef.value) audioRef.value.playbackRate = Number(rate);
};

/** 建单后对已具备智能体回访条件的工单自动入队；失败不阻断建单 */
const armVisitIfEligible = async (ticketId?: string | number | null, notify = true) => {
  if (ticketId == null || ticketId === '') return false;
  try {
    const { data: ticket } = await getTicket(ticketId);
    if (!ticket) return false;
    const kind = String(ticket.ticketKind || '').toLowerCase();
    const mode = String(ticket.visitMode || '').toUpperCase();
    const ticketStatus = String(ticket.ticketStatus || '').toUpperCase();
    const visitStatus = String(ticket.visitStatus || '').toUpperCase();
    const dispatch = String(ticket.dispatchStatus || '');
    if (visitStatus === 'DONE' || mode === 'MANUAL') return false;

    const isSimple = kind === 'simple' || kind === 'feedback';
    const canVisitFormal =
      dispatch.includes('上报') || dispatch === '办结' || dispatch === '已办结' || ticketStatus === 'RESOLVED' || ticketStatus === 'CLOSED';
    // 简易单可直接登记/入队；正式单仅在已是 AI 且到达可回访节点时补入队
    if (!isSimple && !(mode === 'AI' && canVisitFormal)) return false;

    if (mode === 'AI') {
      await armTicketAiCallback(ticketId);
      if (notify) ElMessage.success('已自动取号并加入外呼队列');
    } else {
      await armSimpleTicketCallback(ticketId);
      if (notify) ElMessage.success('已登记自动回访，将按等待/有效期入队');
    }
    return true;
  } catch (error: any) {
    const msg = String(error?.message || '');
    if (!notify) return false;
    if (msg.includes('已存在')) ElMessage.warning(msg);
    else ElMessage.warning(msg || '自动入队失败，请确认工单有有效联系电话');
    return false;
  }
};

const executeBatch = async (action: 'approve' | 'reject', items: AiTicketDraftBatchItem[], reason: string) => {
  if (!items.length) return;
  batchLoading.value = true;
  try {
    const response = action === 'approve'
      ? await batchApproveAiTicketDrafts(items, reason)
      : await batchRejectAiTicketDrafts(items, reason);
    batchResult.value = response.data;
    lastBatchAction.value = action;
    lastBatchReason.value = reason;
    lastBatchItems.value = items;
    if (action === 'approve') {
      const ticketIds = (response.data?.items || [])
        .filter((item) => item.success && item.ticketId != null)
        .map((item) => item.ticketId as string | number);
      let armed = 0;
      for (const id of ticketIds) {
        if (await armVisitIfEligible(id, false)) armed += 1;
      }
      if (armed > 0) ElMessage.success(`已为 ${armed} 张工单登记/加入回访队列`);
    }
    batchResultVisible.value = true;
    await load();
  } finally {
    batchLoading.value = false;
  }
};
const batchApprove = async () => {
  const items = selectedBatchItems();
  await ElMessageBox.confirm(`确认按各自办单类型通过选中的 ${items.length} 条草稿吗？`, '批量通过', { type: 'warning' });
  await executeBatch('approve', items, '批量审核通过');
};
const batchReject = async () => {
  const items = selectedBatchItems();
  const { value } = await ElMessageBox.prompt(`将驳回选中的 ${items.length} 条草稿，请填写统一原因`, '批量驳回', {
    inputType: 'textarea',
    inputValidator: value => Boolean(value?.trim()) || '请输入驳回原因'
  });
  await executeBatch('reject', items, value.trim());
};
const retryFailed = async () => {
  if (!batchResult.value) return;
  const failedIds = new Set(batchResult.value.items.filter(item => !item.success).map(item => String(item.draftId)));
  const items = lastBatchItems.value.filter(item => failedIds.has(String(item.id)));
  await executeBatch(lastBatchAction.value, items, lastBatchReason.value);
};
const csvCell = (value: unknown) => `"${String(value ?? '').replaceAll('"', '""')}"`;
const exportBatchResult = () => {
  if (!batchResult.value) return;
  const resultRows = batchResult.value.items.map(item => [item.draftId, item.success ? '成功' : '失败', item.ticketId || '', item.message]);
  const csv = ['草稿ID,处理结果,工单ID,处理说明', ...resultRows.map(row => row.map(csvCell).join(','))].join('\r\n');
  const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `智能体工单批量审核结果_${Date.now()}.csv`;
  link.click();
  URL.revokeObjectURL(url);
};
const open = async (row: AiTicketDraftVO) => {
  if (row?.id == null) {
    ElMessage.error('草稿数据缺少ID，请刷新列表后重试');
    return;
  }
  visible.value = true;
  detailLoading.value = true;
  try {
    const draftResponse = await getAiTicketDraft(row.id);
    current.value = draftResponse.data;
    await loadRecording(current.value?.recordingOssId);
    if (current.value?.ticketTemplateId == null) {
      throw new Error('草稿未关联工单模板');
    }
    const templateResponse = await getFormTemplate(current.value.ticketTemplateId);
    template.value = templateResponse.data;
  } finally {
    detailLoading.value = false;
  }
};
const save = async () => { if(!current.value)return; await updateAiTicketDraft(current.value.id,{version:current.value.version,title:current.value.title,summary:current.value.summary,ticketKind:current.value.ticketKind,formData:current.value.formData}); ElMessage.success('草稿已保存'); await open(current.value); await load(); };
const approve = async () => {
  if (!current.value) return;
  if (current.value.guidedDraft && !current.value.ticketKind) {
    ElMessage.warning('请先确认办单类型');
    return;
  }
  await ElMessageBox.confirm('确认按当前内容和办单类型创建工单吗？', '创建工单', { type: 'warning' });
  await save();
  if (!current.value) return;
  const response = await approveAiTicketDraft(current.value.id, current.value.version);
  ElMessage.success('工单已创建');
  await armVisitIfEligible(response.data, true);
  visible.value = false;
  await load();
  emit('openTicket', response.data);
};
const reject = async () => { if(!current.value)return; const {value}=await ElMessageBox.prompt('请输入驳回原因','驳回草稿',{inputValidator:v=>Boolean(v?.trim())||'请输入驳回原因'}); await rejectAiTicketDraft(current.value.id,current.value.version,value); ElMessage.success('已驳回'); visible.value=false; await load(); };
const regenerate = async () => { if(!current.value)return; await ElMessageBox.confirm('重新生成会覆盖当前草稿内容，是否继续？','重新生成',{type:'warning'}); await regenerateAiTicketDraft(current.value.id,current.value.version); ElMessage.success('已提交重新生成'); visible.value=false; await load(); };
const confidence=(v?:number)=>v==null?'-':`${Math.round(v*100)}%`; const statusText=(s:string)=>({PENDING_REVIEW:'待审核',LOW_CONFIDENCE:'低置信度',CREATED:'已建单',REJECTED:'已驳回',GENERATING:'生成中',FAILED:'失败'} as Record<string,string>)[s]||s;
const statusType=(s:string)=>(s==='CREATED'?'success':s==='REJECTED'||s==='FAILED'?'danger':s==='LOW_CONFIDENCE'?'warning':'primary') as any;
onMounted(load); defineExpose({load});
</script>
<style scoped>
.sample-evidence.review-panel { padding: 14px 16px; }
.sample-evidence__header, .sample-evidence__classification, .sample-evidence__ranking-heading {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
}
.sample-evidence__header { justify-content: space-between; gap: 4px 12px; margin-bottom: 10px; }
.sample-evidence__header h4 { margin: 0; font-size: 14px; font-weight: 600; }
.sample-evidence__hint, .sample-evidence__label, .sample-evidence__source { color: var(--el-text-color-secondary); font-size: 12px; }
.sample-evidence__classification { justify-content: space-between; gap: 8px 16px; padding: 10px 12px; border-radius: 8px; background: var(--el-color-primary-light-9); }
.sample-evidence__choice { min-width: 0; overflow-wrap: anywhere; }
.sample-evidence__route { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 6px; color: var(--el-text-color-regular); font-size: 13px; }
.sample-evidence__route strong { color: var(--el-text-color-primary); font-weight: 600; }
.sample-evidence__separator { color: var(--el-text-color-secondary); }
.sample-evidence__score { display: grid; gap: 2px; justify-items: end; margin-left: auto; white-space: nowrap; }
.sample-evidence__score strong { color: var(--el-text-color-primary); font-size: 13px; font-weight: 600; font-variant-numeric: tabular-nums; }
.sample-evidence__score span { color: var(--el-text-color-secondary); font-size: 11px; }
.sample-evidence__classification .sample-evidence__score strong { color: var(--el-color-primary); font-size: 20px; line-height: 1.15; }
.sample-evidence__quote { margin-top: 8px; padding: 8px 12px; border-radius: 8px; background: var(--el-fill-color-light); }
.sample-evidence__quote p { margin: 2px 0 0; color: var(--el-text-color-regular); font-size: 13px; line-height: 1.55; white-space: pre-wrap; overflow-wrap: anywhere; }
.sample-evidence__candidates { margin-top: 12px; }
.sample-evidence__ranking-heading { justify-content: space-between; gap: 4px 12px; color: var(--el-text-color-primary); font-size: 13px; font-weight: 500; }
.sample-evidence__ranking-heading .sample-evidence__label { font-weight: 400; }
.sample-evidence__candidates ol { margin: 3px 0 0; padding: 0; list-style: none; }
.sample-evidence__candidates li { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: 8px; padding: 5px 4px; }
.sample-evidence__candidates li + li { border-top: 1px solid var(--el-border-color-lighter); }
.sample-evidence__rank { display: grid; place-items: center; width: 20px; height: 20px; border-radius: 50%; background: var(--el-fill-color-light); color: var(--el-text-color-secondary); font-size: 11px; }
.draft-query { margin-bottom: -18px; }
.batch-toolbar { display: flex; align-items: center; justify-content: space-between; gap: 16px; margin-bottom: 12px; }
.batch-selection { color: var(--el-text-color-secondary); font-size: 13px; }
.batch-selection strong { color: var(--el-color-primary); }
.batch-result-table { margin-top: 16px; }
.draft-detail { min-height: calc(100vh - 170px); }
.review-layout { display: grid; grid-template-columns: minmax(360px, 42%) minmax(520px, 58%); gap: 18px; align-items: start; margin-top: 16px; }
.review-left, .review-right { display: flex; min-width: 0; flex-direction: column; gap: 18px; }
.review-panel { padding: 16px; border: 1px solid var(--el-border-color-lighter); border-radius: 10px; background: var(--el-bg-color); }
.draft-detail h4 { margin: 0 0 12px; font-size: 15px; }
.section-title { display: flex; justify-content: space-between; gap: 12px; color: var(--el-text-color-secondary); }
.section-title span { overflow: hidden; font-size: 12px; text-overflow: ellipsis; white-space: nowrap; }
.native-player audio { display: block; width: 100%; height: 40px; }
.playback-rate { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-top: 12px; color: var(--el-text-color-secondary); font-size: 12px; }
.conversation { display: flex; flex-direction: column; gap: 14px; max-height: calc(100vh - 390px); min-height: 300px; overflow: auto; margin: 0; padding: 14px; list-style: none; border-radius: 8px; background: var(--el-fill-color-light); }
.conversation-turn { display: flex; flex-direction: column; align-items: flex-start; align-self: flex-start; max-width: 86%; }
.conversation-turn.is-ai, .conversation-turn.is-agent { align-items: flex-end; align-self: flex-end; }
.conversation-turn.is-system { align-items: center; align-self: center; }
.conversation-turn.is-unknown, .conversation-turn.is-unlabeled { max-width: 100%; }
.conversation-speaker { margin-bottom: 4px; color: var(--el-text-color-secondary); font-size: 12px; }
.conversation-bubble { min-width: 0; max-width: 100%; box-sizing: border-box; margin: 0; padding: 8px 11px; border: 1px solid var(--el-border-color-lighter); border-radius: 3px 10px 10px; background: var(--el-bg-color); color: var(--el-text-color-primary); font-size: 13px; line-height: 1.65; white-space: pre-wrap; overflow-wrap: anywhere; }
.is-ai .conversation-bubble, .is-agent .conversation-bubble { border-color: var(--el-color-primary-light-7); border-radius: 10px 3px 10px 10px; background: var(--el-color-primary-light-9); }
.is-system .conversation-bubble { border-radius: 8px; background: var(--el-fill-color); }
.drawer-actions { display: flex; justify-content: flex-end; }
@media (max-width: 1200px) {
  .review-layout { grid-template-columns: 1fr; }
  .conversation { min-height: 220px; max-height: 360px; }
}
</style>

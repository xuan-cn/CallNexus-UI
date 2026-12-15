<template>
  <div v-loading="pageLoading" class="ticket-process-page">
    <header class="process-banner" :style="bannerAccentStyle">
      <div class="process-banner__main">
        <div class="process-banner__identity">
          <div class="process-banner__nav">
            <el-button class="back-btn" link type="primary" @click="goBack">← {{ backLabel }}</el-button>
            <span class="process-banner__no">{{ ticket?.ticketNo || '加载中…' }}</span>
            <em v-if="isFormal" class="status-pill">{{ dispatchStatus }}</em>
          </div>
          <div class="process-banner__title-row">
            <h1>{{ headTitle }}</h1>
            <div class="process-banner__meta">
              <span class="chip">{{ ticketKindLabel(ticket?.ticketKind) }}</span>
              <span v-if="ticket" class="chip" :data-tone="ticketStatusTone(ticket.ticketStatus)">
                {{ ticketStatusLabel(ticket.ticketStatus) }}
              </span>
              <span
                v-if="ticket?.urgencyName"
                class="chip"
                :style="urgencyChipStyle(ticket)"
              >{{ ticket.urgencyName }}</span>
              <span v-if="ticket?.callSource" class="chip chip--muted">{{ callSourceLabel(ticket.callSource) }}</span>
              <span v-if="ticket?.assignDeptName" class="chip chip--muted">{{ ticket.assignDeptName }}</span>
              <span v-else-if="isFormal && ticket?.suggestedDeptName" class="chip chip--muted">建议部门：{{ ticket.suggestedDeptName }}</span>
              <span v-if="ticket?.callerNumber" class="chip chip--muted">{{ ticket.callerNumber }}</span>
              <span v-if="ticket?.accountNo" class="chip chip--muted">户号 {{ ticket.accountNo }}</span>
            </div>
          </div>
        </div>
        <div class="process-banner__actions">
          <el-button
            v-if="isFormal && ticket?.ticketStatus === 'OPEN' && dispatchStatus === '未推送'"
            v-hasPermi="['callcenter:ticket:create']"
            size="small"
            type="primary"
            :loading="dispatchSubmitting"
            @click="submitDispatch"
          >推送第三方</el-button>
          <el-tooltip
            :disabled="canResolve || !isTicketActive"
            content="二级报到「上报」后方可办结"
            placement="bottom"
          >
            <span>
              <el-button
                v-if="isTicketActive"
                v-hasPermi="['callcenter:ticket:create']"
                size="small"
                type="warning"
                :disabled="!canResolve"
                @click="resolveDirectly"
              >办结</el-button>
            </span>
          </el-tooltip>
          <el-button v-if="ticket?.ticketStatus === 'RESOLVED'" size="small" type="success" @click="closeTicketAction">确认关闭</el-button>
          <el-button size="small" type="primary" plain @click="reload">刷新</el-button>
        </div>
      </div>

      <div class="process-banner__footer">
        <div class="process-banner__flow">
          <span class="flow-label">环节</span>
          <template v-if="isFormal">
            <span v-if="dispatchStatus === '终止'" class="flow-note flow-note--warn">已终止</span>
            <span v-else-if="dispatchStatus === '未推送'" class="flow-note">
              未推送 · 先点右上角「推送第三方」
            </span>
            <ol v-else class="flow-strip" aria-label="办理环节">
              <li
                v-for="(item, index) in WATER_DISPATCH_STEPS"
                :key="item"
                class="flow-strip__item"
                :class="{
                  'is-done': index < dispatchStepActive,
                  'is-current': index === dispatchStepActive && dispatchStatus !== '办结',
                  'is-finished': dispatchStatus === '办结' && index === WATER_DISPATCH_STEPS.length - 1
                }"
              >
                <span class="flow-strip__dot" />
                <span class="flow-strip__label">{{ item }}</span>
              </li>
            </ol>
          </template>
          <span v-else class="flow-note">不走二级环节</span>
        </div>

        <div class="process-banner__ops">
          <span class="ops-label">操作</span>
          <span class="ops-btns">
            <el-button size="small" :disabled="opsDisabled" @click="runProcess('FOLLOW')">跟进</el-button>
            <template v-if="!isNotPushed">
              <el-tooltip :disabled="canUrgeOrResend" :content="secondaryOpsHint" placement="top">
                <span class="ops-btn-wrap">
                  <el-button size="small" :disabled="!canUrgeOrResend" @click="runProcess('URGE')">催办</el-button>
                </span>
              </el-tooltip>
              <el-tooltip :disabled="canUrgeOrResend" :content="secondaryOpsHint" placement="top">
                <span class="ops-btn-wrap">
                  <el-button size="small" :disabled="!canUrgeOrResend" @click="runProcess('RESEND')">重发</el-button>
                </span>
              </el-tooltip>
              <el-tooltip :disabled="canTerminate" :content="secondaryOpsHint || '当前不可终止'" placement="top">
                <span class="ops-btn-wrap">
                  <el-button size="small" type="danger" plain :disabled="!canTerminate" @click="runProcess('TERMINATE')">终止</el-button>
                </span>
              </el-tooltip>
            </template>
          </span>
          <template v-if="isNotPushed">
            <span class="ops-divider" aria-hidden="true" />
            <span class="ops-locked">推送后可用催办 / 重发 / 终止 / 回访</span>
          </template>
          <template v-else>
            <span class="ops-divider" aria-hidden="true" />
            <el-tooltip
              :disabled="canVisitOrSatisfaction"
              content="二级报到「上报」后方可回访/登记满意度"
              placement="top"
            >
              <span class="ops-visit">
                <el-tag v-if="hasVisitPlan" size="small" effect="plain" round type="info">{{ visitPlanShort }}</el-tag>
                <!-- 简易单：办结后按统一策略自动回访，不做正式单的人工/智能体分流切换 -->
                <template v-if="!isFormal">
                  <el-button
                    v-if="hasVisitPlan"
                    size="small"
                    link
                    type="primary"
                    @click="openVisitRecords"
                  >查看回访</el-button>
                  <el-tag v-if="visitInFlight" size="small" effect="light" type="warning">回访进行中</el-tag>
                  <el-button
                    v-else-if="hasVisitPlan && visitFailed && !isManualVisit"
                    size="small"
                    type="primary"
                    :disabled="!!visitBusy"
                    @click="continueAiVisit"
                  >继续回访</el-button>
                  <el-button
                    v-else-if="!hasVisitPlan && ticketResolved"
                    size="small"
                    type="primary"
                    :disabled="!!visitBusy"
                    @click="continueAiVisit"
                  >登记自动回访</el-button>
                  <span v-else-if="!hasVisitPlan" class="ops-locked">未开启自动回访</span>
                </template>
                <template v-else-if="!hasVisitPlan">
                  <el-button
                    size="small"
                    type="primary"
                    plain
                    :disabled="!canVisitOrSatisfaction || !!visitBusy"
                    :loading="visitBusy === 'MANUAL'"
                    @click="startVisit('MANUAL')"
                  >人工回访</el-button>
                  <el-button
                    size="small"
                    type="primary"
                    :disabled="!canVisitOrSatisfaction || !!visitBusy"
                    :loading="visitBusy === 'AI'"
                    @click="startVisit('AI')"
                  >智能体回访</el-button>
                </template>
                <template v-else-if="visitFailed">
                  <el-button size="small" link type="primary" @click="openVisitRecords">查看回访</el-button>
                  <el-button
                    v-if="isManualVisit"
                    size="small"
                    type="primary"
                    :disabled="!canVisitOrSatisfaction"
                    @click="openSatisfaction(true)"
                  >登记结果</el-button>
                  <el-button
                    v-else
                    size="small"
                    type="primary"
                    :disabled="!canVisitOrSatisfaction || !!visitBusy"
                    @click="continueAiVisit"
                  >继续回访</el-button>
                  <el-button
                    v-if="isManualVisit"
                    size="small"
                    link
                    type="primary"
                    :disabled="!canVisitOrSatisfaction || !!visitBusy"
                    @click="startVisit('AI')"
                  >改智能体</el-button>
                  <el-button
                    v-else
                    size="small"
                    link
                    type="primary"
                    :disabled="!canVisitOrSatisfaction || !!visitBusy"
                    @click="startVisit('MANUAL')"
                  >改人工</el-button>
                </template>
                <template v-else-if="visitDone">
                  <el-button size="small" link type="primary" @click="openVisitRecords">查看回访</el-button>
                  <el-button size="small" :disabled="!canVisitOrSatisfaction" @click="openSatisfaction(true)">补结果</el-button>
                </template>
                <template v-else-if="isManualVisit">
                  <el-button size="small" type="primary" :disabled="!canVisitOrSatisfaction" @click="openSatisfaction(true)">登记结果</el-button>
                  <el-button size="small" link type="primary" :disabled="!canVisitOrSatisfaction || !!visitBusy" @click="startVisit('AI')">改智能体</el-button>
                </template>
                <template v-else>
                  <el-tag v-if="visitInFlight" size="small" effect="light" type="warning">回访进行中</el-tag>
                  <el-button
                    v-else
                    size="small"
                    type="primary"
                    :disabled="!canVisitOrSatisfaction || !!visitBusy"
                    @click="continueAiVisit"
                  >继续回访</el-button>
                  <el-button size="small" link type="primary" :disabled="!canVisitOrSatisfaction || !!visitBusy" @click="startVisit('MANUAL')">改人工</el-button>
                </template>
              </span>
            </el-tooltip>
          </template>
          <el-button class="ops-refresh" link type="primary" :loading="waterStatusLoading" @click="refreshDispatch">刷新</el-button>
        </div>
      </div>
    </header>

    <CallCenterBusinessDetail
      ref="detailRef"
      v-model="detailVisible"
      presentation="page"
      business-type="TICKET"
      :business-id="ticketId"
      class="process-detail"
      @dispatch-changed="onDispatchChanged"
    />

    <el-dialog
      v-model="closeDialogVisible"
      width="640px"
      destroy-on-close
      append-to-body
      align-center
      :close-on-click-modal="false"
      class="ticket-close-dialog"
    >
      <template #header>
        <div class="close-dialog__head">
          <div class="close-dialog__title">
            <span class="close-dialog__badge">办结</span>
            <strong>填写办结信息</strong>
          </div>
          <p class="close-dialog__sub">
            {{ ticket?.ticketNo || '' }}
            <template v-if="headTitle && headTitle !== '工单处理'"> · {{ headTitle }}</template>
          </p>
        </div>
      </template>

      <el-form ref="closeFormRef" :model="closeForm" label-position="top" class="close-form">
        <section class="close-section">
          <div class="close-section__label">基础信息</div>
          <div class="close-form__row3">
            <el-form-item label="工时（小时）" required>
              <el-input-number
                v-model="closeForm.workHours"
                :min="0"
                :max="999"
                :step="0.5"
                :precision="1"
                controls-position="right"
                class="close-hours"
              />
            </el-form-item>
            <el-form-item label="客户满意度">
              <el-select v-model="closeForm.satisfaction" style="width: 100%">
                <el-option label="未评价" value="未评价" />
                <el-option label="满意" value="满意" />
                <el-option label="一般" value="一般" />
                <el-option label="不满意" value="不满意" />
              </el-select>
            </el-form-item>
            <el-form-item label="责任方">
              <el-radio-group v-model="closeForm.responsibility" class="close-radio">
                <el-radio-button value="我方">我方</el-radio-button>
                <el-radio-button value="用户方">用户方</el-radio-button>
              </el-radio-group>
            </el-form-item>
          </div>
          <el-form-item label="用户意见">
            <el-input
              v-model="closeForm.userOpinion"
              type="textarea"
              :rows="2"
              maxlength="1000"
              show-word-limit
              placeholder="客户对本次处理的意见"
            />
          </el-form-item>
        </section>

        <section class="close-section close-section--flags">
          <div class="close-section__label">办理结果</div>
          <div class="close-form__flags">
            <el-form-item label="进场">
              <el-select v-model="closeForm.arrivalOnTime" style="width: 100%">
                <el-option label="及时" value="及时" />
                <el-option label="未及时" value="未及时" />
              </el-select>
            </el-form-item>
            <el-form-item label="超时">
              <el-select v-model="closeForm.overtime" style="width: 100%">
                <el-option label="未超时" value="未超时" />
                <el-option label="超时" value="超时" />
              </el-select>
            </el-form-item>
            <el-form-item label="合格">
              <el-select v-model="closeForm.qualified" style="width: 100%">
                <el-option label="合格" value="合格" />
                <el-option label="不合格" value="不合格" />
              </el-select>
            </el-form-item>
            <el-form-item label="重发">
              <el-select v-model="closeForm.resent" style="width: 100%">
                <el-option label="否" value="否" />
                <el-option label="是" value="是" />
              </el-select>
            </el-form-item>
            <el-form-item label="终止">
              <el-select v-model="closeForm.terminated" style="width: 100%">
                <el-option label="否" value="否" />
                <el-option label="是" value="是" />
              </el-select>
            </el-form-item>
            <el-form-item label="误判">
              <el-select v-model="closeForm.misjudged" style="width: 100%">
                <el-option label="没有误判" value="没有误判" />
                <el-option label="有误判" value="有误判" />
              </el-select>
            </el-form-item>
          </div>
        </section>

        <section class="close-section">
          <div class="close-section__label">备注</div>
          <el-form-item>
            <el-input
              v-model="closeForm.remark"
              type="textarea"
              :rows="2"
              maxlength="1000"
              show-word-limit
              placeholder="补充说明（可选）"
            />
          </el-form-item>
        </section>
      </el-form>

      <template #footer>
        <div class="close-dialog__footer">
          <el-button @click="closeDialogVisible = false">取消</el-button>
          <el-button type="primary" class="close-confirm" :loading="closeSubmitting" @click="submitClose">
            确认办结
          </el-button>
        </div>
      </template>
    </el-dialog>
  </div>
</template>

<script setup name="TicketProcess" lang="ts">
import {
  applyTicketProcess,
  closeTicket,
  armSimpleTicketCallback,
  armTicketAiCallback,
  getTicket,
  resolveTicketDirectly,
  type TicketCloseForm,
  type TicketProcessAction,
  type TicketVO
} from '@/api/callcenter/ticket';
import CallCenterBusinessDetail from '@/components/CallCenterBusinessDetail/index.vue';
import { pushWaterSecondaryTicket, secondaryPushFriendlyMessage, WATER_DISPATCH_STEPS } from '@/api/callcenter/water-integration';
import { getWaterVisitPolicy } from '@/api/callcenter/water-visit-policy';
import {
  callSourceLabel,
  ticketKindLabel,
  ticketStatusLabel,
  visitModeLabel,
  visitNeedsFollowUp,
  visitStatusLabel
} from '@/utils/callcenter/ticketLabels';
import { ElMessage, ElMessageBox } from 'element-plus';
import { useTagsViewStore } from '@/store/modules/tagsView';
import type { FormInstance } from 'element-plus';

type DetailExpose = {
  reload: () => Promise<void>;
  openProcessDialog: (action: TicketProcessAction) => void;
  refreshWaterStatus: () => Promise<void>;
};

const route = useRoute();
const router = useRouter();
const { proxy } = getCurrentInstance() as any;
const tagsViewStore = useTagsViewStore();

const ticketId = computed(() => String(route.params.id || ''));
const ticket = ref<TicketVO>();
const pageLoading = ref(false);
const detailVisible = ref(true);
const detailRef = ref<DetailExpose>();
const liveDispatchStatus = ref<string>();

const isFormal = computed(() => !ticket.value?.ticketKind || ticket.value.ticketKind === 'formal');
const dispatchStatus = computed(() => {
  if (!isFormal.value) return '—';
  if (liveDispatchStatus.value) return liveDispatchStatus.value;
  return ticket.value?.dispatchStatus || (ticket.value?.externalTicketNo ? '待签收' : '未推送');
});
const dispatchStepActive = computed(() => {
  const status = dispatchStatus.value;
  if (status === '办结') return WATER_DISPATCH_STEPS.length;
  const index = WATER_DISPATCH_STEPS.indexOf(status as (typeof WATER_DISPATCH_STEPS)[number]);
  return index < 0 ? 0 : index;
});
/** 工单仍可处理（跟进/催办等）；与办结门槛分开，避免误伤过程操作 */
const isTicketActive = computed(() => {
  const status = ticket.value?.ticketStatus;
  return status === 'OPEN' || status === 'PROCESSING';
});
/** 正式单需二级 ≥ 上报；简易/反馈仍可直接办结 */
const hasReachedReport = computed(() => {
  const status = dispatchStatus.value || '';
  return status.includes('上报') || status === '办结' || status === '已办结';
});
const canResolve = computed(() => {
  if (!isTicketActive.value) return false;
  if (!isFormal.value) return true;
  return hasReachedReport.value;
});
/** 正式单上报后才可回访/满意度；简易/反馈不限制；办结后仍可补做 */
const canVisitOrSatisfaction = computed(() => {
  if (!isFormal.value) return true;
  return hasReachedReport.value;
});
const headTitle = computed(() => {
  if (!ticket.value) return '工单处理';
  const parts = [ticket.value.bizCategoryLabel || ticket.value.bizCategory, ticket.value.bizTopicLabel || ticket.value.bizTopic].filter(Boolean);
  return parts.length ? parts.join(' / ') : '工单处理';
});
const bannerAccentStyle = computed(() => {
  const color = ticket.value?.urgencyColor || '#409EFF';
  return { '--banner-accent': color };
});
const waterStatusLoading = ref(false);
const visitBusy = ref<'MANUAL' | 'AI' | false>(false);
const opsDisabled = computed(() => !isTicketActive.value);
const canSecondarySync = computed(() => {
  if (!isTicketActive.value || !isFormal.value) return false;
  const status = dispatchStatus.value;
  if (status === '未推送' || status === '—' || status === '办结' || status === '终止') return false;
  return Boolean(ticket.value?.externalTicketNo);
});
const canUrgeOrResend = computed(() => canSecondarySync.value);
const canTerminate = computed(() => (isFormal.value ? canSecondarySync.value : isTicketActive.value));
const isNotPushed = computed(() => isFormal.value && dispatchStatus.value === '未推送');
const secondaryOpsHint = computed(() => {
  if (dispatchStatus.value === '未推送') return '尚未推送二级，无法催办/重发/终止';
  if (!canSecondarySync.value) return '当前节点不可催办/重发/终止';
  return '';
});

const ticketStatusTone = (status?: string) => {
  if (status === 'OPEN') return 'warn';
  if (status === 'PROCESSING') return 'info';
  if (status === 'RESOLVED') return 'ok';
  return 'muted';
};
const urgencyChipStyle = (row: TicketVO) => {
  const color = row.urgencyColor || '#909399';
  return { color, borderColor: `${color}55`, backgroundColor: `${color}14` };
};

const syncTabTitle = () => {
  if (!ticket.value?.ticketNo) return;
  const title = `处理 ${ticket.value.ticketNo}`;
  route.meta.title = title;
  tagsViewStore.updateVisitedView(route as any);
};

const loadTicketMeta = async () => {
  if (!ticketId.value) return;
  pageLoading.value = true;
  try {
    const { data } = await getTicket(ticketId.value);
    ticket.value = data;
    liveDispatchStatus.value = data?.dispatchStatus;
    syncTabTitle();
    await consumeVisitAction();
  } finally {
    pageLoading.value = false;
  }
};

const onDispatchChanged = (status?: string) => {
  // 允许清空（未推送刷新后勿残留「待签收」）
  liveDispatchStatus.value = status;
};

const reload = async () => {
  await Promise.all([loadTicketMeta(), detailRef.value?.reload()]);
};

const dispatchSubmitting = ref(false);
const submitDispatch = async () => {
  const current = ticket.value;
  if (!current || dispatchSubmitting.value) return;
  dispatchSubmitting.value = true;
  try {
    const answer = await ElMessageBox.prompt('核对工单内容。系统会按已修改的部门或当前建议取第三方编码。', '推送已登记工单', {
      inputType: 'textarea',
      inputValue: current.callReason || '',
      inputValidator: (text) => !!text?.trim() || '请填写工单内容',
      confirmButtonText: '确认推送',
      cancelButtonText: '取消'
    }).catch(() => null);
    if (!answer) return;
    try {
      const result = await pushWaterSecondaryTicket({
        ticketNo: current.ticketNo,
        callerNumber: current.callerNumber || '',
        accountNo: current.accountNo,
        issueDescription: answer.value.trim(),
        urgency: current.urgencyName || '普通',
        pushedAt: ''
      });
      if (!result.accepted || !result.externalTicketNo) {
        ElMessage.info(secondaryPushFriendlyMessage(result.message));
        return;
      }
      ElMessage.success('已收到第三方回执');
      await reload();
    } catch (error: any) {
      ElMessage.info(secondaryPushFriendlyMessage(error));
    }
  } finally {
    dispatchSubmitting.value = false;
  }
};

const fromVisitList = computed(() => String(route.query.from || '').trim() === 'visit');
const backLabel = computed(() => (fromVisitList.value ? '返回回访列表' : '返回列表'));

const resolveBackPath = () => {
  if (fromVisitList.value) {
    const fromPath = String(route.query.fromPath || '').trim();
    if (fromPath.startsWith('/')) return fromPath;
    // 优先复用已打开的回访列表标签，避免 /callcenter/ticket-visit 与菜单动态路由各开一个
    const existing = tagsViewStore.visitedViews.find(
      (v) =>
        String(v.path || '').includes('ticket-visit') ||
        String(v.name || '') === 'TicketVisitList' ||
        String(v.meta?.title || '') === '回访列表'
    );
    if (existing?.fullPath) return existing.fullPath;
    if (existing?.path) return existing.path;
    return '/callcenter/ticket-visit';
  }
  const ticketList = tagsViewStore.visitedViews.find(
    (v) => String(v.path || '').endsWith('/ticket') || String(v.meta?.title || '') === '工单列表'
  );
  if (ticketList?.fullPath) return ticketList.fullPath;
  return '/callcenter/ticket';
};

const goBack = () => {
  const path = resolveBackPath();
  if (proxy?.$tab?.closeOpenPage) {
    proxy.$tab.closeOpenPage({ path });
    return;
  }
  router.push(path);
};

const currentVisitMode = computed(() => String(ticket.value?.visitMode || '').trim().toUpperCase());
const currentVisitStatus = computed(() => {
  const mode = currentVisitMode.value;
  let status = String(ticket.value?.visitStatus || '').trim().toUpperCase();
  if ((mode === 'AI' || mode === 'MANUAL') && (!status || status === 'NONE')) return 'PENDING';
  return status || 'NONE';
});
const hasVisitPlan = computed(() => currentVisitMode.value === 'MANUAL' || currentVisitMode.value === 'AI');
const isManualVisit = computed(() => currentVisitMode.value === 'MANUAL');
const visitDone = computed(() => currentVisitStatus.value === 'DONE');
const visitFailed = computed(() => visitNeedsFollowUp(currentVisitStatus.value));
const visitInFlight = computed(() => {
  const status = currentVisitStatus.value;
  return status === 'PENDING' || status === 'IN_PROGRESS';
});
const visitPlanShort = computed(() => {
  const mode = currentVisitMode.value === 'MANUAL' ? '人工' : '智能体';
  const statusMap: Record<string, string> = {
    PENDING: '待回访',
    IN_PROGRESS: '回访中',
    DONE: '已回访',
    FAILED: '失败',
    INCOMPLETE: '未完成'
  };
  return `${mode}·${statusMap[currentVisitStatus.value] || visitStatusLabel(currentVisitStatus.value)}`;
});
const ticketResolved = computed(() => ['RESOLVED', 'CLOSED'].includes(String(ticket.value?.ticketStatus || '')));

const openVisitRecords = async () => {
  if (!ticket.value?.id) return;
  if (isManualVisit.value) {
    await openSatisfaction(false);
    return;
  }
  detailRef.value?.openCallbackDrawer?.(ticket.value.id, true);
};

const openSatisfaction = async (edit = true) => {
  if (!ticket.value?.id) return;
  if (edit && !canVisitOrSatisfaction.value && !visitDone.value && !visitFailed.value) return;
  await detailRef.value?.reload?.();
  await nextTick();
  detailRef.value?.openProcessDialog?.('SATISFACTION', {
    edit,
    satisfaction: ticket.value?.aiSatisfaction,
    customerOpinion: ticket.value?.aiCustomerOpinion,
    visitStatus: ticket.value?.visitStatus
  });
};

const continueAiVisit = async () => {
  if (!ticket.value?.id || visitBusy.value) return;
  // 已办结简易单补登自动回访时，不要求二级上报校验
  if (hasVisitPlan.value && !canVisitOrSatisfaction.value && !visitFailed.value) return;
  visitBusy.value = 'AI';
  try {
    if (!hasVisitPlan.value) {
      await armSimpleTicketCallback(ticket.value.id);
      ElMessage.success('已登记自动回访，将按等待/有效期入队');
    } else {
      await armTicketAiCallback(ticket.value.id);
      ElMessage.success('已自动取号并加入外呼队列');
    }
    await detailRef.value?.reload();
    await reload();
  } catch (error: any) {
    const msg = String(error?.message || '');
    if (msg.includes('已存在')) {
      ElMessage.warning(msg);
    } else {
      ElMessage.error(msg || '自动入队失败，请确认工单有有效联系电话');
    }
  } finally {
    visitBusy.value = false;
  }
};

const consumeVisitAction = async () => {
  const action = String(route.query.visitAction || '').trim();
  if (!action || !ticket.value?.id) return;
  await nextTick();
  if (action === 'view') {
    await openVisitRecords();
  } else if (action === 'continue') {
    if (isManualVisit.value) await openSatisfaction(true);
    else await continueAiVisit();
  } else if (action === 'register') {
    await openSatisfaction(true);
  } else if (action === 'open') {
    if (isManualVisit.value) await openSatisfaction(true);
    else if (currentVisitMode.value === 'AI') await continueAiVisit();
  }
  const nextQuery = { ...route.query };
  delete nextQuery.visitAction;
  // 保留 from=visit，便于返回回访列表
  router.replace({ path: route.path, query: nextQuery });
};

const startVisit = async (mode: 'MANUAL' | 'AI') => {
  if (!ticket.value?.id || !canVisitOrSatisfaction.value || visitBusy.value) return;
  const isManual = mode === 'MANUAL';
  const switching = hasVisitPlan.value && currentVisitMode.value !== mode;
  const title = switching ? (isManual ? '改为人工回访' : '改为智能体回访') : isManual ? '确认人工回访' : '确认智能体回访';
  const message = switching
    ? `当前为「${visitModeLabel(currentVisitMode.value)}」，确认改为「${visitModeLabel(mode)}」？`
    : isManual
      ? '将本工单标记为「人工回访」。确定后请登记回访结果（满意度/客户意见）。是否继续？'
      : '将本工单标记为「智能体回访」，并自动取号加入外呼队列。回访完成后再办结。是否继续？';
  try {
    await ElMessageBox.confirm(message, title, {
      type: 'warning',
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      distinguishCancelAndClose: true
    });
  } catch {
    return;
  }
  visitBusy.value = mode;
  try {
    const { data } = await applyTicketProcess(ticket.value.id, { action: 'VISIT', visitMode: mode });
    ticket.value = data;
    await detailRef.value?.reload();
    if (isManual) {
      ElMessage.success('已标记人工回访，请登记回访结果');
      detailRef.value?.openProcessDialog('SATISFACTION');
    } else {
      await armTicketAiCallback(ticket.value.id);
      ElMessage.success('已标记智能体回访，并自动加入外呼队列');
      await reload();
    }
  } catch (error: any) {
    ElMessage.error(error?.message || '回访操作失败');
  } finally {
    visitBusy.value = false;
  }
};

const runProcess = (action: TicketProcessAction) => {
  if (action === 'VISIT' && !canVisitOrSatisfaction.value) return;
  if (action === 'SATISFACTION') {
    openSatisfaction(true);
    return;
  }
  detailRef.value?.openProcessDialog?.(action);
};
const refreshDispatch = async () => {
  waterStatusLoading.value = true;
  try {
    await detailRef.value?.refreshWaterStatus();
  } finally {
    waterStatusLoading.value = false;
  }
};

const closeDialogVisible = ref(false);
const closeSubmitting = ref(false);
const closeFormRef = ref<FormInstance>();
const defaultCloseForm = (): TicketCloseForm => ({
  workHours: 1,
  satisfaction: '未评价',
  responsibility: '我方',
  userOpinion: '',
  arrivalOnTime: '及时',
  overtime: '未超时',
  qualified: '合格',
  resent: '否',
  terminated: '否',
  misjudged: '没有误判',
  remark: ''
});
const closeForm = reactive<TicketCloseForm>(defaultCloseForm());

const resolveDirectly = async () => {
  if (!ticket.value || !canResolve.value) return;
  Object.assign(closeForm, defaultCloseForm());
  // 已有回访结果时带入办结单，避免默认「未评价」盖掉二级满意度
  const visitSat = String(ticket.value.aiSatisfaction || '').trim();
  if (visitSat) closeForm.satisfaction = visitSat;
  const visitOpinion = String(ticket.value.aiCustomerOpinion || '').trim();
  if (visitOpinion) closeForm.userOpinion = visitOpinion;

  // 简易/反馈（含 AI 生成未办结）：只确认，不弹「填写办结信息」
  if (!isFormal.value) {
    try {
      await ElMessageBox.confirm(
        `确认办结简易工单 ${ticket.value.ticketNo}？办结后按策略自动回访。`,
        '确认办结',
        { type: 'warning', confirmButtonText: '确认办结', cancelButtonText: '取消' }
      );
    } catch {
      return;
    }
    await submitClose();
    return;
  }
  closeDialogVisible.value = true;
};

const assertVisitBeforeClose = async (actionLabel: string) => {
  if (!ticket.value || !isFormal.value) return true;
  const mode = String(ticket.value.visitMode || '').trim().toUpperCase();
  const status = currentVisitStatus.value;
  try {
    const { data } = await getWaterVisitPolicy();
    if (!data?.requireVisitBeforeClose) return true;
  } catch {
    // 策略读取失败交给后端兜底
    return true;
  }
  if (!mode || mode === 'NONE') {
    ElMessage.warning(`当前策略要求正式单先完成回访分流（人工/智能），再${actionLabel}`);
    return false;
  }
  if (status !== 'DONE') {
    ElMessage.warning(
      mode === 'AI'
        ? `当前策略要求正式单智能体回访完成后再${actionLabel}`
        : `当前策略要求正式单人工回访先登记结果，再${actionLabel}`
    );
    return false;
  }
  return true;
};

const submitClose = async () => {
  if (!ticket.value) return;
  if (closeForm.workHours == null || Number(closeForm.workHours) < 0) {
    ElMessage.warning('请填写工时');
    return;
  }
  if (!(await assertVisitBeforeClose('办结'))) return;
  closeSubmitting.value = true;
  try {
    await resolveTicketDirectly(ticket.value.id, { ...closeForm });
    ElMessage.success('工单已办结');
    closeDialogVisible.value = false;
    liveDispatchStatus.value = '办结';
    await reload();
  } catch (error: any) {
    ElMessage.error(error?.message || '办结失败');
  } finally {
    closeSubmitting.value = false;
  }
};

const closeTicketAction = async () => {
  if (!ticket.value) return;
  if (!(await assertVisitBeforeClose('确认关闭'))) return;
  await ElMessageBox.confirm(`确认关闭工单 ${ticket.value.ticketNo} 吗？`, '关闭工单', { type: 'warning' });
  try {
    await closeTicket(ticket.value.id);
    ElMessage.success('工单已关闭');
    await reload();
  } catch (error: any) {
    ElMessage.error(error?.message || '关闭失败');
  }
};

watch(ticketId, () => {
  liveDispatchStatus.value = undefined;
  loadTicketMeta();
}, { immediate: true });
</script>

<style scoped lang="scss">
.ticket-process-page {
  /* 对齐 call-dispatch-front / Element 灰白体系，强调色走主题 primary */
  --ink: #303133;
  --muted: #909399;
  --line: #ebeef5;
  --brand: var(--el-color-primary);
  --brand-soft: var(--el-color-primary-light-9);
  --brand-deep: var(--el-color-primary-dark-2);
  --ok: #67c23a;
  --ok-soft: #f0f9eb;
  --warn: #e6a23c;
  --danger: #f56c6c;
  --panel: #ffffff;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-height: calc(100vh - 84px);
  padding: 12px 14px 18px;
  background: #ffffff;
}

.process-banner {
  position: relative;
  overflow: hidden;
  border: 1px solid #ebeef5;
  border-radius: 8px;
  background: #fff;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.04);

  &::before {
    content: '';
    position: absolute;
    inset: 0 auto 0 0;
    width: 3px;
    background: var(--banner-accent, var(--brand));
  }
}

.process-banner__main {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px 16px;
  padding: 10px 12px 8px 14px;
}

.process-banner__identity {
  min-width: 0;
  flex: 1 1 320px;
}

.process-banner__nav {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 2px;
}

.back-btn {
  margin-left: -4px;
  font-weight: 600;
  color: var(--brand-deep) !important;
}

.process-banner__no {
  color: var(--muted);
  font-size: 12px;
  letter-spacing: 0.03em;
  font-variant-numeric: tabular-nums;
}

.status-pill {
  font-style: normal;
  padding: 0 8px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--banner-accent, var(--brand)) 18%, #fff);
  color: var(--banner-accent, var(--brand-deep));
  border: 1px solid color-mix(in srgb, var(--banner-accent, var(--brand)) 28%, #fff);
  font-size: 12px;
  font-weight: 600;
  line-height: 20px;
}

.process-banner__title-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  min-width: 0;
  overflow: visible;
}

.process-banner__identity h1 {
  margin: 0;
  flex: 0 0 auto;
  color: var(--ink);
  font-size: 16px;
  font-weight: 700;
  line-height: 1.3;
  white-space: nowrap;
}

.process-banner__meta {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px;
  min-width: 0;
  max-width: 100%;
  overflow: visible;
}

.chip {
  display: inline-flex;
  align-items: center;
  height: 22px;
  padding: 0 8px;
  border: 1px solid #ebeef5;
  border-radius: 999px;
  background: #fff;
  color: #606266;
  font-size: 12px;
  line-height: 20px;

  &[data-tone='warn'] {
    color: #b45309;
    border-color: #f3d19a;
    background: #fff7e8;
  }

  &[data-tone='info'] {
    color: var(--brand-deep);
    border-color: var(--el-color-primary-light-5);
    background: var(--brand-soft);
  }

  &[data-tone='ok'] {
    color: #529b2e;
    border-color: #c2e7b0;
    background: var(--ok-soft);
  }

  &--muted {
    color: #909399;
    background: #fafafa;
  }
}

.process-banner__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  justify-content: flex-end;
  padding-top: 2px;

  :deep(.el-button) {
    border-radius: 8px;
  }

  :deep(.el-button--primary.is-plain) {
    --el-button-bg-color: var(--brand-soft);
    --el-button-text-color: var(--brand-deep);
    --el-button-border-color: var(--el-color-primary-light-5);
    --el-button-hover-bg-color: var(--el-color-primary-light-8);
  }

  :deep(.el-button--warning) {
    --el-button-bg-color: #e6a23c;
    --el-button-border-color: #e6a23c;
  }
}

.process-banner__footer {
  display: flex;
  flex-wrap: wrap;
  align-items: stretch;
  gap: 8px;
  padding: 8px 10px 10px 12px;
  border-top: 1px solid #f0f0f0;
  background: #fafafa;
}

.process-banner__flow,
.process-banner__ops {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  padding: 7px 10px;
  border-radius: 10px;
}

.process-banner__flow {
  flex-wrap: wrap;
}

.process-banner__flow {
  flex: 0 1 auto;
  border: 1px solid #e1f3d8;
  background: #fff;
}

.process-banner__ops {
  flex: 1 1 auto;
  flex-wrap: nowrap;
  gap: 8px;
  overflow-x: auto;
  border: 1px solid #ebeef5;
  background: #fff;

  :deep(.el-button) {
    margin: 0;
    border-radius: 8px;
  }

  :deep(.el-button--danger.is-plain) {
    --el-button-text-color: var(--danger);
    --el-button-border-color: #fbc4c4;
    --el-button-bg-color: #fef0f0;
  }
}

.ops-btns {
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}

.ops-btn-wrap {
  display: inline-flex;
}

.ops-visit {
  display: inline-flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 6px;
  white-space: nowrap;
}

.ops-divider {
  width: 1px;
  height: 22px;
  background: #dcdfe6;
  flex: 0 0 auto;
}

.ops-locked {
  flex: 0 1 auto;
  min-width: 0;
  color: #909399;
  font-size: 12px;
  line-height: 1.4;
  white-space: nowrap;
}

.ops-refresh {
  flex: 0 0 auto;
  margin-left: auto;
  white-space: nowrap;
}

.flow-label,
.ops-label {
  display: inline-flex;
  align-items: center;
  height: 20px;
  padding: 0 7px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 700;
  white-space: nowrap;
}

.flow-label {
  color: #529b2e;
  background: #f0f9eb;
}

.ops-label {
  color: var(--brand-deep);
  background: var(--brand-soft);
}

.flow-note {
  color: var(--muted);
  font-size: 12px;

  &--warn {
    color: #b45309;
  }
}

.flow-strip {
  display: inline-flex;
  flex-wrap: nowrap;
  align-items: flex-start;
  gap: 0;
  margin: 0;
  padding: 0;
  list-style: none;
  width: max-content;
  max-width: 100%;
}

.flow-strip__item {
  position: relative;
  display: inline-flex;
  flex: 0 0 auto;
  flex-direction: column;
  align-items: center;
  width: 46px;
  gap: 2px;
  color: #c0c4cc;
  font-size: 10px;
  line-height: 1.15;

  &:not(:last-child)::after {
    content: '';
    position: absolute;
    top: 3px;
    left: calc(50% + 5px);
    width: 36px;
    height: 2px;
    background: #ebeef5;
  }

  &.is-done {
    color: var(--ok);

    .flow-strip__dot {
      background: #67c23a;
      border-color: #67c23a;
    }

    &:not(:last-child)::after {
      background: #b3e19d;
    }
  }

  &.is-current {
    color: var(--brand-deep);
    font-weight: 700;

    .flow-strip__dot {
      background: var(--brand);
      border-color: var(--brand);
      box-shadow: 0 0 0 3px var(--el-color-primary-light-8);
    }
  }

  &.is-finished {
    color: var(--ok);
    font-weight: 700;

    .flow-strip__dot {
      background: #67c23a;
      border-color: #67c23a;
    }
  }
}

.flow-strip__dot {
  position: relative;
  z-index: 1;
  width: 7px;
  height: 7px;
  border: 1.5px solid #dcdfe6;
  border-radius: 50%;
  background: #fff;
}

.flow-strip__label {
  white-space: nowrap;
  transform: scale(0.96);
}

.process-detail {
  flex: 1;
  min-height: 0;
}

:deep(.business-detail-shell--page) {
  display: flex;
  flex-direction: column;
  min-height: 100%;
  padding: 0;
  background: transparent;
  border: none;
}

:deep(.detail-body) {
  flex: 1;
  padding: 14px 16px;
  border: 1px solid #ebeef5;
  border-radius: 8px;
  background: #fff;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.04);
}

:deep(.detail-container.is-page) {
  gap: 0;
}

:deep(.detail-summary) {
  --el-descriptions-item-bordered-label-background: #fafafa;
}

:deep(.detail-left .section-title) {
  color: #303133;
}

:deep(.water-dispatch-panel),
:deep(.ticket-process-panel),
:deep(.custom-detail) {
  border: 1px solid #ebeef5 !important;
  border-radius: 8px;
  background: #fff !important;
  padding: 10px 12px;
}

:deep(.side-panel) {
  border: 1px solid #ebeef5;
  border-radius: 8px;
  background: #fff;
  padding: 8px 10px;
}

:deep(.el-tabs__item.is-active) {
  color: var(--brand) !important;
}

:deep(.el-tabs__active-bar) {
  background-color: var(--brand) !important;
}

@media (max-width: 960px) {
  .process-banner__actions {
    width: 100%;
    justify-content: flex-start;
  }

  :deep(.detail-body) {
    flex-direction: column;
  }
}
</style>

<style lang="scss">
.ticket-close-dialog.el-dialog {
  --close-brand: var(--el-color-primary);
  --close-brand-deep: var(--el-color-primary-dark-2);
  --close-ink: #303133;
  --close-muted: #909399;
  --close-line: #ebeef5;
  border-radius: 8px;
  overflow: hidden;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);

  .el-dialog__header {
    margin: 0;
    padding: 16px 20px 12px;
    border-bottom: 1px solid var(--close-line);
    background: #fff;
  }

  .el-dialog__headerbtn {
    top: 16px;
    right: 16px;
  }

  .el-dialog__body {
    padding: 14px 20px 6px;
    background: #fafafa;
  }

  .el-dialog__footer {
    padding: 12px 20px 16px;
    border-top: 1px solid var(--close-line);
    background: #fff;
  }
}

.close-dialog__head {
  padding-right: 28px;
}

.close-dialog__title {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--close-ink, #0f3a4d);

  strong {
    font-size: 16px;
    font-weight: 700;
  }
}

.close-dialog__badge {
  display: inline-flex;
  align-items: center;
  height: 22px;
  padding: 0 8px;
  border-radius: 999px;
  background: var(--el-color-primary-light-9);
  color: var(--close-brand-deep, var(--el-color-primary-dark-2));
  font-size: 12px;
  font-weight: 700;
}

.close-dialog__sub {
  margin: 6px 0 0;
  color: var(--close-muted, #5b7482);
  font-size: 12px;
  line-height: 1.4;
}

.close-form {
  .el-form-item {
    margin-bottom: 12px;
  }

  .el-form-item__label {
    margin-bottom: 4px !important;
    color: #606266;
    font-size: 12px;
    font-weight: 600;
    line-height: 1.2;
  }

  .el-textarea__inner,
  .el-input__wrapper,
  .el-select__wrapper {
    border-radius: 8px;
  }
}

.close-section {
  margin-bottom: 12px;
  padding: 12px 12px 4px;
  border: 1px solid var(--close-line, #d5e8ef);
  border-radius: 12px;
  background: #fff;
}

.close-section--flags {
  background: #fafafa;
}

.close-section__label {
  margin: 0 0 10px;
  color: var(--close-brand-deep, var(--el-color-primary-dark-2));
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.02em;
}

.close-form__row3 {
  display: grid;
  grid-template-columns: 140px 1fr 1fr;
  gap: 0 12px;
}

.close-form__flags {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0 12px;
}

.close-hours {
  width: 100%;
}

.close-radio {
  width: 100%;
  display: flex;

  .el-radio-button {
    flex: 1;
  }

  .el-radio-button__inner {
    width: 100%;
    border-radius: 0;
  }

  .el-radio-button:first-child .el-radio-button__inner {
    border-radius: 8px 0 0 8px;
  }

  .el-radio-button:last-child .el-radio-button__inner {
    border-radius: 0 8px 8px 0;
  }

  .el-radio-button__original-radio:checked + .el-radio-button__inner {
    background: var(--close-brand, var(--el-color-primary));
    border-color: var(--close-brand, var(--el-color-primary));
    box-shadow: -1px 0 0 0 var(--close-brand, var(--el-color-primary));
  }
}

.close-dialog__footer {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}

.close-confirm {
  min-width: 104px;
  background: var(--el-color-primary) !important;
  border-color: var(--el-color-primary) !important;
}

@media (max-width: 720px) {
  .close-form__row3,
  .close-form__flags {
    grid-template-columns: 1fr;
  }
}
</style>

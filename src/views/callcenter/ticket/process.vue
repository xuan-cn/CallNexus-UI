<template>
  <div v-loading="pageLoading" class="ticket-process-page">
    <header class="process-banner" :style="bannerAccentStyle">
      <div class="process-banner__main">
        <div class="process-banner__identity">
          <div class="process-banner__nav">
            <el-button class="back-btn" link type="primary" @click="goBack">← {{ backLabel }}</el-button>
            <span class="process-banner__no">{{ ticket?.ticketNo || '加载中…' }}</span>
            <span v-if="ticket?.externalTicketNo" class="process-banner__ext" title="外业工单编号">
              外业 {{ ticket.externalTicketNo }}
            </span>
            <em v-if="isFormal" class="status-pill" :data-tone="dispatchPillTone">{{ displayDispatchStatus }}</em>
          </div>
          <div class="process-banner__title-row">
            <h1 class="process-banner__title">{{ headTitle }}</h1>
            <div class="process-banner__meta">
              <span v-if="claimHint" class="chip" :data-tone="canWriteClaim ? 'ok' : 'warn'">{{ claimHint }}</span>
              <span class="chip">{{ ticketKindLabel(ticket?.ticketKind) }}</span>
              <span v-if="ticket" class="chip" :data-tone="ticketStatusTone(ticket.ticketStatus)">
                {{ ticketStatusLabel(ticket.ticketStatus) }}
              </span>
              <span
                v-if="ticket?.urgencyName && ticket.urgencyName !== '普通'"
                class="chip"
                :style="urgencyChipStyle(ticket)"
              >{{ ticket.urgencyName }}</span>
              <span v-if="ticket?.assignDeptName" class="chip chip--muted">{{ ticket.assignDeptName }}</span>
              <span v-else-if="isFormal && ticket?.suggestedDeptName" class="chip chip--muted">{{ ticket.suggestedDeptName }}</span>
              <!-- 多人时缩成「首人 等N人」，悬停看全名单；避免芯片中间截断 -->
              <el-tooltip
                v-if="isInternalTicket && handlerChipFull"
                :content="handlerChipFull"
                placement="bottom"
                :disabled="!handlerChipTruncated"
              >
                <span class="chip chip--handler">
                  <i class="chip-handler__dot" aria-hidden="true" />
                  <em class="chip-handler__label">责任人</em>
                  <b class="chip-handler__name">{{ handlerChipNamePart }}</b>
                </span>
              </el-tooltip>
            </div>
          </div>
        </div>
        <div class="process-banner__actions">
          <el-button
            v-if="canRedispatch"
            v-hasPermi="['callcenter:ticket:create']"
            size="small"
            type="warning"
            :disabled="!canWriteClaim"
            @click="runProcess('REDISPATCH')"
          >{{ isSecondaryFormal ? '重发' : '重新派发' }}</el-button>
          <el-button
            v-if="isSecondaryFormal && ticket?.ticketStatus === 'OPEN' && dispatchStatus === '未推送'"
            v-hasPermi="['callcenter:ticket:create']"
            size="small"
            type="primary"
            :loading="dispatchSubmitting"
            :disabled="!canWriteClaim"
            @click="submitDispatch"
          >推送二级部门</el-button>
          <template v-if="isInternalTicket">
            <el-button
              v-if="canInternalSign"
              v-hasPermi="['callcenter:ticket:create']"
              size="small"
              type="primary"
              :loading="internalNodeBusy"
              :disabled="!canWriteClaim"
              @click="runInternalNode('SIGN')"
            >签收</el-button>
            <el-button
              v-if="canInternalDispatchFirst"
              v-hasPermi="['callcenter:ticket:create']"
              size="small"
              type="success"
              :loading="internalNodeBusy"
              :disabled="!canWriteClaim"
              @click="openDispatchDialog"
            >派工</el-button>
            <el-button
              v-if="canInternalArrive"
              v-hasPermi="['callcenter:ticket:create']"
              size="small"
              type="primary"
              :loading="internalNodeBusy"
              :disabled="!canWriteClaim"
              @click="openArriveDialog"
            >进场</el-button>
            <el-button
              v-if="canInternalRedispatch"
              v-hasPermi="['callcenter:ticket:create']"
              size="small"
              plain
              :loading="internalNodeBusy"
              :disabled="!canWriteClaim"
              @click="openDispatchDialog"
            >改派</el-button>
            <el-button
              v-if="canInternalProcess"
              v-hasPermi="['callcenter:ticket:create']"
              size="small"
              type="primary"
              plain
              :loading="internalNodeBusy"
              :disabled="!canWriteClaim"
              @click="openInternalProcessDialog('PROCESS')"
            >处理中</el-button>
            <el-button
              v-if="canInternalComplete"
              v-hasPermi="['callcenter:ticket:create']"
              size="small"
              type="success"
              :loading="internalNodeBusy"
              :disabled="!canWriteClaim"
              @click="openInternalProcessDialog('COMPLETE')"
            >处理完毕</el-button>
            <el-button
              v-if="canInternalReport"
              v-hasPermi="['callcenter:ticket:create']"
              size="small"
              type="success"
              plain
              :loading="internalNodeBusy"
              :disabled="!canWriteClaim"
              @click="openInternalProcessDialog('REPORT')"
            >上报</el-button>
            <el-button
              v-if="canInternalClose"
              v-hasPermi="['callcenter:ticket:create']"
              size="small"
              type="warning"
              :loading="internalNodeBusy"
              :disabled="!canWriteAgent"
              @click="runInternalNode('CLOSE')"
            >办结</el-button>
          </template>
          <el-tooltip
            v-else
            :disabled="(canResolve && canWriteClaim) || !isTicketActive"
            :content="!canWriteClaim ? claimReadonlyTip : '二级报到「上报」后方可办结'"
            placement="bottom"
          >
            <span>
              <el-button
                v-if="isTicketActive"
                v-hasPermi="['callcenter:ticket:create']"
                size="small"
                type="warning"
                :disabled="!canResolve || !canWriteClaim"
                @click="resolveDirectly"
              >办结</el-button>
            </span>
          </el-tooltip>
          <el-button size="small" plain :loading="pdfExporting" @click="exportPdf">导出PDF</el-button>
          <el-button size="small" type="primary" plain @click="reload">刷新</el-button>
        </div>
      </div>

      <div v-if="showClaimReadonlyBanner" class="claim-readonly-banner" role="status">
        {{ claimReadonlyTip }}
      </div>

      <div class="process-banner__footer">
        <div class="process-banner__flow">
          <span class="flow-label">环节</span>
          <template v-if="isInternalTicket">
            <span v-if="dispatchStatus === '终止'" class="flow-note flow-note--warn">已终止</span>
            <ol v-else class="flow-strip" aria-label="内部办理环节">
              <li
                v-for="(item, index) in INTERNAL_DISPATCH_STEPS"
                :key="item"
                class="flow-strip__item"
                :class="{
                  'is-done': index < internalStepActive,
                  'is-current': index === internalStepActive && dispatchStatus !== '办结',
                  'is-finished': dispatchStatus === '办结' && index === INTERNAL_DISPATCH_STEPS.length - 1
                }"
              >
                <span class="flow-strip__dot" />
                <span class="flow-strip__label">{{ item }}</span>
              </li>
            </ol>
          </template>
          <template v-else-if="isFormal">
            <span v-if="dispatchStatus === '终止'" class="flow-note flow-note--warn">已终止</span>
            <span v-else-if="dispatchStatus === '未推送'" class="flow-note">未推送</span>
            <ol v-else class="flow-strip" aria-label="二级外业环节">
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
            <span class="flow-note flow-note--secondary">二级回传状态（非本系统签收派工）</span>
          </template>
          <span v-else class="flow-note">不走二级环节</span>
        </div>

        <div class="process-banner__ops">
          <!-- 办结/终止后隐藏跟进催办等办理操作 -->
          <template v-if="showProcessOps">
            <span class="ops-label">操作</span>
            <span class="ops-btns">
              <el-button
                v-if="isInternalTicket && (canOperateInternal || canCloseInternal)"
                size="small"
                :disabled="opsDisabled"
                @click="openInternalFollowDialog()"
              >跟进</el-button>
              <el-button
                v-if="canEditInternalTicket"
                size="small"
                :disabled="opsDisabled"
                @click="runProcess('EDIT')"
              >编辑</el-button>
              <template v-if="isInternalTicket && showSecondaryOps">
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
              <el-tooltip
                v-else-if="isSecondaryFormal && !isNotPushed"
                :disabled="canTerminate"
                :content="secondaryOpsHint || '当前不可终止'"
                placement="top"
              >
                <span class="ops-btn-wrap">
                  <el-button size="small" type="danger" plain :disabled="!canTerminate" @click="runProcess('TERMINATE')">终止</el-button>
                </span>
              </el-tooltip>
            </span>
          </template>
          <template v-if="showVisitOps">
            <span v-if="showProcessOps" class="ops-divider" aria-hidden="true" />
            <el-tooltip
              :disabled="canVisitOrSatisfaction || ticketResolved"
              :content="
                !canWriteClaim
                  ? claimReadonlyTip
                  : isInternalTicket
                    ? '内部单到达回访触发节点后，按策略自动分流人工/智能体'
                    : '二级报到「上报」后方可回访/登记满意度'
              "
              placement="top"
            >
              <span class="ops-visit">
                <el-tag v-if="hasVisitPlan" size="small" effect="plain" round type="info">{{ visitPlanShort }}</el-tag>
                <!-- 已办结：只保留查看/补登，不再外呼、改分流、跟进 -->
                <template v-if="ticketResolved && isFormal">
                  <el-button
                    v-if="hasVisitPlan"
                    size="small"
                    link
                    type="primary"
                    @click="openVisitRecords"
                  >查看回访</el-button>
                  <el-button
                    v-if="hasVisitPlan && !visitDone"
                    size="small"
                    type="primary"
                    :disabled="!(isInternalTicket ? canWriteAgent : canWriteClaim)"
                    @click="openSatisfaction(true)"
                  >登记结果</el-button>
                  <el-button
                    v-else-if="hasVisitPlan && visitDone"
                    size="small"
                    :disabled="!(isInternalTicket ? canWriteAgent : canWriteClaim)"
                    @click="openSatisfaction(true)"
                  >补结果</el-button>
                </template>
                <!-- 简易单：办结后按统一策略自动回访，不做正式单的人工/智能体分流切换 -->
                <template v-else-if="!isFormal">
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
                </template>
                <template v-else-if="!hasVisitPlan">
                  <template v-if="canStartFormalVisit">
                    <el-button
                      size="small"
                      type="primary"
                      plain
                      :disabled="!!visitBusy"
                      :loading="visitBusy === 'MANUAL'"
                      @click="startVisit('MANUAL')"
                    >人工回访</el-button>
                    <el-button
                      size="small"
                      type="primary"
                      :disabled="!!visitBusy"
                      :loading="visitBusy === 'AI'"
                      @click="startVisit('AI')"
                    >智能体回访</el-button>
                  </template>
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
                    v-if="canStartFormalVisit && isManualVisit"
                    size="small"
                    link
                    type="primary"
                    :disabled="!!visitBusy"
                    @click="startVisit('AI')"
                  >改智能体</el-button>
                  <el-button
                    v-else-if="canStartFormalVisit"
                    size="small"
                    link
                    type="primary"
                    :disabled="!!visitBusy"
                    @click="startVisit('MANUAL')"
                  >改人工</el-button>
                </template>
                <template v-else-if="visitDone">
                  <el-button size="small" link type="primary" @click="openVisitRecords">查看回访</el-button>
                  <el-button size="small" :disabled="!canVisitOrSatisfaction" @click="openSatisfaction(true)">补结果</el-button>
                </template>
                <template v-else-if="isManualVisit">
                  <el-button
                    size="small"
                    type="primary"
                    plain
                    :disabled="!(isInternalTicket ? canWriteAgent : canWriteClaim) || !!visitBusy"
                    :loading="visitBusy === 'MANUAL'"
                    @click="dialManualVisit"
                  >外呼</el-button>
                  <el-button size="small" type="primary" :disabled="!canVisitOrSatisfaction" @click="openSatisfaction(true)">登记结果</el-button>
                  <el-button
                    v-if="canStartFormalVisit"
                    size="small"
                    link
                    type="primary"
                    :disabled="!!visitBusy"
                    @click="startVisit('AI')"
                  >改智能体</el-button>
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
                  <el-button
                    v-if="canStartFormalVisit"
                    size="small"
                    link
                    type="primary"
                    :disabled="!!visitBusy"
                    @click="startVisit('MANUAL')"
                  >改人工</el-button>
                </template>
              </span>
            </el-tooltip>
          </template>
          <!-- 仅二级：拉远端办理状态；内部用右上角「刷新」即可 -->
          <el-button
            v-if="isSecondaryFormal"
            class="ops-refresh"
            link
            type="primary"
            :loading="waterStatusLoading"
            @click="refreshDispatch"
          >刷新</el-button>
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
      @process-done="onProcessDone"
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
                <el-option label="无需进场" value="无需进场" />
              </el-select>
            </el-form-item>
            <el-form-item label="超时">
              <el-select v-model="closeForm.overtime" style="width: 100%" disabled>
                <el-option label="未超时" value="未超时" />
                <el-option label="超时" value="超时" />
              </el-select>
              <p v-if="closeOvertimeHint" class="close-overtime-hint">{{ closeOvertimeHint }}</p>
            </el-form-item>
            <el-form-item label="合格">
              <el-select v-model="closeForm.qualified" style="width: 100%">
                <el-option label="合格" value="合格" />
                <el-option label="不合格" value="不合格" />
              </el-select>
            </el-form-item>
            <el-form-item label="重发">
              <el-select v-model="closeForm.resent" style="width: 100%" disabled>
                <el-option label="否" value="否" />
                <el-option label="是" value="是" />
              </el-select>
            </el-form-item>
            <el-form-item label="终止">
              <el-select v-model="closeForm.terminated" style="width: 100%" disabled>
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
            <p v-if="isInternalTicket" class="close-proxy-tip">办结由坐席部门操作，与建单部门为同一部门。</p>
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

    <el-dialog
      v-model="pushDialogVisible"
      title="推送二级部门"
      width="520px"
      destroy-on-close
      append-to-body
      align-center
      :close-on-click-modal="false"
      class="ticket-push-dialog"
    >
      <p class="push-dialog__tip">将工单推送至二级部门处置，请确认以下信息。</p>

      <dl class="push-summary">
        <div class="push-summary__item">
          <dt>转办部门</dt>
          <dd>
            {{ pushDeptLabel }}
            <span v-if="pushDeptIsSuggested" class="push-summary__tag">建议</span>
          </dd>
        </div>
        <div class="push-summary__item">
          <dt>紧急程度</dt>
          <dd>
            <span class="push-summary__urgency" :style="ticket ? urgencyChipStyle(ticket) : undefined">
              {{ ticket?.urgencyName || '普通' }}
            </span>
          </dd>
        </div>
      </dl>

      <div class="push-field">
        <label class="push-field__label"><i>*</i>工单内容</label>
        <el-input
          v-model="pushIssueText"
          type="textarea"
          :rows="5"
          maxlength="2000"
          show-word-limit
          resize="none"
          placeholder="请核对并完善诉求描述"
        />
      </div>

      <template #footer>
        <el-button @click="pushDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="dispatchSubmitting" @click="confirmPushDispatch">确认推送</el-button>
      </template>
    </el-dialog>

    <el-dialog
      v-model="dispatchDialogVisible"
      width="480px"
      align-center
      :close-on-click-modal="false"
      destroy-on-close
      class="ticket-internal-dialog"
    >
      <template #header>
        <div class="internal-dialog__head">
          <strong>{{ canInternalRedispatch ? '改派责任人' : '派工指定操作人' }}</strong>
          <p>{{ canInternalRedispatch ? '已派工，可更换责任人后继续办理' : '签收后分配给本部门人员继续办理' }}</p>
        </div>
      </template>
      <dl class="push-summary">
        <div class="push-summary__item">
          <dt>工单</dt>
          <dd>{{ ticket?.ticketNo || '-' }}</dd>
        </div>
        <div class="push-summary__item">
          <dt>转办部门</dt>
          <dd>{{ ticket?.assignDeptName || '未指定' }}</dd>
        </div>
      </dl>
      <div class="push-field">
        <label class="push-field__label"><i>*</i>责任人（可多人）</label>
        <div class="handler-picker">
          <div class="handler-picker__body">
            <template v-if="dispatchHandlerPreviews.length">
              <el-tag
                v-for="u in dispatchHandlerPreviews"
                :key="String(u.userId)"
                class="handler-tag"
                closable
                type="info"
                effect="plain"
                @close="removeDispatchHandler(u)"
              >
                {{ u.nickName || u.userName || '-' }}
                <span v-if="u.phonenumber" class="handler-tag__phone">{{ u.phonenumber }}</span>
              </el-tag>
            </template>
            <span v-else class="handler-picker__empty">尚未选择</span>
          </div>
          <div class="handler-picker__actions">
            <el-button type="primary" plain size="small" @click="openDispatchUserSelect">
              {{ dispatchHandlerPreviews.length ? '重新选择' : '选择人员' }}
            </el-button>
            <el-button
              v-if="dispatchHandlerPreviews.length"
              link
              type="danger"
              size="small"
              @click="clearDispatchHandler"
            >清除</el-button>
          </div>
        </div>
      </div>
      <div class="push-field">
        <label class="push-field__label"><i>*</i>联系电话</label>
        <el-input v-model="dispatchResponsiblePhone" clearable placeholder="责任人联系电话，多人可用逗号分隔" maxlength="64" />
      </div>
      <div class="push-field">
        <el-checkbox v-model="dispatchSkipArrival">无需进场</el-checkbox>
      </div>
      <div v-if="!dispatchSkipArrival" class="push-field">
        <label class="push-field__label">预计进场</label>
        <el-input model-value="派工后 1 小时内进场，超时记为未及时" disabled />
      </div>
      <template #footer>
        <el-button @click="dispatchDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="internalNodeBusy" @click="confirmInternalDispatch">
          {{ canInternalRedispatch ? '确认改派' : '确认派工' }}
        </el-button>
      </template>
    </el-dialog>

    <UserSelect
      ref="dispatchUserSelectRef"
      :multiple="true"
      :data="dispatchHandlerIds.length ? dispatchHandlerIds.join(',') : undefined"
      :dept-id="ticket?.assignDeptCode"
      @confirm-call-back="onDispatchUserPicked"
    />

    <el-dialog
      v-model="arriveDialogVisible"
      width="560px"
      align-center
      :close-on-click-modal="false"
      destroy-on-close
      class="ticket-internal-dialog"
    >
      <template #header>
        <div class="internal-dialog__head">
          <strong>登记进场</strong>
          <p>填写进场时间、现场情况，须上传抵达目的地照片，可多张；营销等场景可勾选无需进场</p>
        </div>
      </template>
      <div class="push-field">
        <el-checkbox v-model="arriveSkipArrival">无需进场</el-checkbox>
      </div>
      <template v-if="!arriveSkipArrival">
        <div class="push-field">
          <label class="push-field__label"><i>*</i>实际进场时间</label>
          <el-date-picker
            v-model="arriveAt"
            type="datetime"
            value-format="YYYY-MM-DD HH:mm:ss"
            format="YYYY-MM-DD HH:mm"
            placeholder="选择实际进场时间"
            style="width: 100%"
          />
        </div>
        <div class="push-field">
          <label class="push-field__label">进场情况</label>
          <el-input
            v-model="arriveNote"
            type="textarea"
            :rows="4"
            maxlength="2000"
            show-word-limit
            resize="none"
            placeholder="请填写进场情况说明"
          />
        </div>
        <div class="push-field">
          <label class="push-field__label"><i>*</i>抵达目的地照片</label>
          <ImageUpload v-model="arriveImageIds" :limit="9" />
        </div>
        <div class="push-field">
          <label class="push-field__label">附件</label>
          <FileUpload v-model="arriveFileIds" :limit="5" :file-size="20" />
        </div>
      </template>
      <div v-else class="push-field">
        <label class="push-field__label">说明</label>
        <el-input
          v-model="arriveNote"
          type="textarea"
          :rows="3"
          maxlength="500"
          show-word-limit
          resize="none"
          placeholder="可选：说明无需进场原因"
        />
      </div>
      <template #footer>
        <el-button @click="arriveDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="internalNodeBusy" @click="confirmInternalArrive">
          {{ arriveSkipArrival ? '确认无需进场' : '保存进场' }}
        </el-button>
      </template>
    </el-dialog>

    <el-dialog
      v-model="followDialogVisible"
      width="560px"
      align-center
      :close-on-click-modal="false"
      destroy-on-close
      class="ticket-internal-dialog"
    >
      <template #header>
        <div class="internal-dialog__head">
          <strong>过程跟进</strong>
          <p>内部办理过程补记，可上传图片与附件（不推二级）</p>
        </div>
      </template>
      <div class="process-op-banner" data-tone="internal">
        <span class="process-op-banner__tag">内部办理</span>
        <span>记录部门办理进展，环节节点不变；催办仅留痕，重发会退回待签收，终止关单。</span>
      </div>
      <div class="push-field">
        <label class="push-field__label"><i>*</i>跟进内容</label>
        <el-input
          v-model="followContent"
          type="textarea"
          :rows="4"
          maxlength="2000"
          show-word-limit
          resize="none"
          placeholder="例：生产管理部 / 张三：现场已排查，待更换配件"
        />
      </div>
      <div class="push-field">
        <label class="push-field__label">图片</label>
        <ImageUpload v-model="followImageIds" :limit="9" />
      </div>
      <div class="push-field">
        <label class="push-field__label">附件</label>
        <FileUpload v-model="followFileIds" :limit="5" :file-size="20" />
      </div>
      <template #footer>
        <el-button @click="followDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="internalNodeBusy" @click="confirmInternalFollow">提交跟进</el-button>
      </template>
    </el-dialog>

    <el-dialog
      v-model="processDialogVisible"
      width="560px"
      align-center
      :close-on-click-modal="false"
      destroy-on-close
      class="ticket-internal-dialog"
    >
      <template #header>
        <div class="internal-dialog__head">
          <strong>{{
            processDialogMode === 'REPORT' ? '上报处理总结' : processDialogMode === 'COMPLETE' ? '处理完毕' : '登记处理情况'
          }}</strong>
          <p>
            {{
              processDialogMode === 'REPORT'
                ? '总结本次工单处理情况后再办结'
                : processDialogMode === 'COMPLETE'
                  ? '确认现场处理完毕，须上传完成照片，可多张'
                  : '记录处理过程，须上传工作中照片，可多张'
            }}
          </p>
        </div>
      </template>
      <template v-if="processDialogMode === 'REPORT'">
        <div class="push-field">
          <label class="push-field__label"><i>*</i>处理总结</label>
          <el-input
            v-model="processReportSummary"
            type="textarea"
            :rows="6"
            maxlength="2000"
            show-word-limit
            resize="none"
            placeholder="请总结本次工单处理情况"
          />
        </div>
      </template>
      <div v-else-if="processDialogMode === 'COMPLETE'" class="push-field">
        <label class="push-field__label">完毕说明</label>
        <el-input
          v-model="processCompleteNote"
          type="textarea"
          :rows="4"
          maxlength="2000"
          show-word-limit
          resize="none"
          placeholder="可选：说明现场处理完毕情况"
        />
      </div>
      <div v-else class="push-field">
        <label class="push-field__label"><i>*</i>处理情况</label>
        <el-input
          v-model="processHandleResult"
          type="textarea"
          :rows="5"
          maxlength="2000"
          show-word-limit
          resize="none"
          placeholder="请填写处理情况说明"
        />
      </div>
      <div v-if="processDialogMode !== 'REPORT'" class="push-field">
        <label class="push-field__label"><i v-if="!ticket?.skipArrival">*</i>{{
          processDialogMode === 'COMPLETE' ? '完成照片' : '工作中照片'
        }}</label>
        <ImageUpload v-model="processImageIds" :limit="9" />
      </div>
      <div class="push-field">
        <label class="push-field__label">附件</label>
        <FileUpload v-model="processFileIds" :limit="5" :file-size="20" />
      </div>
      <template #footer>
        <el-button @click="processDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="internalNodeBusy" @click="confirmInternalProcess">
          {{ processDialogMode === 'REPORT' ? '确认上报' : processDialogMode === 'COMPLETE' ? '确认处理完毕' : '保存' }}
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup name="TicketProcess" lang="ts">
import {
  advanceTicketInternalNode,
  applyTicketProcess,
  armSimpleTicketCallback,
  armTicketAiCallback,
  claimTicket,
  exportTicketPdf,
  getTicket,
  resolveTicketDirectly,
  type TicketCloseForm,
  type TicketInternalNodeAction,
  type TicketInternalNodeForm,
  type TicketProcessAction,
  type TicketVO
} from '@/api/callcenter/ticket';
import CallCenterBusinessDetail from '@/components/CallCenterBusinessDetail/index.vue';
import ImageUpload from '@/components/ImageUpload/index.vue';
import FileUpload from '@/components/FileUpload/index.vue';
import UserSelect from '@/components/UserSelect/index.vue';
import { pushWaterSecondaryTicket, secondaryPushFriendlyMessage, WATER_DISPATCH_STEPS } from '@/api/callcenter/water-integration';
import { getWaterVisitPolicy } from '@/api/callcenter/water-visit-policy';
import type { UserVO } from '@/api/system/user/types';
import {
  ticketKindLabel,
  ticketStatusLabel,
  visitModeLabel,
  visitNeedsFollowUp,
  visitStatusLabel
} from '@/utils/callcenter/ticketLabels';
import {
  INTERNAL_DISPATCH_STEPS,
  formatNamePhone,
  canAccessInternalTicket,
  canCloseInternalTicket,
  canOperateInternalTicket,
  isInternalHandlePath,
  isPipeNetworkDept,
  normalizeInternalNode
} from '@/utils/callcenter/ticketHandlePath';
import { ElMessage, ElMessageBox } from 'element-plus';
import { useTagsViewStore } from '@/store/modules/tagsView';
import { useUserStore } from '@/store/modules/user';
import { resolveTicketVisitPhone, useAgentDialBus } from '@/composables/useAgentDial';
import type { FormInstance } from 'element-plus';
import FileSaver from 'file-saver';

type DetailExpose = {
  reload: () => Promise<void>;
  openProcessDialog: (action: TicketProcessAction) => void;
  refreshWaterStatus: () => Promise<void>;
};

const route = useRoute();
const router = useRouter();
const { proxy } = getCurrentInstance() as any;
const tagsViewStore = useTagsViewStore();
const userStore = useUserStore();
const agentDialBus = useAgentDialBus();

const ticketId = computed(() => String(route.params.id || ''));
const ticket = ref<TicketVO>();
const pageLoading = ref(false);
const detailVisible = ref(true);
const detailRef = ref<DetailExpose>();
const liveDispatchStatus = ref<string>();

const isFormal = computed(() => !ticket.value?.ticketKind || ticket.value.ticketKind === 'formal');
/**
 * 内部签收/派工：仅非管网且 handlePath=INTERNAL。
 * 管网/二级推送一律走最早的「推送二级 + 外业回传环节」，不显示内部签收派工按钮。
 */
const isInternalTicket = computed(() => {
  if (isPipeNetworkDept(ticket.value?.assignDeptName)) return false;
  return isInternalHandlePath(ticket.value?.handlePath);
});
const internalDeptOptions = computed(() => ({
  handlePath: ticket.value?.handlePath,
  assignDeptName: ticket.value?.assignDeptName,
  assignDeptCode: ticket.value?.assignDeptCode,
  createDept: ticket.value?.createDept,
  createBy: ticket.value?.createBy,
  roles: userStore.roles,
  deptId: userStore.deptId,
  deptName: userStore.deptName,
  userId: userStore.userId
}));
/** 内部工单：超管或转办部门可办理签收至上报 */
const canOperateInternal = computed(() => {
  if (!isInternalTicket.value) return true;
  return canOperateInternalTicket(internalDeptOptions.value);
});
/** 内部工单：超管或坐席部门可办结、催办、回访 */
const canCloseInternal = computed(() => {
  if (!isInternalTicket.value) return true;
  return canCloseInternalTicket(internalDeptOptions.value);
});
const canAccessInternal = computed(() => {
  if (!isInternalTicket.value) return true;
  return canAccessInternalTicket(internalDeptOptions.value);
});
const isSecondaryFormal = computed(() => isFormal.value && !isInternalTicket.value);
const dispatchStatus = computed(() => {
  if (!isFormal.value) return '—';
  if (isInternalTicket.value) {
    return normalizeInternalNode(
      liveDispatchStatus.value || ticket.value?.dispatchStatus || ticket.value?.currentNodeName || '待签收'
    );
  }
  if (liveDispatchStatus.value) return liveDispatchStatus.value;
  return ticket.value?.dispatchStatus || (ticket.value?.externalTicketNo ? '待签收' : '未推送');
});
const displayDispatchStatus = computed(() => (dispatchStatus.value === '上报' ? '待办结' : dispatchStatus.value));
const dispatchStepActive = computed(() => {
  const status = dispatchStatus.value;
  if (status === '办结') return WATER_DISPATCH_STEPS.length;
  if (status === '上报') return WATER_DISPATCH_STEPS.indexOf('办结');
  const index = WATER_DISPATCH_STEPS.indexOf(status as (typeof WATER_DISPATCH_STEPS)[number]);
  return index < 0 ? 0 : index;
});
const internalStepActive = computed(() => {
  const status = dispatchStatus.value;
  if (status === '办结') return INTERNAL_DISPATCH_STEPS.length;
  if (status === '上报') return INTERNAL_DISPATCH_STEPS.indexOf('办结');
  const index = INTERNAL_DISPATCH_STEPS.indexOf(status as (typeof INTERNAL_DISPATCH_STEPS)[number]);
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
  if (isInternalTicket.value) {
    const status = dispatchStatus.value;
    return (
      status === '上报' &&
      Boolean(String(ticket.value?.reportSummary || ticket.value?.handleResult || '').trim()) &&
      (Boolean(ticket.value?.arrivalAt) || Boolean(ticket.value?.skipArrival))
    );
  }
  if (!isFormal.value) return true;
  return hasReachedReport.value;
});
const canInternalSign = computed(
  () => canOperateInternal.value && isInternalTicket.value && isTicketActive.value && dispatchStatus.value === '待签收'
);
/** 首次派工：仅「已签收」 */
const canInternalDispatchFirst = computed(
  () => canOperateInternal.value && isInternalTicket.value && isTicketActive.value && dispatchStatus.value === '已签收'
);
/** 已派工后允许改责任人，文案用「改派」，避免误以为未派工 */
const canInternalRedispatch = computed(
  () => canOperateInternal.value && isInternalTicket.value && isTicketActive.value && dispatchStatus.value === '派工'
);
/** 办理按钮只跟当前节点：当前节点完成后，只露出下一步 */
const canInternalArrive = computed(
  () => canOperateInternal.value && isInternalTicket.value && isTicketActive.value && dispatchStatus.value === '派工'
);
const canInternalProcess = computed(
  () => canOperateInternal.value && isInternalTicket.value && isTicketActive.value && dispatchStatus.value === '进场'
);
const canInternalComplete = computed(
  () => canOperateInternal.value && isInternalTicket.value && isTicketActive.value && dispatchStatus.value === '处理中'
);
const canInternalReport = computed(
  () => canOperateInternal.value && isInternalTicket.value && isTicketActive.value && dispatchStatus.value === '处理完毕'
);
const canInternalClose = computed(() => canCloseInternal.value && isInternalTicket.value && canResolve.value);
const internalNodeBusy = ref(false);
const dispatchDialogVisible = ref(false);
const dispatchHandlerIds = ref<string[]>([]);
const dispatchHandlerPreviews = ref<UserVO[]>([]);
const dispatchResponsiblePhone = ref('');
const dispatchExpectedArrivalAt = ref('');
const dispatchSkipArrival = ref(false);
const dispatchUserSelectRef = ref<InstanceType<typeof UserSelect>>();
const arriveDialogVisible = ref(false);
const arriveAt = ref('');
const arriveNote = ref('');
const arriveSkipArrival = ref(false);
const arriveImageIds = ref('');
const arriveFileIds = ref('');
const followDialogVisible = ref(false);
const followContent = ref('');
const followImageIds = ref('');
const followFileIds = ref('');
const processDialogVisible = ref(false);
const processDialogMode = ref<'PROCESS' | 'COMPLETE' | 'REPORT'>('PROCESS');
const processEventCause = ref('');
const processHandleMeasure = ref('');
const processHandleResult = ref('');
const processCompleteNote = ref('');
const processReportSummary = ref('');
const processImageIds = ref('');
const processFileIds = ref('');
const reportSkipArrival = ref(false);
const waterStatusLoading = ref(false);
const visitBusy = ref<'MANUAL' | 'AI' | false>(false);
/** 认领人可写；未认领时进页会自动认领；他人占用则只读 */
const canWriteClaim = computed(() => {
  if (isInternalTicket.value && !canOperateInternal.value) return false;
  if (!ticket.value?.claimUserId) return true;
  return ticket.value.claimedByMe === true;
});
/** 坐席部门办结/催办不占用转办部门办理认领 */
const canWriteAgent = computed(() => isInternalTicket.value && canCloseInternal.value);
const claimHint = computed(() => {
  if (isInternalTicket.value && !canAccessInternal.value) return '只读查看';
  if (!ticket.value?.claimUserId) return '';
  if (ticket.value.claimedByMe) return `我已认领`;
  return `${ticket.value.claimUserName || '其他坐席'} 正在处理`;
});
const claimReadonlyTip = computed(() => {
  if (isInternalTicket.value && !canAccessInternal.value) {
    return '内部工单由转办部门办理、坐席部门办结，您当前为只读查看';
  }
  if (isInternalTicket.value && canCloseInternal.value && !canOperateInternal.value) {
    return '转办部门正在办理，坐席部门可催办、回访和办结';
  }
  return ticket.value?.claimUserName
    ? `工单已被「${ticket.value.claimUserName}」认领，您当前为只读`
    : '工单已被其他坐席认领，您当前为只读';
});
const showClaimReadonlyBanner = computed(() => {
  if (isInternalTicket.value && !canAccessInternal.value) return true;
  if (isInternalTicket.value && canCloseInternal.value && !canOperateInternal.value) return true;
  return !!ticket.value?.claimUserId && !canWriteClaim.value && canOperateInternal.value;
});
/** 正式单上报后才可回访/满意度；简易不限制。正式办结后仅允许补登/查看，不可新建分流 */
const canVisitOrSatisfaction = computed(() => {
  if (isInternalTicket.value) {
    if (!canWriteAgent.value) return false;
  } else if (!canWriteClaim.value) {
    return false;
  }
  if (isInternalTicket.value) {
    return (
      dispatchStatus.value === '办结' ||
      dispatchStatus.value === '上报' ||
      dispatchStatus.value === '处理完毕' ||
      dispatchStatus.value === '处理中'
    );
  }
  if (!isFormal.value) return true;
  return hasReachedReport.value;
});
/** 正式单（含内部）：办结前可新建/切换回访分流；办结后只补结果 */
const canStartFormalVisit = computed(
  () =>
    isFormal.value &&
    isTicketActive.value &&
    canVisitOrSatisfaction.value &&
    !(isSecondaryFormal.value && isNotPushed.value)
);
/** 顶部回访区：二级已推送，或内部正式单；办结后仅在有回访计划时保留补登/查看 */
const showVisitOps = computed(() => {
  const base =
    (isSecondaryFormal.value && !isNotPushed.value) || (isInternalTicket.value && isFormal.value);
  if (!base) return false;
  if (ticketResolved.value && isFormal.value) return hasVisitPlan.value;
  return true;
});
/** 办结/终止后不再展示跟进催办等办理按钮 */
const showProcessOps = computed(
  () => isTicketActive.value && (!isInternalTicket.value || canOperateInternal.value || canCloseInternal.value)
);
/** 已终止可重新派发（内部重开待签收；二级清空外业号后可再推） */
const canRedispatch = computed(() => {
  if (!ticket.value) return false;
  if (isInternalTicket.value) {
    if (!canWriteAgent.value) return false;
  } else if (!canWriteClaim.value) {
    return false;
  }
  if (dispatchStatus.value === '终止') return true;
  if (ticket.value.terminatedFlag === '是') return true;
  if (ticket.value.ticketStatus === 'CLOSED' && (dispatchStatus.value === '终止' || ticket.value.currentNodeName === '终止')) {
    return true;
  }
  return false;
});
const headTitle = computed(() => {
  if (!ticket.value) return '工单处理';
  const parts = [ticket.value.bizCategoryLabel || ticket.value.bizCategory, ticket.value.bizTopicLabel || ticket.value.bizTopic].filter(Boolean);
  return parts.length ? parts.join(' / ') : '工单处理';
});
const handlerNameList = computed(() =>
  String(ticket.value?.internalHandlerName || '')
    .split(/[、,，;/|]+/)
    .map((s) => s.trim())
    .filter(Boolean)
);
const handlerChipFull = computed(() => {
  const names = handlerNameList.value;
  const phone = String(ticket.value?.responsiblePhone || '').trim();
  const text = names.length === 1 ? formatNamePhone(names[0], phone) : names.join('、');
  return names.length ? `责任人 ${text}` : '';
});
const handlerChipTruncated = computed(() => handlerNameList.value.length > 1);
const handlerChipNamePart = computed(() => {
  const names = handlerNameList.value;
  if (!names.length) return '';
  if (names.length === 1) return formatNamePhone(names[0], ticket.value?.responsiblePhone);
  return `${names[0]} 等${names.length}人`;
});
/** 左侧强调条固定主题蓝，紧急色只落在紧急芯片上，避免整栏发黄发脏 */
const bannerAccentStyle = computed(() => ({
  '--banner-accent': 'var(--el-color-primary)'
}));
const dispatchPillTone = computed(() => {
  const status = dispatchStatus.value;
  if (status === '办结') return 'ok';
  if (status === '终止' || status === '已驳回') return 'danger';
  if (status === '未推送' || status === '待签收' || status === '上报') {
    return 'warn';
  }
  if (status === '—' || !status) return 'muted';
  return 'info';
});
const opsDisabled = computed(() => {
  if (!isTicketActive.value) return true;
  if (isInternalTicket.value && canCloseInternal.value && !canOperateInternal.value) return false;
  return !canWriteClaim.value;
});
const canSecondarySync = computed(() => {
  if (!isTicketActive.value || !isSecondaryFormal.value) return false;
  const status = dispatchStatus.value;
  if (status === '未推送' || status === '—' || status === '办结' || status === '终止') return false;
  return Boolean(ticket.value?.externalTicketNo);
});
/** 内部正式单：催办/重发/终止仅本系统落库 */
const canInternalSecondaryOps = computed(() => {
  if (!isInternalTicket.value || !isFormal.value || !isTicketActive.value || !canWriteAgent.value) return false;
  const status = dispatchStatus.value;
  return status !== '办结' && status !== '终止';
});
const canUrgeOrResend = computed(() => isInternalTicket.value && canInternalSecondaryOps.value);
const canEditInternalTicket = computed(() => isInternalTicket.value && canInternalSecondaryOps.value);
const canTerminate = computed(() =>
  isInternalTicket.value ? canInternalSecondaryOps.value : canSecondarySync.value
);
const showSecondaryOps = computed(
  () => (isSecondaryFormal.value && !isNotPushed.value) || canInternalSecondaryOps.value
);
const isNotPushed = computed(() => isSecondaryFormal.value && dispatchStatus.value === '未推送');
const secondaryOpsHint = computed(() => {
  if (isInternalTicket.value) {
    return canInternalSecondaryOps.value ? '' : '内部工单已结束，不可催办/重发/终止';
  }
  if (dispatchStatus.value === '未推送') return '尚未推送二级，无法终止';
  if (!canSecondarySync.value) return '当前节点不可终止';
  return '填错请终止后重发';
});

const ticketStatusTone = (status?: string) => {
  if (status === 'OPEN') return 'warn';
  if (status === 'PROCESSING') return 'info';
  if (status === 'RESOLVED') return 'ok';
  return 'muted';
};
const urgencyChipStyle = (row: TicketVO) => {
  const color = row.urgencyColor || '#909399';
  return {
    color,
    borderColor: color,
    backgroundColor: `${color}18`
  };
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
    // 活跃工单进处理页自动认领（无人则占用，已占用则只读）
    const active = data && !['RESOLVED', 'CLOSED'].includes(String(data.ticketStatus || ''));
    const canClaim =
      active &&
      canOperateInternalTicket({
        handlePath: data?.handlePath,
        assignDeptName: data?.assignDeptName,
        assignDeptCode: data?.assignDeptCode,
        createDept: data?.createDept,
        createBy: data?.createBy,
        roles: userStore.roles,
        deptId: userStore.deptId,
        deptName: userStore.deptName,
        userId: userStore.userId
      });
    if (canClaim) {
      try {
        const claimed = (await claimTicket(ticketId.value)).data;
        ticket.value = claimed;
        liveDispatchStatus.value = claimed?.dispatchStatus ?? liveDispatchStatus.value;
      } catch {
        // 认领失败不阻断查看
      }
    }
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

/** 催办/重发/终止等操作后：同步顶栏；内部重发后关办理页（当前人可能已非目标部门） */
const onProcessDone = async (payload?: { ticket?: TicketVO; action?: string }) => {
  const data = payload?.ticket;
  const action = payload?.action;
  if (data) {
    ticket.value = data;
    liveDispatchStatus.value = data.dispatchStatus || data.currentNodeName || liveDispatchStatus.value;
    syncTabTitle();
  }
  if (action === 'RESEND' && isInternalTicket.value) {
    ElMessage.success('已重发，返回列表由目标部门签收');
    goBack();
    return;
  }
  await loadTicketMeta();
};

const reload = async () => {
  await Promise.all([loadTicketMeta(), detailRef.value?.reload()]);
};

const pdfExporting = ref(false);
const exportPdf = async () => {
  if (!ticketId.value || pdfExporting.value) return;
  pdfExporting.value = true;
  try {
    const blob = (await exportTicketPdf(ticketId.value)) as unknown as Blob;
    // 后端失败时仍可能以 JSON blob 返回，直接另存会变成“文档已损坏”
    if (!(blob instanceof Blob) || blob.type.includes('json') || blob.size < 100) {
      let message = 'PDF 导出失败';
      try {
        const text = blob instanceof Blob ? await blob.text() : '';
        const parsed = text ? JSON.parse(text) : null;
        if (parsed?.msg) message = String(parsed.msg);
      } catch {
        // ignore parse error
      }
      throw new Error(message);
    }
    const head = await blob.slice(0, 5).text();
    if (!head.startsWith('%PDF')) {
      throw new Error('导出内容不是有效 PDF，请查看后端日志');
    }
    const name = `工单_${ticket.value?.ticketNo || ticketId.value}.pdf`;
    FileSaver.saveAs(blob, name);
    ElMessage.success('PDF 已导出');
  } catch (error: any) {
    ElMessage.error(error?.message || 'PDF 导出失败');
  } finally {
    pdfExporting.value = false;
  }
};

const dispatchSubmitting = ref(false);
const pushDialogVisible = ref(false);
const pushIssueText = ref('');
const pushDeptLabel = computed(() => {
  const current = ticket.value;
  if (!current) return '未指定';
  return current.assignDeptName || current.suggestedDeptName || '未指定';
});
const pushDeptIsSuggested = computed(() => {
  const current = ticket.value;
  return !!current && !current.assignDeptName && !!current.suggestedDeptName;
});

const closeInternalDialogs = () => {
  dispatchDialogVisible.value = false;
  arriveDialogVisible.value = false;
  processDialogVisible.value = false;
  followDialogVisible.value = false;
};

const applyInternalNodeResult = async (data: TicketVO) => {
  ticket.value = data;
  liveDispatchStatus.value = data?.dispatchStatus || data?.currentNodeName;
  ElMessage.success('节点已更新');
  try {
    await detailRef.value?.reload?.();
  } catch {
    // 节点已保存，详情刷新失败不影响关窗
  }
};

const runInternalNode = async (action: TicketInternalNodeAction, payload: Partial<TicketInternalNodeForm> = {}) => {
  const agentAction = action === 'CLOSE' || action === 'FOLLOW';
  const writable = agentAction && canCloseInternal.value ? true : canWriteClaim.value;
  if (!ticket.value || internalNodeBusy.value || !writable) return;
  if (action === 'CLOSE') {
    openInternalCloseDialog();
    return;
  }
  internalNodeBusy.value = true;
  try {
    const { data } = await advanceTicketInternalNode(ticket.value.id, { action, ...payload });
    closeInternalDialogs();
    await applyInternalNodeResult(data);
  } catch (error: any) {
    ElMessage.error(error?.message || '节点推进失败');
  } finally {
    internalNodeBusy.value = false;
  }
};

const openInternalCloseDialog = () => {
  if (!ticket.value) return;
  Object.assign(closeForm, defaultCloseForm());
  if (ticket.value.skipArrival) {
    closeForm.arrivalOnTime = '无需进场';
  } else if (ticket.value.arrivalOnTime) {
    closeForm.arrivalOnTime = ticket.value.arrivalOnTime;
  }
  const visitSat = String(ticket.value.aiSatisfaction || '').trim();
  if (visitSat) closeForm.satisfaction = visitSat;
  const visitOpinion = String(ticket.value.aiCustomerOpinion || '').trim();
  if (visitOpinion) closeForm.userOpinion = visitOpinion;
  fillCloseLockedFlags();
  closeDialogVisible.value = true;
};

const parseTicketTime = (value?: string) => {
  const text = String(value || '').trim();
  if (!text) return NaN;
  const ts = Date.parse(text.replace('T', ' '));
  return Number.isNaN(ts) ? Date.parse(text) : ts;
};

const reportSignDurationMs = (ticket?: TicketVO | null) => {
  if (!ticket) return null;
  const start = parseTicketTime(ticket.signTime);
  const end = parseTicketTime(ticket.reportTime);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return null;
  return end - start;
};

const formatDurationMs = (ms: number) => {
  const totalMinutes = Math.max(0, Math.round(ms / 60000));
  const hours = Math.floor(totalMinutes / 60);
  const rest = totalMinutes % 60;
  if (hours <= 0) return `${rest}分钟`;
  return rest ? `${hours}小时${rest}分钟` : `${hours}小时`;
};

const workHoursLimitMs = (workHours?: number | null) => {
  const hours = Number(workHours);
  if (!Number.isFinite(hours) || hours < 0) return null;
  return hours * 3600000;
};

const inferCloseOvertime = (ticket?: TicketVO | null, workHours?: number | null) => {
  const elapsed = reportSignDurationMs(ticket);
  const limit = workHoursLimitMs(workHours);
  if (elapsed == null || limit == null) return '未超时';
  return elapsed > limit ? '超时' : '未超时';
};

const fillCloseLockedFlags = () => {
  const current = ticket.value;
  closeForm.resent = current?.resentFlag === '是' ? '是' : '否';
  closeForm.terminated = current?.terminatedFlag === '是' ? '是' : '否';
  closeForm.overtime = inferCloseOvertime(current, closeForm.workHours);
};

const closeOvertimeHint = computed(() => {
  const current = ticket.value;
  if (!current) return '';
  const elapsed = reportSignDurationMs(current);
  const hours = Number(closeForm.workHours);
  if (elapsed == null) return '缺少签收时间或上报时间，超时记为未超时。';
  if (!Number.isFinite(hours) || hours < 0) return `上报减签收 ${formatDurationMs(elapsed)}。`;
  const result = elapsed > hours * 3600000 ? '超时' : '未超时';
  return `上报减签收 ${formatDurationMs(elapsed)}，工时 ${hours} 小时，记为${result}。`;
});

const mergeOssIds = (...parts: Array<string | undefined>) =>
  parts
    .flatMap((s) =>
      String(s || '')
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean)
    )
    .filter((id, idx, arr) => arr.indexOf(id) === idx)
    .join(',');

const openDispatchDialog = () => {
  if (!ticket.value || !canWriteClaim.value) return;
  const names = String(ticket.value.internalHandlerName || '')
    .split(/[,，、]/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (ticket.value.internalHandlerId || names.length) {
    dispatchHandlerIds.value = ticket.value.internalHandlerId ? [String(ticket.value.internalHandlerId)] : [];
    dispatchHandlerPreviews.value = names.length
      ? names.map(
          (name, idx) =>
            ({
              userId: idx === 0 ? ticket.value?.internalHandlerId || name : name,
              userName: name,
              nickName: name,
              phonenumber: idx === 0 ? String(ticket.value?.responsiblePhone || '') : ''
            }) as UserVO
        )
      : [
          {
            userId: ticket.value.internalHandlerId || '',
            userName: String(ticket.value.internalHandlerName || ''),
            nickName: String(ticket.value.internalHandlerName || ''),
            phonenumber: String(ticket.value.responsiblePhone || '')
          } as UserVO
        ];
  } else {
    dispatchHandlerIds.value = [];
    dispatchHandlerPreviews.value = [];
  }
  dispatchResponsiblePhone.value = String(ticket.value.responsiblePhone || '');
  dispatchSkipArrival.value = Boolean(ticket.value.skipArrival);
  const expected = String(ticket.value.expectedArrivalAt || '').trim();
  dispatchExpectedArrivalAt.value = expected ? expected.replace('T', ' ').slice(0, 19) : '';
  dispatchDialogVisible.value = true;
};

const openDispatchUserSelect = () => {
  dispatchUserSelectRef.value?.open();
};

const onDispatchUserPicked = (users: UserVO[]) => {
  if (!users?.length) {
    ElMessage.warning('请选择责任人');
    return;
  }
  dispatchHandlerPreviews.value = users;
  dispatchHandlerIds.value = users.map((u) => String(u.userId));
  const phones = users.map((u) => String(u.phonenumber || '').trim()).filter(Boolean);
  if (phones.length) {
    dispatchResponsiblePhone.value = phones.join(',');
  }
};

const clearDispatchHandler = () => {
  dispatchHandlerIds.value = [];
  dispatchHandlerPreviews.value = [];
};

const removeDispatchHandler = (user: UserVO) => {
  dispatchHandlerPreviews.value = dispatchHandlerPreviews.value.filter(
    (item) => String(item.userId) !== String(user.userId)
  );
  dispatchHandlerIds.value = dispatchHandlerPreviews.value.map((item) => String(item.userId));
  const phones = dispatchHandlerPreviews.value
    .map((item) => String(item.phonenumber || '').trim())
    .filter(Boolean);
  dispatchResponsiblePhone.value = phones.join(',');
};

const confirmInternalDispatch = async () => {
  if (!dispatchHandlerPreviews.value.length) {
    ElMessage.warning('请选择责任人');
    return;
  }
  const phone = dispatchResponsiblePhone.value.trim();
  if (!phone) {
    ElMessage.warning('请填写联系电话');
    return;
  }
  const handlerUserName = dispatchHandlerPreviews.value
    .map((u) => u.nickName || u.userName || String(u.userId))
    .filter(Boolean)
    .join('、');
  await runInternalNode('DISPATCH', {
    handlerUserId: dispatchHandlerIds.value[0] || undefined,
    handlerUserName,
    responsiblePhone: phone,
    skipArrival: dispatchSkipArrival.value || undefined
  });
};

const formatArriveDefault = () => {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
};

const openArriveDialog = () => {
  if (!ticket.value || !canWriteClaim.value) return;
  const raw = String(ticket.value.arrivalAt || '').trim();
  arriveAt.value = raw ? raw.replace('T', ' ').slice(0, 19) : formatArriveDefault();
  arriveNote.value = String(ticket.value.arrivalNote || '');
  arriveSkipArrival.value = Boolean(ticket.value.skipArrival);
  arriveImageIds.value = String(ticket.value.arrivalAttachments || '');
  arriveFileIds.value = '';
  arriveDialogVisible.value = true;
};

const confirmInternalArrive = async () => {
  if (arriveSkipArrival.value) {
    await runInternalNode('ARRIVE', {
      skipArrival: true,
      arrivalNote: arriveNote.value.trim() || '无需进场',
      content: arriveNote.value.trim() || '无需进场'
    });
    return;
  }
  if (!arriveAt.value) {
    ElMessage.warning('请选择进场日期');
    return;
  }
  const note = arriveNote.value.trim();
  if (!note) {
    ElMessage.warning('请填写进场情况');
    return;
  }
  const arrivePhotos = mergeOssIds(arriveImageIds.value, arriveFileIds.value);
  if (!arrivePhotos) {
    ElMessage.warning('请上传抵达目的地照片');
    return;
  }
  await runInternalNode('ARRIVE', {
    arrivalAt: arriveAt.value,
    arrivalNote: note,
    arrivalAttachments: arrivePhotos,
    content: note
  });
};

const openInternalFollowDialog = () => {
  if (!ticket.value || !(canWriteClaim.value || canWriteAgent.value)) return;
  followContent.value = '';
  followImageIds.value = '';
  followFileIds.value = '';
  followDialogVisible.value = true;
};

const confirmInternalFollow = async () => {
  const content = followContent.value.trim();
  if (!content) {
    ElMessage.warning('请填写跟进内容');
    return;
  }
  await runInternalNode('FOLLOW', {
    content,
    followAttachments: mergeOssIds(followImageIds.value, followFileIds.value)
  });
};

const openInternalProcessDialog = (mode: 'PROCESS' | 'COMPLETE' | 'REPORT' = 'PROCESS') => {
  if (!ticket.value || !canWriteClaim.value) return;
  processDialogMode.value = mode;
  processEventCause.value = String(ticket.value.eventCause || '');
  processHandleMeasure.value = String(ticket.value.handleMeasure || '');
  processHandleResult.value = String(ticket.value.handleResult || '');
  processCompleteNote.value = String(ticket.value.completeNote || '');
  processReportSummary.value = String(ticket.value.reportSummary || '');
  processImageIds.value =
    mode === 'COMPLETE' ? String(ticket.value.completeAttachments || '') : String(ticket.value.handleAttachments || '');
  processFileIds.value = '';
  reportSkipArrival.value = Boolean(ticket.value.skipArrival);
  processDialogVisible.value = true;
};

const confirmInternalProcess = async () => {
  const action = processDialogMode.value;
  const attachments = mergeOssIds(processImageIds.value, processFileIds.value);
  if (action === 'REPORT') {
    const summary = processReportSummary.value.trim();
    if (!summary) {
      ElMessage.warning('请填写本次工单处理总结');
      return;
    }
    await runInternalNode('REPORT', {
      reportSummary: summary,
      content: summary
    });
    return;
  }
  if (action === 'COMPLETE') {
    if (!ticket.value?.skipArrival && !attachments) {
      ElMessage.warning('请上传处理完毕照片');
      return;
    }
    await runInternalNode('COMPLETE', {
      completeNote: processCompleteNote.value.trim() || undefined,
      completeAttachments: attachments,
      content: processCompleteNote.value.trim() || '处理完毕'
    });
    return;
  }
  const result = processHandleResult.value.trim();
  if (!result) {
    ElMessage.warning('请填写处理情况');
    return;
  }
  if (!ticket.value?.skipArrival && !attachments) {
    ElMessage.warning('请上传处理中工作照片');
    return;
  }
  await runInternalNode('PROCESS', {
    handleResult: result,
    handleAttachments: attachments,
    content: result
  });
};

const submitDispatch = () => {
  const current = ticket.value;
  if (!current || dispatchSubmitting.value) return;
  if (isInternalTicket.value) {
    ElMessage.warning('内部工单不可推送二级，请按内部环节办理');
    return;
  }
  if (!current.assignDeptName && !current.suggestedDeptName) {
    ElMessage.warning('请先确认或选择转办部门，再推送二级部门');
    return;
  }
  pushIssueText.value = String(current.callReason || '').trim();
  pushDialogVisible.value = true;
};

const confirmPushDispatch = async () => {
  const current = ticket.value;
  if (!current || dispatchSubmitting.value) return;
  const issue = pushIssueText.value.trim();
  if (!issue) {
    ElMessage.warning('请填写工单内容');
    return;
  }
  dispatchSubmitting.value = true;
  try {
    const result = await pushWaterSecondaryTicket({
      ticketNo: current.ticketNo,
      callerNumber: current.callerNumber || '',
      accountNo: current.accountNo,
      issueDescription: issue,
      urgency: current.urgencyName || '普通',
      pushedAt: ''
    });
    if (!result.accepted || !result.externalTicketNo) {
      ElMessage.info(secondaryPushFriendlyMessage(result.message));
      return;
    }
    ElMessage.success('已推送二级部门并收到回执');
    pushDialogVisible.value = false;
    await reload();
  } catch (error: any) {
    ElMessage.info(secondaryPushFriendlyMessage(error));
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
  if (edit && !(isInternalTicket.value ? canWriteAgent.value : canWriteClaim.value)) {
    ElMessage.warning(claimReadonlyTip.value);
    return;
  }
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
  if (!(isInternalTicket.value ? canWriteAgent.value : canWriteClaim.value)) {
    ElMessage.warning(claimReadonlyTip.value);
    return;
  }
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

/** 已标记人工回访时再次外呼（不改回访方式） */
const dialManualVisit = async () => {
  if (!ticket.value?.id || visitBusy.value) return;
  if (!(isInternalTicket.value ? canWriteAgent.value : canWriteClaim.value)) {
    ElMessage.warning(claimReadonlyTip.value);
    return;
  }
  const visitPhone = resolveTicketVisitPhone(ticket.value);
  if (!visitPhone) {
    ElMessage.warning('工单缺少可外呼的联系电话，请先核对来电号码/联系电话');
    return;
  }
  try {
    await ElMessageBox.confirm(`用当前坐席话机拨打 ${visitPhone}？通话结束后请登记回访结果。`, '人工回访外呼', {
      type: 'warning',
      confirmButtonText: '外呼',
      cancelButtonText: '取消',
      distinguishCancelAndClose: true
    });
  } catch {
    return;
  }
  visitBusy.value = 'MANUAL';
  try {
    agentDialBus.emit({
      destination: visitPhone,
      customerId: ticket.value.customerId,
      source: 'TICKET_MANUAL_VISIT'
    });
    ElMessage.success(`已发起外呼 ${visitPhone}，通话结束后请登记回访结果`);
  } finally {
    visitBusy.value = false;
  }
};

const startVisit = async (mode: 'MANUAL' | 'AI') => {
  if (!ticket.value?.id || !canVisitOrSatisfaction.value || visitBusy.value) return;
  if (!(isInternalTicket.value ? canWriteAgent.value : canWriteClaim.value)) {
    ElMessage.warning(claimReadonlyTip.value);
    return;
  }
  // 正式单办结后不允许再新建/切换回访分流
  if (isFormal.value && ticketResolved.value) {
    ElMessage.warning('正式工单应在办结前完成回访，办结后仅可查看或补登结果');
    return;
  }
  const isManual = mode === 'MANUAL';
  const visitPhone = isManual ? resolveTicketVisitPhone(ticket.value) : '';
  if (isManual && !visitPhone) {
    ElMessage.warning('工单缺少可外呼的联系电话，请先核对来电号码/联系电话');
    return;
  }
  const switching = hasVisitPlan.value && currentVisitMode.value !== mode;
  const title = switching ? (isManual ? '改为人工回访' : '改为智能体回访') : isManual ? '确认人工回访' : '确认智能体回访';
  const message = switching
    ? isManual
      ? `当前为「${visitModeLabel(currentVisitMode.value)}」，确认改为「人工回访」并用本机话机拨打 ${visitPhone}？`
      : `当前为「${visitModeLabel(currentVisitMode.value)}」，确认改为「${visitModeLabel(mode)}」？`
    : isManual
      ? `将本工单标记为「人工回访」，并用当前坐席话机拨打 ${visitPhone}。通话结束后请登记回访结果。是否继续？`
      : '将本工单标记为「智能体回访」，并自动取号加入外呼队列。回访完成后再办结。是否继续？';
  try {
    await ElMessageBox.confirm(message, title, {
      type: 'warning',
      confirmButtonText: isManual ? '外呼并回访' : '确定',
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
      agentDialBus.emit({
        destination: visitPhone,
        customerId: ticket.value.customerId,
        source: 'TICKET_MANUAL_VISIT'
      });
      ElMessage.success(`已发起外呼 ${visitPhone}，通话结束后请登记回访结果`);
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
  const agentAction = ['URGE', 'RESEND', 'TERMINATE', 'REDISPATCH', 'EDIT', 'VISIT', 'SATISFACTION'].includes(action);
  const writable = isInternalTicket.value && agentAction ? canWriteAgent.value : canWriteClaim.value;
  if (!writable) {
    ElMessage.warning(claimReadonlyTip.value);
    return;
  }
  if (action === 'VISIT' && !canVisitOrSatisfaction.value) return;
  if (action === 'SATISFACTION') {
    openSatisfaction(true);
    return;
  }
  if (action === 'EDIT' && !canEditInternalTicket.value) return;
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
  fillCloseLockedFlags();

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
  if (isInternalTicket.value) {
    if (!canCloseInternal.value) {
      ElMessage.warning('仅坐席部门可办结');
      return;
    }
    if (!(await assertVisitBeforeClose('办结'))) return;
    closeSubmitting.value = true;
    try {
      const { data } = await advanceTicketInternalNode(ticket.value.id, {
        action: 'CLOSE',
        workHours: closeForm.workHours,
        satisfaction: closeForm.satisfaction,
        responsibility: closeForm.responsibility,
        userOpinion: closeForm.userOpinion,
        arrivalOnTime: closeForm.arrivalOnTime,
        overtime: inferCloseOvertime(ticket.value, closeForm.workHours),
        qualified: closeForm.qualified,
        resent: ticket.value.resentFlag === '是' ? '是' : '否',
        terminated: ticket.value.terminatedFlag === '是' ? '是' : '否',
        misjudged: closeForm.misjudged,
        remark: closeForm.remark,
        skipArrival: ticket.value.skipArrival || closeForm.arrivalOnTime === '无需进场' || undefined
      });
      ticket.value = data;
      liveDispatchStatus.value = data?.dispatchStatus || data?.currentNodeName || '办结';
      closeDialogVisible.value = false;
      ElMessage.success('工单已办结');
      await detailRef.value?.reload?.();
    } catch (error: any) {
      ElMessage.error(error?.message || '办结失败');
    } finally {
      closeSubmitting.value = false;
    }
    return;
  }
  if (!(await assertVisitBeforeClose('办结'))) return;
  closeSubmitting.value = true;
  try {
    fillCloseLockedFlags();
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

watch(
  () => closeForm.workHours,
  () => {
    if (!closeDialogVisible.value || !ticket.value) return;
    closeForm.overtime = inferCloseOvertime(ticket.value, closeForm.workHours);
  }
);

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
  font-size: 12px;
  color: var(--ink);
  background:
    radial-gradient(1200px 420px at 12% -10%, color-mix(in srgb, var(--brand) 8%, transparent), transparent 60%),
    linear-gradient(180deg, #f7f9fc 0%, #f3f5f8 100%);

  /* 详情区整体略缩小一档 */
  :deep(.section-title) {
    font-size: 13px !important;
  }

  :deep(.detail-summary .el-descriptions__label),
  :deep(.detail-summary .el-descriptions__cell.is-bordered-label) {
    width: 88px !important;
    min-width: 88px !important;
    max-width: 88px !important;
    padding: 7px 10px !important;
    font-size: 12px !important;
  }

  :deep(.detail-summary .el-descriptions__content),
  :deep(.detail-summary .el-descriptions__cell.is-bordered-content) {
    padding: 7px 12px !important;
    font-size: 12px !important;
  }

  :deep(.process-log-card),
  :deep(.call-record-number),
  :deep(.timeline-title),
  :deep(.ticket-flow-block__meta strong) {
    font-size: 13px !important;
  }

  :deep(.call-record-meta dt),
  :deep(.call-record-meta dd),
  :deep(.call-record-time),
  :deep(.process-log-meta),
  :deep(.section-meta) {
    font-size: 11px !important;
  }
}

.process-banner {
  position: relative;
  overflow: hidden;
  border: 1px solid #e4e7ed;
  border-radius: 10px;
  background: #fff;
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);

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
  padding: 12px 14px 10px 16px;
}

.process-banner__identity {
  display: grid;
  gap: 6px;
  min-width: 0;
  flex: 1 1 320px;
}

.process-banner__nav {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin: 0;
}

.back-btn {
  margin-left: -4px;
  font-weight: 600;
  color: var(--brand-deep) !important;
}

.process-banner__no {
  color: var(--muted);
  font-size: 11px;
  letter-spacing: 0.03em;
  font-variant-numeric: tabular-nums;
}

.process-banner__ext {
  color: #1d4ed8;
  background: #eff6ff;
  border: 1px solid #bfdbfe;
  border-radius: 999px;
  padding: 1px 8px;
  font-size: 11px;
  letter-spacing: 0.02em;
  font-variant-numeric: tabular-nums;
}

.status-pill {
  font-style: normal;
  padding: 0 7px;
  border-radius: 999px;
  background: #f4f4f5;
  color: #606266;
  border: 1px solid #e4e7ed;
  font-size: 11px;
  font-weight: 600;
  line-height: 18px;

  &[data-tone='info'] {
    color: var(--brand-deep);
    border-color: var(--el-color-primary-light-5);
    background: var(--brand-soft);
  }

  &[data-tone='warn'] {
    color: #b88230;
    border-color: #f3d19a;
    background: #fdf6ec;
  }

  &[data-tone='ok'] {
    color: #529b2e;
    border-color: #c2e7b0;
    background: var(--ok-soft);
  }

  &[data-tone='danger'] {
    color: #c45656;
    border-color: #fbc4c4;
    background: #fef0f0;
  }

  &[data-tone='muted'] {
    color: #909399;
    border-color: #e4e7ed;
    background: #f4f4f5;
  }
}

.process-banner__title-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.process-banner__title {
  margin: 0;
  flex: 0 1 auto;
  color: var(--ink);
  font-size: 13px;
  font-weight: 700;
  line-height: 1.35;
}

.process-banner__meta {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px;
  min-width: 0;
}

.chip {
  display: inline-flex;
  align-items: center;
  height: 20px;
  padding: 0 7px;
  border: 1px solid #e4e7ed;
  border-radius: 999px;
  background: #fafafa;
  color: #606266;
  font-size: 11px;
  font-weight: 600;
  line-height: 18px;

  &[data-tone='warn'] {
    color: #b88230;
    border-color: #f3d19a;
    background: #fdf6ec;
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

  &[data-tone='muted'] {
    color: #909399;
    border-color: #e4e7ed;
    background: #f4f4f5;
  }

  &--muted {
    color: #909399;
    border-color: #ebeef5;
    background: #fff;
    font-weight: 500;
  }

  &--handler {
    gap: 5px;
    height: 22px;
    padding: 0 9px 0 7px;
    border-color: #b3d4fc;
    background: linear-gradient(180deg, #f5f9ff 0%, #eaf3ff 100%);
    color: #3b6fd9;
    font-weight: 600;
  }
}

.chip-handler__dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #3b82f6;
  box-shadow: 0 0 0 2px rgba(59, 130, 246, 0.18);
  flex-shrink: 0;
}

.chip-handler__label {
  font-style: normal;
  font-weight: 600;
  color: #5b8def;
  opacity: 0.92;
}

.chip-handler__name {
  font-weight: 700;
  color: #1d4ed8;
  letter-spacing: 0.01em;
}

.process-banner__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  justify-content: flex-end;
  padding-top: 0;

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
    --el-button-bg-color: #fdf6ec;
    --el-button-text-color: #b88230;
    --el-button-border-color: #f3d19a;
    --el-button-hover-text-color: #fff;
    --el-button-hover-bg-color: #e6a23c;
    --el-button-hover-border-color: #e6a23c;
  }
}

.claim-readonly-banner {
  padding: 8px 16px 8px 19px;
  border-top: 1px solid #ffe7ba;
  background: #fff7e6;
  color: #ad6800;
  font-size: 13px;
  line-height: 1.5;
}

.process-banner__footer {
  display: flex;
  flex-wrap: wrap;
  align-items: stretch;
  gap: 8px;
  padding: 8px 12px 10px 14px;
  border-top: 1px solid #eef0f3;
  background: linear-gradient(180deg, #fbfcfd 0%, #f6f8fa 100%);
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
  border: 1px solid #ebeef5;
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
  font-size: 11px;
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
  font-size: 11px;

  &--warn {
    color: #b45309;
  }

  &--secondary {
    margin-left: 8px;
    color: #909399;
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
  min-height: 0;
  padding: 0;
  border: none;
  border-radius: 0;
  background: transparent;
  box-shadow: none;
}

:deep(.detail-container.is-page) {
  gap: 0;
}

:deep(.detail-summary) {
  --el-descriptions-item-bordered-label-background: #f7f8fa;
}

:deep(.ticket-layout .detail-body) {
  flex-direction: column;
}

:deep(.ticket-layout .detail-left) {
  display: flex;
  flex-direction: column;
  gap: 10px;
  width: 100%;
}

:deep(.ticket-layout .detail-summary) {
  --el-descriptions-item-bordered-label-background: #f7f9fb;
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

.ticket-push-dialog.el-dialog,
.ticket-internal-dialog.el-dialog {
  border-radius: 10px;
  overflow: hidden;
  box-shadow: 0 12px 32px rgba(15, 23, 42, 0.12);

  .el-dialog__header {
    margin: 0;
    padding: 16px 20px 0;
  }

  .el-dialog__title {
    color: #1f2937;
    font-size: 16px;
    font-weight: 700;
  }

  .el-dialog__body {
    padding: 12px 20px 8px;
  }

  .el-dialog__footer {
    padding: 12px 20px 16px;
    border-top: 1px solid #eef0f3;
  }
}

.internal-dialog__head {
  strong {
    display: block;
    color: #111827;
    font-size: 16px;
    font-weight: 700;
    line-height: 1.35;
  }

  p {
    margin: 4px 0 0;
    color: #6b7280;
    font-size: 12px;
    line-height: 1.45;
  }
}

.internal-dialog__empty {
  margin: 8px 0 0;
  color: #9ca3af;
  font-size: 12px;
}

.process-op-banner {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin: 4px 0 14px;
  padding: 10px 12px;
  border-radius: 8px;
  border: 1px solid #bbf7d0;
  background: linear-gradient(180deg, #f3fdf7, #ecfdf3);
  color: #15803d;
  font-size: 12px;
  line-height: 1.55;

  &[data-tone='internal'] {
    border-color: #bbf7d0;
    background: linear-gradient(180deg, #f3fdf7, #ecfdf3);
    color: #15803d;
  }
}

.process-op-banner__tag {
  flex-shrink: 0;
  height: 20px;
  padding: 0 7px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.75);
  font-size: 11px;
  font-weight: 700;
  line-height: 20px;
  white-space: nowrap;
}

.handler-picker {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  min-height: 36px;
  padding: 8px 10px;
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  background: #fafbfc;
}

.handler-picker__body {
  display: flex;
  flex: 1;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.handler-picker__empty {
  color: #9ca3af;
  font-size: 13px;
}

.handler-picker__actions {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 4px;
  padding-top: 1px;
}

.handler-tag {
  margin: 0;

  .handler-tag__phone {
    margin-left: 4px;
    color: #9ca3af;
    font-size: 12px;
  }
}

.handler-option {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 36px;
}

.handler-option__avatar {
  display: none;
}

.handler-option__meta {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
  line-height: 1.25;

  em {
    overflow: hidden;
    color: #111827;
    font-style: normal;
    font-size: 13px;
    font-weight: 650;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  small {
    overflow: hidden;
    color: #9ca3af;
    font-size: 11px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.push-dialog__tip {
  margin: 0 0 14px;
  color: #6b7280;
  font-size: 13px;
  line-height: 1.5;
}

.push-summary {
  display: grid;
  gap: 0;
  margin: 0 0 16px;
  padding: 4px 0;
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  background: #fafafa;
}

.push-summary__item {
  display: grid;
  grid-template-columns: 88px 1fr;
  gap: 12px;
  align-items: center;
  min-height: 44px;
  padding: 10px 14px;
  border-bottom: 1px solid #eef0f3;

  &:last-child {
    border-bottom: 0;
  }

  dt {
    margin: 0;
    color: #9ca3af;
    font-size: 13px;
    font-weight: 500;
  }

  dd {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    margin: 0;
    color: #111827;
    font-size: 14px;
    font-weight: 650;
    line-height: 1.35;
    word-break: break-all;
  }
}

.push-summary__tag {
  display: inline-flex;
  align-items: center;
  height: 20px;
  padding: 0 6px;
  border-radius: 4px;
  background: #eff6ff;
  color: #2563eb;
  font-size: 11px;
  font-weight: 650;
}

.push-summary__urgency {
  display: inline-flex;
  align-items: center;
  min-height: 26px;
  padding: 0 10px;
  border: 1px solid transparent;
  border-radius: 4px;
  font-size: 13px;
  font-weight: 650;
}

.push-field {
  margin-bottom: 4px;
}

.push-field__label {
  display: block;
  margin-bottom: 8px;
  color: #374151;
  font-size: 13px;
  font-weight: 650;

  i {
    margin-right: 4px;
    color: #ef4444;
    font-style: normal;
  }
}

.push-field .el-textarea__inner {
  border-radius: 8px;
  font-size: 13px;
  line-height: 1.6;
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

.close-proxy-tip {
  margin: 6px 0 0;
  color: #b45309;
  font-size: 12px;
  line-height: 1.45;
}

.close-overtime-hint {
  margin: 6px 0 0;
  color: #64748b;
  font-size: 12px;
  line-height: 1.45;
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

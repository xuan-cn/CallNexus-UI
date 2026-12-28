<template>
  <component
    :is="isPage ? 'div' : ElDrawer"
    v-bind="shellBind"
    @update:model-value="onShellVisible"
  >
    <div
      v-loading="loading"
      class="detail-container"
      :class="{
        'customer-layout': businessType === 'CUSTOMER',
        'ticket-layout': businessType === 'TICKET',
        'assist-active': activeTab === 'assist' && businessCallId,
        'is-page': isPage
      }"
    >
      <!-- 办理环节：整页模式由处理页横幅展示，此处仅弹层保留 -->
      <div v-if="businessType === 'TICKET' && !isPage" class="ticket-flow-block">
        <div class="ticket-flow-block__row">
          <div class="ticket-flow-block__meta">
            <strong>办理环节</strong>
            <el-tag
              v-if="isFormalTicket"
              size="small"
              effect="plain"
              round
              :type="dispatchStatusTagType(currentDispatchStatus)"
            >{{ currentDispatchStatus }}</el-tag>
            <span v-else class="ticket-flow-block__hint">简易 / 反馈单不走二级环节</span>
          </div>
          <div class="ticket-flow-block__tools">
            <el-button link type="primary" :loading="waterStatusLoading" @click="refreshWaterStatus">刷新</el-button>
          </div>
        </div>

        <template v-if="isInternalTicket">
          <div v-if="currentDispatchStatus === '终止'" class="flow-note flow-note--warn">已终止</div>
          <ol v-else class="flow-strip" aria-label="内部办理环节">
            <li
              v-for="(item, index) in INTERNAL_DISPATCH_STEPS"
              :key="item"
              class="flow-strip__item"
              :class="{
                'is-done': index < internalStepActive,
                'is-current': index === internalStepActive && currentDispatchStatus !== '办结',
                'is-finished': currentDispatchStatus === '办结' && index === INTERNAL_DISPATCH_STEPS.length - 1
              }"
            >
              <span class="flow-strip__dot" />
              <span class="flow-strip__label">{{ item }}</span>
            </li>
          </ol>
        </template>
        <div v-else-if="isSecondaryFormalTicket && currentDispatchStatus === '终止'" class="flow-note flow-note--warn">已终止</div>
        <div v-else-if="isSecondaryFormalTicket && currentDispatchStatus === '未推送'" class="flow-note">
          尚未推送，推送后从「待签收」开始
          <el-button
            v-if="ticketDetail?.ticketNo && ticketDetail?.ticketStatus === 'OPEN'"
            v-hasPermi="['callcenter:ticket:create']"
            link
            type="primary"
            :loading="pushBusy"
            @click="pushToThirdParty"
          >推送二级部门</el-button>
        </div>
        <ol v-else-if="isSecondaryFormalTicket" class="flow-strip" aria-label="办理环节">
          <li
            v-for="(item, index) in WATER_DISPATCH_STEPS"
            :key="item"
            class="flow-strip__item"
            :class="{
              'is-done': index < dispatchStepActive,
              'is-current': index === dispatchStepActive && currentDispatchStatus !== '办结',
              'is-finished': currentDispatchStatus === '办结' && index === WATER_DISPATCH_STEPS.length - 1
            }"
          >
            <span class="flow-strip__dot" />
            <span class="flow-strip__label">{{ item }}</span>
          </li>
        </ol>

        <div v-if="!isPage && (canProcessTicket || canRedispatchFormal || (isFormalTicket && hasVisitPlan))" class="ticket-action-bar">
          <template v-if="canProcessTicket && (canOperateInternalTicketFlag || canCloseInternalTicketFlag)">
          <span class="ticket-action-bar__label">办理操作</span>
            <el-button
              v-if="isInternalTicket"
              size="small"
              :disabled="processBusy"
              @click="openProcessDialog('FOLLOW')"
            >跟进</el-button>
            <el-button
              v-if="canEditInternalTicket"
              size="small"
              :disabled="processBusy"
              @click="openProcessDialog('EDIT')"
            >编辑</el-button>
            <template v-if="isInternalTicket && showSecondaryOps && canCloseInternalTicketFlag">
              <el-tooltip :disabled="canUrgeOrResend" :content="secondaryOpsDisabledHint" placement="top">
                <span class="ticket-action-bar__wrap">
          <el-button size="small" :disabled="processBusy || !canUrgeOrResend" @click="openProcessDialog('URGE')">催办</el-button>
                </span>
              </el-tooltip>
              <el-tooltip :disabled="canUrgeOrResend" :content="secondaryOpsDisabledHint" placement="top">
                <span class="ticket-action-bar__wrap">
          <el-button size="small" :disabled="processBusy || !canUrgeOrResend" @click="openProcessDialog('RESEND')">重发</el-button>
                </span>
              </el-tooltip>
              <el-tooltip :disabled="canTerminateFormal" :content="secondaryOpsDisabledHint" placement="top">
                <span class="ticket-action-bar__wrap">
                  <el-button
                    size="small"
                    type="danger"
                    plain
                    :disabled="processBusy || !canTerminateFormal"
                    @click="openProcessDialog('TERMINATE')"
                  >终止</el-button>
                </span>
              </el-tooltip>
            </template>
            <el-tooltip
              v-else-if="isSecondaryFormalTicket"
              :disabled="canTerminateFormal"
              :content="secondaryOpsDisabledHint"
              placement="top"
            >
              <span class="ticket-action-bar__wrap">
                <el-button
                  size="small"
                  type="danger"
                  plain
                  :disabled="processBusy || !canTerminateFormal"
                  @click="openProcessDialog('TERMINATE')"
                >终止</el-button>
              </span>
            </el-tooltip>
          </template>
          <el-button
            v-if="canRedispatchFormal"
            size="small"
            type="warning"
            :disabled="processBusy"
            @click="openProcessDialog('REDISPATCH')"
          >{{ isInternalTicket ? '重新派发' : '重发' }}</el-button>
          <el-tooltip
            :disabled="canVisitOrSatisfaction || ticketResolved"
            :content="
              isInternalTicket
                ? '内部单到达回访触发节点后，按策略自动分流人工/智能体'
                : '二级报到「上报」后方可回访/登记满意度'
            "
            placement="top"
          >
            <span class="ticket-action-bar__visit">
              <!-- 已办结正式单：仅查看/补登 -->
              <template v-if="ticketResolved && isFormalTicket">
                <el-button
                  v-if="hasVisitPlan"
                  size="small"
                  link
                  type="primary"
                  :disabled="processBusy"
                  @click="openVisitRecords"
                >查看回访</el-button>
                <el-button
                  v-if="hasVisitPlan && !visitDone && canCloseInternalTicketFlag"
                  size="small"
                  type="primary"
                  :disabled="processBusy"
                  @click="openProcessDialog('SATISFACTION', { edit: true })"
                >登记结果</el-button>
                <el-button
                  v-else-if="hasVisitPlan && visitDone && canCloseInternalTicketFlag"
                  size="small"
                  :disabled="processBusy"
                  @click="openProcessDialog('SATISFACTION', { edit: true })"
                >补结果</el-button>
              </template>
              <!-- 简易单只看回访进度，不切换人工/智能体 -->
              <template v-else-if="!isFormalTicket">
                <el-button
                  v-if="hasVisitPlan"
                  size="small"
                  link
                  type="primary"
                  :disabled="processBusy"
                  @click="openVisitRecords"
                >查看回访</el-button>
                <el-tag v-if="visitInFlight" size="small" effect="light" type="warning">回访进行中</el-tag>
                <el-button
                  v-else-if="hasVisitPlan && visitFailed && !isManualVisit"
                  size="small"
                  type="primary"
                  :disabled="processBusy || !canVisitOrSatisfaction"
                  @click="continueAiVisit"
                >继续回访</el-button>
                <el-button
                  v-else-if="!hasVisitPlan && ticketResolved"
                  size="small"
                  type="primary"
                  :disabled="processBusy"
                  @click="continueAiVisit"
                >登记自动回访</el-button>
                <span v-else-if="!hasVisitPlan" class="ticket-flow-block__hint">未开启自动回访</span>
              </template>
              <template v-else-if="!hasVisitPlan">
                <el-button size="small" :disabled="processBusy || !canVisitOrSatisfaction" @click="applyVisitMode('MANUAL')">人工回访</el-button>
                <el-button size="small" :disabled="processBusy || !canVisitOrSatisfaction" @click="applyVisitMode('AI')">智能体回访</el-button>
              </template>
              <template v-else-if="visitFailed">
                <el-button size="small" link type="primary" :disabled="processBusy" @click="openVisitRecords">查看回访</el-button>
                <el-button
                  v-if="isManualVisit"
                  size="small"
                  type="primary"
                  :disabled="processBusy || !canVisitOrSatisfaction"
                  @click="openProcessDialog('SATISFACTION', { edit: true })"
                >登记结果</el-button>
                <el-button
                  v-else
                  size="small"
                  type="primary"
                  :disabled="processBusy || !canVisitOrSatisfaction"
                  @click="continueAiVisit"
                >继续回访</el-button>
                <el-button
                  v-if="isManualVisit"
                  size="small"
                  :disabled="processBusy || !canVisitOrSatisfaction"
                  @click="applyVisitMode('AI')"
                >改智能体</el-button>
                <el-button
                  v-else
                  size="small"
                  :disabled="processBusy || !canVisitOrSatisfaction"
                  @click="applyVisitMode('MANUAL')"
                >改人工</el-button>
              </template>
              <template v-else-if="visitDone">
                <el-button size="small" link type="primary" :disabled="processBusy" @click="openVisitRecords">查看回访</el-button>
                <el-button size="small" :disabled="processBusy || !canVisitOrSatisfaction" @click="openProcessDialog('SATISFACTION', { edit: true })">补结果</el-button>
              </template>
              <template v-else-if="isManualVisit">
                <el-button size="small" type="primary" :disabled="processBusy || !canVisitOrSatisfaction" @click="openProcessDialog('SATISFACTION', { edit: true })">登记结果</el-button>
                <el-button size="small" :disabled="processBusy || !canVisitOrSatisfaction" @click="applyVisitMode('AI')">改智能体</el-button>
              </template>
              <template v-else>
                <el-tag v-if="visitInFlight" size="small" effect="light" type="warning">回访进行中</el-tag>
                <el-button
                  v-else
                  size="small"
                  type="primary"
                  :disabled="processBusy || !canVisitOrSatisfaction"
                  @click="continueAiVisit"
                >继续回访</el-button>
                <el-button size="small" :disabled="processBusy || !canVisitOrSatisfaction" @click="applyVisitMode('MANUAL')">改人工</el-button>
              </template>
            </span>
          </el-tooltip>
        </div>
      </div>

      <div class="detail-body">
      <div class="detail-left">
        <div v-if="businessType === 'CUSTOMER' && customerDetail" class="customer-hero">
          <div class="customer-avatar">{{ (customerDetail.customerName || '客').slice(0, 1) }}</div>
          <div class="customer-hero-copy">
            <strong>{{ customerDetail.customerName || '未命名客户' }}</strong>
            <small>{{ customerDetail.primaryPhone || '暂无主号码' }}</small>
          </div>
          <el-tag v-if="customerDetail.customerType" effect="plain" round>{{ customerDetail.customerType }}</el-tag>
          <RecentCallerTags :phone="customerDetail.primaryPhone" show-summary />
        </div>
        <!-- 客户：元数据 + 自定义字段同一张表 -->
        <el-descriptions v-if="businessType === 'CUSTOMER' && detail" class="detail-summary detail-unified" :column="2" border>
            <el-descriptions-item label="主号码">{{ customerDetail?.primaryPhone }}</el-descriptions-item>
            <el-descriptions-item label="客户姓名">{{ customerDetail?.customerName || '未提供' }}</el-descriptions-item>
          <el-descriptions-item label="来源通话">
            <el-button v-if="detail.sourceCallId" link type="primary" @click="activeTab = 'calls'">查看通话记录</el-button>
            <span v-else>-</span>
            </el-descriptions-item>
          <el-descriptions-item label="创建时间">{{ detail.createTime }}</el-descriptions-item>
          <el-descriptions-item
            v-for="field in customFields"
            :key="field.code"
            :label="field.label"
            :span="field.wide ? 2 : 1"
          >
            <file-upload v-if="field.fieldType === 'FILE' && field.rawValue" :model-value="field.rawValue" :is-show-tip="false" disabled />
            <span v-else class="desc-multiline" :class="{ 'desc-multiline--block': field.wide }">{{ field.value }}</span>
          </el-descriptions-item>
        </el-descriptions>

        <!-- 工单详情与来电信息合并 -->
        <template v-else-if="detail && ticketDetail">
          <div class="ticket-section ticket-intake-panel">
            <div class="section-head">
              <h3 class="section-title">工单详情</h3>
              <div class="section-head__meta">
                <el-button v-if="detail.sourceCallId" link type="primary" @click="scrollToCalls">已关联通话</el-button>
              </div>
            </div>
            <el-descriptions class="detail-summary" :column="2" border>
              <el-descriptions-item label="工单编号">
                <span class="mono-value">{{ ticketDetail.ticketNo }}</span>
              </el-descriptions-item>
              <el-descriptions-item label="工单标题">{{ ticketDetail.title || '-' }}</el-descriptions-item>
              <el-descriptions-item label="工单来源">{{ displayOrDash(intakeCallSourceDisplay()) }}</el-descriptions-item>
              <el-descriptions-item label="来电号码">{{ displayOrDash(ticketDetail.callerNumber) }}</el-descriptions-item>
              <el-descriptions-item label="来电时间">
                <span class="mono-value">{{ displayOrDash(detail.createTime) }}</span>
              </el-descriptions-item>
              <el-descriptions-item label="发单时间">
                <span class="mono-value">{{ displayOrDash(detail.createTime) }}</span>
              </el-descriptions-item>
              <el-descriptions-item v-if="hasDisplayText(intakeAccountNo)" label="户号">{{ intakeAccountNo }}</el-descriptions-item>
              <el-descriptions-item label="联系人">{{ displayOrDash(intakeContactName) }}</el-descriptions-item>
              <el-descriptions-item label="联系电话">{{ displayOrDash(intakeContactPhone) }}</el-descriptions-item>
              <el-descriptions-item label="地址" :span="2">{{ displayOrDash(intakeAddress) }}</el-descriptions-item>
              <el-descriptions-item
                v-if="hasDisplayText(intakeCommunity) && intakeCommunity !== intakeAddress"
                label="小区名称"
              >{{ intakeCommunity }}</el-descriptions-item>
              <el-descriptions-item label="所属区域">{{ displayOrDash(intakeDistrict) }}</el-descriptions-item>
              <el-descriptions-item label="业务类别">{{ displayOrDash(intakeBizCategory) }}</el-descriptions-item>
              <el-descriptions-item label="业务主题">{{ displayOrDash(intakeBizTopic) }}</el-descriptions-item>
              <el-descriptions-item label="工单类型">{{ ticketKindLabel(ticketDetail.ticketKind) }}</el-descriptions-item>
              <el-descriptions-item label="紧急程度">
                <el-tag effect="plain" size="small" :style="urgencyTagStyle(ticketDetail)">{{ ticketDetail.urgencyName || '普通' }}</el-tag>
              </el-descriptions-item>
              <el-descriptions-item label="当前状态">
                <template v-if="isFormalTicket">{{ currentDispatchStatus }}</template>
                <template v-else>{{ ticketStatusLabel(ticketDetail.ticketStatus) }}</template>
              </el-descriptions-item>
              <el-descriptions-item label="发送部门">{{ ticketDetail.assignDeptName || ticketDetail.suggestedDeptName || '-' }}</el-descriptions-item>
              <el-descriptions-item
                v-if="hasDisplayText(ticketDetail.externalTicketNo || waterDispatch?.externalTicketNo)"
                label="外业工单号"
                :span="2"
              >
                <span class="mono-value">{{ ticketDetail.externalTicketNo || waterDispatch?.externalTicketNo }}</span>
              </el-descriptions-item>
              <el-descriptions-item label="问题描述" :span="2">
                <span class="desc-multiline desc-multiline--block">{{ displayOrDash(intakeProblem) }}</span>
              </el-descriptions-item>
            </el-descriptions>
          </div>

          <div v-if="visibleExtraCustomFields.length" class="ticket-section ticket-form-panel">
            <div class="section-head">
              <h3 class="section-title">{{ isPage ? '其他字段' : '诉求内容' }}</h3>
            </div>
            <el-descriptions class="detail-summary" :column="2" border>
              <el-descriptions-item
                v-for="field in visibleExtraCustomFields"
                :key="field.code"
                :label="field.label"
                :span="field.wide ? 2 : 1"
              >
                <file-upload v-if="field.fieldType === 'FILE' && field.rawValue" :model-value="field.rawValue" :is-show-tip="false" disabled />
                <span v-else class="desc-multiline" :class="{ 'desc-multiline--block': field.wide }">{{ field.value }}</span>
              </el-descriptions-item>
            </el-descriptions>
          </div>
        </template>

        <div
          v-if="businessType === 'TICKET' && isInternalTicket && hasInternalHandleContent"
          class="water-dispatch-panel ticket-section"
        >
          <div class="section-head">
            <h3 class="section-title">办理内容</h3>
          </div>
          <el-descriptions class="detail-summary" :column="2" border>
            <el-descriptions-item v-if="ticketDetail?.dispatchAt" label="派单时间">{{
              formatInternalTime(ticketDetail.dispatchAt)
            }}</el-descriptions-item>
            <el-descriptions-item v-if="ticketDetail?.dispatchPerson" label="派单人">{{
              formatNamePhone(ticketDetail.dispatchPerson, ticketDetail.dispatchPhone)
            }}</el-descriptions-item>
            <el-descriptions-item v-if="ticketDetail?.assignDeptName" label="签收部门">{{
              ticketDetail.assignDeptName
            }}</el-descriptions-item>
            <el-descriptions-item v-if="ticketDetail?.signPerson" label="签收人">{{
              formatNamePhone(ticketDetail.signPerson, ticketDetail.signPhone)
            }}</el-descriptions-item>
            <el-descriptions-item v-if="ticketDetail?.signTime" label="签收时间">{{
              formatInternalTime(ticketDetail.signTime)
            }}</el-descriptions-item>
            <el-descriptions-item v-if="ticketDetail?.assignDeptName" label="派工部门">{{
              ticketDetail.assignDeptName
            }}</el-descriptions-item>
            <el-descriptions-item v-if="ticketDetail?.assignTime" label="派工时间">{{
              formatInternalTime(ticketDetail.assignTime)
            }}</el-descriptions-item>
            <el-descriptions-item v-if="ticketDetail?.internalHandlerName" label="责任人">{{
              formatNamePhone(ticketDetail.internalHandlerName, ticketDetail.responsiblePhone)
            }}</el-descriptions-item>
            <el-descriptions-item v-if="ticketDetail?.expectedArrivalAt" label="预计进场">{{
              formatInternalTime(ticketDetail.expectedArrivalAt)
            }}</el-descriptions-item>
            <el-descriptions-item v-if="ticketDetail?.expectedArrivalSystemAt" label="预计系统时间">{{
              formatInternalTime(ticketDetail.expectedArrivalSystemAt)
            }}</el-descriptions-item>
            <el-descriptions-item v-if="ticketDetail?.skipArrival" label="实际进场">无需进场</el-descriptions-item>
            <el-descriptions-item v-else-if="ticketDetail?.arrivalAt" label="实际进场">{{
              formatInternalTime(ticketDetail.arrivalAt)
            }}</el-descriptions-item>
            <el-descriptions-item v-if="ticketDetail?.arrivePerson" label="进场人">{{
              formatNamePhone(ticketDetail.arrivePerson, ticketDetail.arrivePhone)
            }}</el-descriptions-item>
            <el-descriptions-item v-if="ticketDetail?.arrivalOnTime" label="进场及时">{{
              ticketDetail.arrivalOnTime
            }}</el-descriptions-item>
            <el-descriptions-item
              v-if="!ticketDetail?.skipArrival && ticketDetail?.actualArrivalSystemAt"
              label="实际系统时间"
            >{{ formatInternalTime(ticketDetail.actualArrivalSystemAt) }}</el-descriptions-item>
            <el-descriptions-item v-if="ticketDetail?.arrivalNote" label="进场情况" :span="2">
              <span class="desc-multiline">{{ ticketDetail.arrivalNote }}</span>
            </el-descriptions-item>
            <el-descriptions-item v-if="ticketDetail?.processAt" label="处理中时间">{{
              formatInternalTime(ticketDetail.processAt)
            }}</el-descriptions-item>
            <el-descriptions-item v-if="ticketDetail?.processPerson" label="处理人">{{
              formatNamePhone(ticketDetail.processPerson, ticketDetail.processPhone)
            }}</el-descriptions-item>
            <el-descriptions-item v-if="ticketDetail?.handleResult && !ticketDetail?.reportSummary" label="处理情况" :span="2">
              <span class="desc-multiline">{{ ticketDetail.handleResult }}</span>
            </el-descriptions-item>
            <el-descriptions-item v-if="ticketDetail?.completeAt" label="处理完毕时间">{{
              formatInternalTime(ticketDetail.completeAt)
            }}</el-descriptions-item>
            <el-descriptions-item v-if="ticketDetail?.completePerson" label="完毕人">{{
              formatNamePhone(ticketDetail.completePerson, ticketDetail.completePhone)
            }}</el-descriptions-item>
            <el-descriptions-item v-if="ticketDetail?.completeNote" label="完毕说明" :span="2">
              <span class="desc-multiline">{{ ticketDetail.completeNote }}</span>
            </el-descriptions-item>
            <el-descriptions-item v-if="ticketDetail?.reportSummary" label="处理总结" :span="2">
              <span class="desc-multiline">{{ ticketDetail.reportSummary }}</span>
            </el-descriptions-item>
            <el-descriptions-item v-if="ticketDetail?.reportTime" label="上报时间">{{
              formatInternalTime(ticketDetail.reportTime)
            }}</el-descriptions-item>
            <el-descriptions-item v-if="ticketDetail?.reporterName" label="上报人">{{
              formatNamePhone(ticketDetail.reporterName, ticketDetail.reportPhone)
            }}</el-descriptions-item>
            <el-descriptions-item
              v-if="internalArrivalAttachItems.length || internalHandleAttachItems.length || internalCompleteAttachItems.length"
              label="附件"
              :span="2"
            >
              <div class="dispatch-attach">
                <div v-if="internalArrivalAttachItems.length" class="dispatch-attach__block">
                  <span class="dispatch-attach__group">进场</span>
                  <div v-if="internalArrivalImageUrls.length" class="dispatch-attach__images">
                    <el-image
                      v-for="(file, fIdx) in internalArrivalAttachItems.filter((f) => f.isImage)"
                      :key="`arr-img-${fIdx}-${file.url}`"
                      class="dispatch-attach__thumb"
                      :src="file.url"
                      :alt="file.name"
                      :preview-src-list="internalArrivalImageUrls"
                      :initial-index="fIdx"
                      fit="cover"
                      preview-teleported
                      :title="file.name"
                    />
                  </div>
                  <div class="dispatch-attach__files">
                    <a
                      v-for="(file, fIdx) in internalArrivalAttachItems.filter((f) => !f.isImage)"
                      :key="`arr-${fIdx}-${file.url}`"
                      class="dispatch-attach__link"
                      :href="file.url"
                      target="_blank"
                      rel="noopener noreferrer"
                    >{{ file.name }}</a>
                  </div>
                </div>
                <div v-if="internalHandleAttachItems.length" class="dispatch-attach__block">
                  <span class="dispatch-attach__group">处理中</span>
                  <div v-if="internalHandleImageUrls.length" class="dispatch-attach__images">
                    <el-image
                      v-for="(file, fIdx) in internalHandleAttachItems.filter((f) => f.isImage)"
                      :key="`hdl-img-${fIdx}-${file.url}`"
                      class="dispatch-attach__thumb"
                      :src="file.url"
                      :alt="file.name"
                      :preview-src-list="internalHandleImageUrls"
                      :initial-index="fIdx"
                      fit="cover"
                      preview-teleported
                      :title="file.name"
                    />
                  </div>
                  <div class="dispatch-attach__files">
                    <a
                      v-for="(file, fIdx) in internalHandleAttachItems.filter((f) => !f.isImage)"
                      :key="`hdl-${fIdx}-${file.url}`"
                      class="dispatch-attach__link"
                      :href="file.url"
                      target="_blank"
                      rel="noopener noreferrer"
                    >{{ file.name }}</a>
                  </div>
                </div>
                <div v-if="internalCompleteAttachItems.length" class="dispatch-attach__block">
                  <span class="dispatch-attach__group">处理完毕</span>
                  <div v-if="internalCompleteImageUrls.length" class="dispatch-attach__images">
                    <el-image
                      v-for="(file, fIdx) in internalCompleteAttachItems.filter((f) => f.isImage)"
                      :key="`cmp-img-${fIdx}-${file.url}`"
                      class="dispatch-attach__thumb"
                      :src="file.url"
                      :alt="file.name"
                      :preview-src-list="internalCompleteImageUrls"
                      :initial-index="fIdx"
                      fit="cover"
                      preview-teleported
                      :title="file.name"
                    />
                  </div>
                  <div class="dispatch-attach__files">
                    <a
                      v-for="(file, fIdx) in internalCompleteAttachItems.filter((f) => !f.isImage)"
                      :key="`cmp-${fIdx}-${file.url}`"
                      class="dispatch-attach__link"
                      :href="file.url"
                      target="_blank"
                      rel="noopener noreferrer"
                    >{{ file.name }}</a>
                  </div>
                </div>
              </div>
            </el-descriptions-item>
          </el-descriptions>
          <div v-if="internalFollowUps.length" class="dispatch-followups">
            <h4 class="dispatch-followups__title">过程跟进</h4>
            <ul class="dispatch-followups__list">
              <li v-for="(item, idx) in internalFollowUps" :key="`ifu-${idx}`" class="dispatch-followups__item">
                <div class="dispatch-followups__meta">
                  <strong>{{ item.deptName || '办理部门' }}{{ item.operatorName ? `：${item.operatorName}` : '' }}</strong>
                  <span>{{ item.operatedAt || '' }}</span>
                </div>
                <p class="dispatch-followups__content">{{ item.content || '-' }}</p>
                <div v-if="internalFollowAttachItems(item).length" class="dispatch-attach">
                  <div v-if="attachImageUrls(internalFollowAttachItems(item)).length" class="dispatch-attach__images">
                    <el-image
                      v-for="(file, fIdx) in internalFollowAttachItems(item).filter((f) => f.isImage)"
                      :key="`ifu-img-${idx}-${fIdx}`"
                      class="dispatch-attach__thumb"
                      :src="file.url"
                      :alt="file.name"
                      :preview-src-list="attachImageUrls(internalFollowAttachItems(item))"
                      :initial-index="fIdx"
                      fit="cover"
                      preview-teleported
                      :title="file.name"
                    />
                  </div>
                  <div v-if="internalFollowAttachItems(item).some((f) => !f.isImage)" class="dispatch-attach__files">
                    <a
                      v-for="(file, fIdx) in internalFollowAttachItems(item).filter((f) => !f.isImage)"
                      :key="`ifu-file-${idx}-${fIdx}`"
                      class="dispatch-attach__link"
                      :href="file.url"
                      target="_blank"
                      rel="noopener noreferrer"
                    >{{ file.name }}</a>
                  </div>
                </div>
              </li>
            </ul>
          </div>
        </div>

        <div
          v-if="businessType === 'TICKET' && isInternalTicket && (hasInternalCloseBlock || showVisitInfoPanel)"
          class="ticket-section ticket-close-panel"
        >
          <div class="section-head">
            <h3 class="section-title">办结内容</h3>
          </div>
          <el-descriptions class="detail-summary" :column="2" border>
            <el-descriptions-item v-if="hasDisplayText(ticketDetail?.arrivalOnTime)" label="进场">{{
              ticketDetail?.arrivalOnTime
            }}</el-descriptions-item>
            <el-descriptions-item v-if="hasDisplayText(ticketDetail?.overtimeFlag)" label="超时">{{
              ticketDetail?.overtimeFlag
            }}</el-descriptions-item>
            <el-descriptions-item v-if="internalOvertimeDuration" label="进场-派单">{{
              internalOvertimeDuration
            }}</el-descriptions-item>
            <el-descriptions-item v-if="hasDisplayText(ticketDetail?.qualifiedFlag)" label="合格">{{
              ticketDetail?.qualifiedFlag
            }}</el-descriptions-item>
            <el-descriptions-item v-if="hasDisplayText(ticketDetail?.misjudgedFlag)" label="误判">{{
              ticketDetail?.misjudgedFlag
            }}</el-descriptions-item>
            <el-descriptions-item v-if="hasDisplayText(ticketDetail?.resentFlag)" label="重发">{{
              ticketDetail?.resentFlag
            }}</el-descriptions-item>
            <el-descriptions-item v-if="hasDisplayText(ticketDetail?.terminatedFlag)" label="终止">{{
              ticketDetail?.terminatedFlag
            }}</el-descriptions-item>
            <el-descriptions-item v-if="hasDisplayText(ticketDetail?.urgedFlag)" label="催办">{{
              ticketDetail?.urgedFlag
            }}</el-descriptions-item>
            <el-descriptions-item v-if="hasDisplayText(ticketDetail?.closeSatisfaction)" label="满意">{{
              ticketDetail?.closeSatisfaction
            }}</el-descriptions-item>
            <el-descriptions-item v-if="ticketDetail?.closedAt || ticketDetail?.resolvedAt" label="办结时间">{{
              formatInternalTime(ticketDetail?.closedAt || ticketDetail?.resolvedAt)
            }}</el-descriptions-item>
            <el-descriptions-item v-if="hasDisplayText(ticketDetail?.closerName)" label="办结人">{{
              formatNamePhone(ticketDetail?.closerName, ticketDetail?.closerPhone)
            }}</el-descriptions-item>
            <el-descriptions-item v-if="hasDisplayText(ticketDetail?.closeResponsibility)" label="责任方">{{
              ticketDetail?.closeResponsibility
            }}</el-descriptions-item>
            <el-descriptions-item v-if="ticketDetail?.workHours != null" label="工时">{{ ticketDetail?.workHours }}小时</el-descriptions-item>
            <el-descriptions-item v-if="hasDisplayText(ticketDetail?.closeUserOpinion)" label="反馈意见" :span="2">
              <span class="desc-multiline">{{ ticketDetail?.closeUserOpinion }}</span>
            </el-descriptions-item>
            <el-descriptions-item v-if="hasDisplayText(ticketDetail?.closeRemark)" label="备注" :span="2">
              <span class="desc-multiline">{{ ticketDetail?.closeRemark }}</span>
            </el-descriptions-item>
            <el-descriptions-item v-if="showVisitInfoPanel" label="回访方式">{{ visitModeLabel(ticketDetail.visitMode) }}</el-descriptions-item>
            <el-descriptions-item v-if="showVisitInfoPanel" label="回访状态">{{ visitStatusLabel(normalizedVisitStatus) }}</el-descriptions-item>
            <el-descriptions-item v-if="hasDisplayText(ticketDetail.aiSatisfaction)" label="回访满意度" :span="2">{{
              ticketDetail.aiSatisfaction
            }}</el-descriptions-item>
            <el-descriptions-item v-if="hasDisplayText(ticketDetail.aiCustomerOpinion)" label="客户意见" :span="2">
              <div class="opinion-block">
                <span class="desc-multiline" :class="{ 'desc-multiline--clamp': !opinionExpanded }">
                  {{ ticketDetail.aiCustomerOpinion }}
                </span>
                <el-button
                  v-if="hasLongOpinion"
                  link
                  type="primary"
                  class="opinion-block__toggle"
                  @click="opinionExpanded = !opinionExpanded"
                >{{ opinionExpanded ? '收起' : '展开' }}</el-button>
              </div>
            </el-descriptions-item>
          </el-descriptions>
        </div>

        <div
          v-if="businessType === 'TICKET' && isSecondaryFormalTicket && (waterDispatch || waterStatusLoading)"
          class="water-dispatch-panel ticket-section"
        >
          <div class="section-head">
            <h3 class="section-title">二级办理</h3>
            <span v-if="waterDispatch?.updatedAt" class="dispatch-updated">更新 {{ waterDispatch.updatedAt }}</span>
          </div>
          <template v-if="waterDispatch">
            <el-descriptions class="detail-summary" :column="2" border>
              <el-descriptions-item
                v-if="hasDisplayText(waterDispatch.externalTicketNo || ticketDetail?.externalTicketNo)"
                label="外业工单号"
              >{{ waterDispatch.externalTicketNo || ticketDetail?.externalTicketNo }}</el-descriptions-item>
              <el-descriptions-item v-if="hasDisplayText(waterDispatch.status)" label="处置状态">
                <el-tag size="small" effect="plain" :type="dispatchStatusTagType(waterDispatch.status)">{{ waterDispatch.status === '上报' ? '待办结' : waterDispatch.status }}</el-tag>
              </el-descriptions-item>
              <el-descriptions-item
                v-if="hasDisplayText(waterDispatch.pendingSignDept || waterDispatch.signDept || ticketDetail?.assignDeptName)"
                label="未签收部门"
              >{{ waterDispatch.pendingSignDept || waterDispatch.signDept || ticketDetail?.assignDeptName }}</el-descriptions-item>
              <el-descriptions-item v-if="hasDisplayText(waterDispatch.signDept)" label="签收部门">{{ waterDispatch.signDept }}</el-descriptions-item>
              <el-descriptions-item v-if="hasDisplayText(waterDispatch.signPerson)" label="签收人">{{ waterDispatch.signPerson }}</el-descriptions-item>
              <el-descriptions-item v-if="hasDisplayText(waterDispatch.signTime)" label="签收时间">{{ waterDispatch.signTime }}</el-descriptions-item>
              <el-descriptions-item v-if="hasDisplayText(waterDispatch.assignDept || waterDispatch.signDept)" label="派工部门">{{ waterDispatch.assignDept || waterDispatch.signDept }}</el-descriptions-item>
              <el-descriptions-item v-if="hasDisplayText(waterDispatch.assignTime)" label="派工时间">{{ waterDispatch.assignTime }}</el-descriptions-item>
              <el-descriptions-item v-if="hasDisplayText(waterDispatch.responsiblePerson)" label="责任人">{{ waterDispatch.responsiblePerson }}</el-descriptions-item>
              <el-descriptions-item v-if="hasDisplayText(waterDispatch.responsiblePhone)" label="联系电话">{{ waterDispatch.responsiblePhone }}</el-descriptions-item>
              <el-descriptions-item v-if="hasDisplayText(waterDispatch.expectedArrivalTime)" label="预计进场">{{ waterDispatch.expectedArrivalTime }}</el-descriptions-item>
              <el-descriptions-item v-if="hasDisplayText(waterDispatch.expectedArrivalSystemTime)" label="预计系统时间">{{ waterDispatch.expectedArrivalSystemTime }}</el-descriptions-item>
              <el-descriptions-item v-if="hasDisplayText(waterDispatch.actualArrivalTime)" label="实际进场">{{ waterDispatch.actualArrivalTime }}</el-descriptions-item>
              <el-descriptions-item v-if="hasDisplayText(waterDispatch.actualArrivalSystemTime)" label="实际系统时间">{{ waterDispatch.actualArrivalSystemTime }}</el-descriptions-item>
              <el-descriptions-item v-if="hasDisplayText(waterDispatch.eventCause)" label="事件原因" :span="2">
                <span class="desc-multiline">{{ waterDispatch.eventCause }}</span>
              </el-descriptions-item>
              <el-descriptions-item v-if="hasDisplayText(waterDispatch.handleMeasure)" label="处置措施" :span="2">
                <span class="desc-multiline">{{ waterDispatch.handleMeasure }}</span>
              </el-descriptions-item>
              <el-descriptions-item v-if="hasDisplayText(waterDispatch.handleResult)" label="处理结果" :span="2">
                <span class="desc-multiline">{{ waterDispatch.handleResult }}</span>
              </el-descriptions-item>
              <el-descriptions-item v-if="hasDisplayText(waterDispatch.reportTime)" label="上报时间">{{ waterDispatch.reportTime }}</el-descriptions-item>
              <el-descriptions-item v-if="hasDisplayText(waterDispatch.reporter)" label="上报人">{{ waterDispatch.reporter }}</el-descriptions-item>
              <el-descriptions-item v-if="dispatchAttachmentItems.length" label="办理附件" :span="2">
                <div class="dispatch-attach">
                <div v-if="dispatchImageItems.length" class="dispatch-attach__images">
                  <el-image
                    v-for="(item, idx) in dispatchImageItems"
                    :key="`img-${idx}-${item.url}`"
                    :src="item.url"
                    :preview-src-list="dispatchImageUrls"
                    :initial-index="idx"
                    fit="cover"
                    preview-teleported
                    class="dispatch-attach__thumb"
                  />
                </div>
                <div v-if="dispatchFileItems.length" class="dispatch-attach__files">
                  <a
                    v-for="(item, idx) in dispatchFileItems"
                    :key="`file-${idx}-${item.url}`"
                    class="dispatch-attach__link"
                    :href="item.url"
                    target="_blank"
                    rel="noopener noreferrer"
                  >{{ item.name }}</a>
                </div>
              </div>
            </el-descriptions-item>
          </el-descriptions>
            <div v-if="dispatchFollowUps.length" class="dispatch-followups">
              <h4 class="dispatch-followups__title">二级跟进</h4>
              <ul class="dispatch-followups__list">
                <li v-for="(item, idx) in dispatchFollowUps" :key="`fu-${idx}`" class="dispatch-followups__item">
                  <div class="dispatch-followups__meta">
                    <strong>{{ item.deptName || '二级部门' }}{{ item.operatorName ? `：${item.operatorName}` : '' }}</strong>
                    <span>{{ item.operatedAt || '' }}</span>
                  </div>
                  <p class="dispatch-followups__content">{{ item.content || '-' }}</p>
                  <div v-if="followUpAttachments(item).length" class="dispatch-attach">
                    <div v-if="attachImageUrls(followUpAttachments(item)).length" class="dispatch-attach__images">
                      <el-image
                        v-for="(file, fIdx) in followUpAttachments(item).filter((f) => f.isImage)"
                        :key="`fu-img-${idx}-${fIdx}`"
                        class="dispatch-attach__thumb"
                        :src="file.url"
                        :alt="file.name"
                        :preview-src-list="attachImageUrls(followUpAttachments(item))"
                        :initial-index="fIdx"
                        fit="cover"
                        preview-teleported
                        :title="file.name"
                      />
                    </div>
                    <div v-if="followUpAttachments(item).some((f) => !f.isImage)" class="dispatch-attach__files">
                      <a
                        v-for="(file, fIdx) in followUpAttachments(item).filter((f) => !f.isImage)"
                        :key="`fu-file-${idx}-${fIdx}`"
                        class="dispatch-attach__link"
                        :href="file.url"
                        target="_blank"
                        rel="noopener noreferrer"
                      >{{ file.name }}</a>
                    </div>
                  </div>
                </li>
              </ul>
            </div>
          </template>
        </div>

        <div
          v-if="businessType === 'TICKET' && isSecondaryFormalTicket && ((waterDispatch && hasDispatchCloseBlock) || showVisitInfoPanel)"
          class="ticket-section ticket-close-panel"
        >
          <div class="section-head">
            <h3 class="section-title">办结内容</h3>
          </div>
          <el-descriptions class="detail-summary" :column="2" border>
            <el-descriptions-item v-if="hasDisplayText(waterDispatch?.arrivalOnTime)" label="进场">{{ waterDispatch?.arrivalOnTime }}</el-descriptions-item>
            <el-descriptions-item v-if="hasDisplayText(waterDispatch?.overtime)" label="超时">{{ waterDispatch?.overtime }}</el-descriptions-item>
            <el-descriptions-item v-if="hasDisplayText(waterDispatch?.qualified)" label="合格">{{ waterDispatch?.qualified }}</el-descriptions-item>
            <el-descriptions-item v-if="hasDisplayText(waterDispatch?.misjudged)" label="误判">{{ waterDispatch?.misjudged }}</el-descriptions-item>
            <el-descriptions-item v-if="hasDisplayText(waterDispatch?.resent)" label="重发">{{ waterDispatch?.resent }}</el-descriptions-item>
            <el-descriptions-item v-if="hasDisplayText(waterDispatch?.terminated)" label="终止">{{ waterDispatch?.terminated }}</el-descriptions-item>
            <el-descriptions-item v-if="hasDisplayText(waterDispatch?.urged)" label="催办">{{ waterDispatch?.urged }}</el-descriptions-item>
            <el-descriptions-item v-if="hasDisplayText(waterDispatch?.satisfaction)" label="满意">{{ waterDispatch?.satisfaction }}</el-descriptions-item>
            <el-descriptions-item v-if="hasDisplayText(waterDispatch?.closeTime)" label="办结时间">{{ waterDispatch?.closeTime }}</el-descriptions-item>
            <el-descriptions-item v-if="hasDisplayText(waterDispatch?.closer)" label="办结人">{{ waterDispatch?.closer }}</el-descriptions-item>
            <el-descriptions-item v-if="hasDisplayText(waterDispatch?.responsibility)" label="责任方">{{ waterDispatch?.responsibility }}</el-descriptions-item>
            <el-descriptions-item v-if="waterDispatch?.workHours != null" label="工时">{{ waterDispatch?.workHours }}小时</el-descriptions-item>
            <el-descriptions-item v-if="hasDisplayText(waterDispatch?.userOpinion)" label="反馈意见" :span="2">
              <span class="desc-multiline">{{ waterDispatch?.userOpinion }}</span>
            </el-descriptions-item>
            <el-descriptions-item v-if="hasDisplayText(waterDispatch?.remark)" label="备注" :span="2">
              <span class="desc-multiline">{{ waterDispatch?.remark }}</span>
            </el-descriptions-item>
            <el-descriptions-item v-if="showVisitInfoPanel" label="回访方式">{{ visitModeLabel(ticketDetail?.visitMode) }}</el-descriptions-item>
            <el-descriptions-item v-if="showVisitInfoPanel" label="回访状态">{{ visitStatusLabel(normalizedVisitStatus) }}</el-descriptions-item>
            <el-descriptions-item v-if="hasDisplayText(ticketDetail?.aiSatisfaction)" label="回访满意度" :span="2">{{
              ticketDetail?.aiSatisfaction
            }}</el-descriptions-item>
            <el-descriptions-item v-if="hasDisplayText(ticketDetail?.aiCustomerOpinion)" label="客户意见" :span="2">
              <div class="opinion-block">
                <span class="desc-multiline" :class="{ 'desc-multiline--clamp': !opinionExpanded }">
                  {{ ticketDetail?.aiCustomerOpinion }}
                </span>
                <el-button
                  v-if="hasLongOpinion"
                  link
                  type="primary"
                  class="opinion-block__toggle"
                  @click="opinionExpanded = !opinionExpanded"
                >{{ opinionExpanded ? '收起' : '展开' }}</el-button>
              </div>
            </el-descriptions-item>
          </el-descriptions>
        </div>

        <div
          v-if="businessType === 'TICKET' && ticketDetail && showVisitInfoPanel && !isInternalTicket && !isSecondaryFormalTicket"
          class="ticket-section ticket-close-panel"
        >
          <div class="section-head">
            <h3 class="section-title">办结内容</h3>
          </div>
          <el-descriptions class="detail-summary" :column="2" border>
            <el-descriptions-item label="回访方式">{{ visitModeLabel(ticketDetail.visitMode) }}</el-descriptions-item>
            <el-descriptions-item label="回访状态">{{ visitStatusLabel(normalizedVisitStatus) }}</el-descriptions-item>
            <el-descriptions-item v-if="hasDisplayText(ticketDetail.aiSatisfaction)" label="回访满意度" :span="2">{{
              ticketDetail.aiSatisfaction
            }}</el-descriptions-item>
            <el-descriptions-item v-if="hasDisplayText(ticketDetail.aiCustomerOpinion)" label="客户意见" :span="2">
              <span class="desc-multiline">{{ ticketDetail.aiCustomerOpinion }}</span>
            </el-descriptions-item>
          </el-descriptions>
        </div>

        <!-- 附件和办理流程放在工单详情中，随页面滚动查看 -->
        <div v-if="businessType === 'TICKET'" class="ticket-section ticket-records-panel">
          <div class="section-head">
            <h3 class="section-title">办理流程</h3>
            <span class="dispatch-updated">{{ processEvents.length }} 条</span>
          </div>
              <ol v-if="processEvents.length" class="process-log">
                <li v-for="item in processEvents" :key="String(item.id)" class="process-log__item">
                  <div class="process-log__rail" aria-hidden="true">
                    <i class="process-log__dot" />
                  </div>
                  <div class="process-log__main">
                    <time class="process-log__time">{{ item.createTime }}</time>
                    <div class="process-log__card">
                      <strong class="process-log__title">{{ chineseProcessEventTitle(item) }}</strong>
                      <div v-if="processEventFields(item).length" class="process-log__fields">
                        <span
                          v-for="field in processEventCompactFields(item)"
                          :key="`${item.id}-${field.label}`"
                          class="process-log__chip"
                          :data-tone="processFieldTone(field.label, field.value)"
                        >
                          <em>{{ field.label }}</em>{{ field.value }}
                        </span>
                        <p
                          v-for="field in processEventNoteFields(item)"
                          :key="`${item.id}-${field.label}`"
                          class="process-log__note"
                        >
                          <em>{{ field.label }}</em>{{ field.value }}
                        </p>
                      </div>
                      <p v-else-if="chineseProcessEventContent(item)" class="process-log__text">
                        {{ chineseProcessEventContent(item) }}
                      </p>
                      <div v-if="processEventAttachItems(item).length" class="process-log__attach">
                        <div
                          v-if="processEventAttachItems(item).some((f) => f.isImage)"
                          class="process-log__images"
                        >
                          <el-image
                            v-for="(file, fIdx) in processEventAttachItems(item).filter((f) => f.isImage)"
                            :key="`pe-img-${item.id}-${fIdx}`"
                            class="process-log__thumb"
                            :src="file.url"
                            :alt="file.name"
                            :preview-src-list="attachImageUrls(processEventAttachItems(item))"
                            :initial-index="fIdx"
                            fit="cover"
                            preview-teleported
                            lazy
                            :title="file.name"
                          />
                        </div>
                        <div
                          v-if="processEventAttachItems(item).some((f) => !f.isImage)"
                          class="process-log__files"
                        >
                          <a
                            v-for="(file, fIdx) in processEventAttachItems(item).filter((f) => !f.isImage)"
                            :key="`pe-file-${item.id}-${fIdx}`"
                            class="process-log__file"
                            :href="file.url"
                            target="_blank"
                            rel="noopener noreferrer"
                          >{{ file.name }}</a>
                        </div>
                      </div>
                      <div class="process-log__foot">操作人：{{ chineseOperatorName(item.operatorName) }}</div>
                    </div>
                  </div>
                </li>
              </ol>
              <el-empty v-else class="ticket-empty" description="暂无过程/跟进记录" :image-size="56" />
        </div>

        <div v-if="businessType === 'TICKET'" class="ticket-section ticket-records-panel">
          <div class="section-head">
            <h3 class="section-title">通话记录</h3>
            <span class="dispatch-updated">{{ callRecords.length }} 条</span>
          </div>
              <div ref="callsSectionRef">
                <div v-if="callRecords.length" class="call-record-list">
                  <div
                    v-for="item in callRecords"
                    :key="String(item.id)"
                    class="call-record-item"
                    :class="{ 'is-source': isSourceCallRecord(item) }"
                  >
                    <div class="call-record-header">
                      <div class="call-record-header__tags">
                        <span
                          class="call-record-dir"
                          :data-dir="item.direction === 'INBOUND' ? 'in' : item.direction === 'OUTBOUND' ? 'out' : 'other'"
                        >{{ directionLabel(item.direction) }}</span>
                        <span v-if="isSourceCallRecord(item)" class="call-record-source">来源</span>
                      </div>
                      <time class="call-record-time">{{ item.startedAt || '-' }}</time>
                    </div>
                    <div class="call-record-number">{{ item.callerNumber || '-' }} → {{ item.calledNumber || '-' }}</div>
                    <dl class="call-record-meta">
                      <div><dt>坐席分机</dt><dd>{{ item.agentExtension || '-' }}</dd></div>
                      <div><dt>通话时长</dt><dd>{{ formatDuration(item.billableSeconds) }}</dd></div>
                      <div><dt>挂断原因</dt><dd>{{ hangupCauseLabel(item.hangupCause) }}</dd></div>
                    </dl>
                    <audio v-if="item.recordingUrl" class="call-record-audio" :src="item.recordingUrl" controls preload="metadata" />
                  </div>
                </div>
                <el-empty v-else class="ticket-empty" description="暂无通话记录" :image-size="56" />
              </div>
      </div>

      </div>

      <div v-if="businessType === 'CUSTOMER'" class="detail-right">
        <div
          class="side-panel"
          :class="{ 'is-scrolling': sidePanelScrolling }"
          @scroll.capture="handleSideScroll"
        >
          <el-tabs v-model="activeTab">
            <el-tab-pane v-if="businessCallId" label="通话辅助" name="assist">
              <div class="assist-heading">
                <div>
                  <strong>实时话术辅助</strong>
                  <span>{{ assistDetail?.assistAgentName ? `知识助手：${assistDetail.assistAgentName}` : '等待技能组辅助配置' }}</span>
                </div>
                <el-tag :type="assistConnected ? 'success' : 'info'" effect="plain" round>
                  {{ assistConnected ? '实时接收中' : '连接中' }}
                </el-tag>
              </div>
              <div class="assist-workspace">
                <div ref="assistTranscriptRef" class="assist-transcript">
                  <div v-if="assistSegments.length" class="assist-dialogue-list">
                    <button
                      v-for="segment in assistSegments"
                      :key="String(segment.id)"
                      type="button"
                      class="assist-dialogue-item"
                      :class="[
                        `speaker-${String(segment.speaker || 'UNKNOWN').toLowerCase()}`,
                        { selected: String(segment.id) === String(selectedAssistSegmentId) }
                      ]"
                      @click="selectAssistSegment(segment)"
                    >
                      <span class="assist-speaker">{{ assistSpeakerLabel(segment.speaker) }}</span>
                      <span class="assist-text">{{ segment.textContent }}</span>
                    </button>
                  </div>
                  <el-empty v-else description="客户开始说话后，这里会实时显示对话" :image-size="62" />
                </div>
                <div class="assist-recommendation">
                  <template v-if="selectedSuggestion">
                    <div class="recommendation-title">
                      <span>建议回复</span>
                      <el-tag v-if="selectedSuggestion.sourceType" size="small" effect="plain">
                        {{ assistSourceLabel(selectedSuggestion.sourceType) }}
                      </el-tag>
                    </div>
                    <div v-if="selectedSuggestion.status === 'PROCESSING'" class="assist-thinking">
                      <i></i><i></i><i></i><span>正在结合知识库生成建议</span>
                    </div>
                    <div v-else-if="selectedSuggestion.status === 'FAILED'" class="assist-failed">
                      <span>{{ selectedSuggestion.failureReason || '建议生成失败' }}</span>
                      <el-button link type="primary" @click="regenerateSuggestion(selectedSuggestion)">重新生成</el-button>
                    </div>
                    <template v-else>
                      <div class="recommendation-content">{{ selectedSuggestion.suggestedReply }}</div>
                      <div class="recommendation-actions">
                        <span v-if="selectedSuggestion.processingMs">耗时 {{ selectedSuggestion.processingMs }}ms</span>
                        <el-button link type="primary" @click="copySuggestion(selectedSuggestion.suggestedReply)">复制话术</el-button>
                        <el-button link type="primary" @click="regenerateSuggestion(selectedSuggestion)">换一条</el-button>
                      </div>
                    </template>
                  </template>
                  <div v-else-if="selectedCustomerSegment" class="assist-thinking"><i></i><i></i><i></i><span>正在等待辅助建议</span></div>
                  <el-empty v-else description="点击客户话语查看对应建议" :image-size="62" />
                </div>
              </div>
              <div v-if="assistDetail?.ticketDraft" class="live-ticket-draft">
                <div class="live-ticket-header">
                  <div>
                    <span class="live-ticket-label">智能体工单草稿</span>
                    <strong>{{ assistDetail.ticketDraft.title || '待确认工单' }}</strong>
                  </div>
                  <el-tag :type="assistDetail.ticketDraft.status === 'CREATED' ? 'success' : 'warning'" effect="plain">
                    {{ assistDetail.ticketDraft.status === 'CREATED' ? '已建单' : '待确认' }}
                  </el-tag>
                </div>
                <p v-if="!ticketDraftEditing">{{ assistDetail.ticketDraft.summary || '智能体正在根据当前对话补充工单摘要。' }}</p>
                <div class="live-ticket-meta">
                  <span>置信度 {{ Math.round(Number(assistDetail.ticketDraft.confidence || 0) * 100) }}%</span>
                  <span v-if="assistDetail.ticketDraft.missingFields?.length" class="live-ticket-missing">
                    缺少字段：{{ draftMissingFieldNames.join('、') }}
                  </span>
                  <span v-if="assistDetail.ticketDraft.formalTicketId">工单 ID：{{ assistDetail.ticketDraft.formalTicketId }}</span>
                </div>
                <el-collapse-transition>
                  <div v-if="ticketDraftEditing && ticketDraftForm" v-loading="ticketDraftTemplateLoading" class="live-ticket-editor">
                    <el-alert
                      v-if="draftLocalMissingFields.length"
                      type="warning"
                      :closable="false"
                      :title="`请补齐必填字段：${draftLocalMissingFieldNames.join('、')}`"
                    />
                    <el-form label-position="top">
                      <el-form-item label="工单标题" required>
                        <el-input v-model="ticketDraftForm.title" maxlength="256" placeholder="请输入工单标题" />
                      </el-form-item>
                      <el-form-item label="问题摘要">
                        <el-input v-model="ticketDraftForm.summary" type="textarea" :rows="3" maxlength="4000" show-word-limit />
                      </el-form-item>
                      <div class="live-ticket-template-title">
                        <strong>工单字段</strong>
                        <span>{{ ticketDraftTemplate?.templateName || '正在加载模板' }}</span>
                      </div>
                      <el-row :gutter="12">
                        <el-col v-for="field in ticketDraftTemplate?.fields || []" :key="field.fieldCode" :span="field.layoutSpan || 12">
                          <el-form-item :label="field.fieldName" :required="field.required">
                            <el-input
                              v-if="field.fieldType === 'INPUT'"
                              v-model="ticketDraftForm.formData[field.fieldCode]"
                              :placeholder="field.placeholder"
                            />
                            <el-input
                              v-else-if="field.fieldType === 'TEXTAREA'"
                              v-model="ticketDraftForm.formData[field.fieldCode]"
                              type="textarea"
                              :rows="3"
                              :placeholder="field.placeholder"
                            />
                            <el-input-number
                              v-else-if="field.fieldType === 'NUMBER'"
                              v-model="ticketDraftForm.formData[field.fieldCode]"
                              class="w-full"
                            />
                            <file-upload
                              v-else-if="field.fieldType === 'FILE'"
                              v-model="ticketDraftForm.formData[field.fieldCode]"
                              :limit="5"
                              :file-size="20"
                            />
                            <el-date-picker
                              v-else-if="field.fieldType === 'DATE' || field.fieldType === 'DATETIME'"
                              v-model="ticketDraftForm.formData[field.fieldCode]"
                              :type="field.fieldType === 'DATE' ? 'date' : 'datetime'"
                              :value-format="field.fieldType === 'DATE' ? 'YYYY-MM-DD' : 'YYYY-MM-DD HH:mm:ss'"
                              class="w-full"
                            />
                            <el-radio-group v-else-if="field.fieldType === 'RADIO'" v-model="ticketDraftForm.formData[field.fieldCode]">
                              <el-radio v-for="option in field.options || []" :key="option.value" :value="option.value">{{ option.label }}</el-radio>
                            </el-radio-group>
                            <el-checkbox-group v-else-if="field.fieldType === 'CHECKBOX'" v-model="ticketDraftForm.formData[field.fieldCode]">
                              <el-checkbox v-for="option in field.options || []" :key="option.value" :value="option.value">{{
                                option.label
                              }}</el-checkbox>
                            </el-checkbox-group>
                            <DynamicFormSelect
                              v-else
                              :field="field"
                              :fields="ticketDraftTemplate?.fields || []"
                              :values="ticketDraftForm.formData"
                            />
                          </el-form-item>
                        </el-col>
                      </el-row>
                    </el-form>
                  </div>
                </el-collapse-transition>
                <div v-if="assistDetail.ticketDraft.status !== 'CREATED'" class="live-ticket-actions">
                  <span>{{ ticketDraftEditing ? '坐席修改的字段不会被后续智能体增量更新覆盖' : '可直接编辑智能体提取结果后创建工单' }}</span>
                  <div v-if="!ticketDraftEditing">
                    <el-button @click="beginTicketDraftEdit">编辑草稿</el-button>
                    <el-button
                      type="primary"
                      :loading="ticketDraftApproving"
                      :disabled="Boolean(assistDetail.ticketDraft.missingFields?.length)"
                      @click="approveLiveTicketDraft"
                      >确认建单</el-button
                    >
                  </div>
                  <div v-else>
                    <el-button @click="cancelTicketDraftEdit">取消</el-button>
                    <el-button :loading="ticketDraftSaving" @click="saveLiveTicketDraft()">保存草稿</el-button>
                    <el-button type="primary" :loading="ticketDraftApproving" @click="saveAndApproveLiveTicketDraft">保存并建单</el-button>
                  </div>
                </div>
              </div>
            </el-tab-pane>
            <el-tab-pane label="电话号码" name="phones">
              <div class="phone-toolbar">
                <span class="phone-tip">来电可通过任意启用号码识别客户，外呼默认使用主号码。</span>
                <el-button type="primary" plain @click="openPhoneDialog()">新增号码</el-button>
              </div>
              <el-table :data="customerDetail?.phones || []" size="small">
                <el-table-column label="号码" min-width="138">
                  <template #default="{ row }">
                    <el-button v-if="row.enabled" class="phone-dial-link" link type="primary" title="点击拨打" @click="requestDialPhone(row)">
                      {{ row.phoneNumber }}
                    </el-button>
                    <span v-else class="disabled-phone">{{ row.phoneNumber }}</span>
                  </template>
                </el-table-column>
                <el-table-column label="类型" width="76">
                  <template #default="{ row }">{{ phoneTypeLabel(row.phoneType) }}</template>
                </el-table-column>
                <el-table-column label="标签" min-width="82">
                  <template #default="{ row }">{{ row.phoneLabel || '-' }}</template>
                </el-table-column>
                <el-table-column label="状态" width="72">
                  <template #default="{ row }">
                    <el-tag v-if="row.primaryFlag" size="small">主号码</el-tag>
                    <el-tag v-else-if="!row.enabled" size="small" type="info">停用</el-tag>
                    <span v-else>启用</span>
                  </template>
                </el-table-column>
                <el-table-column label="操作" width="128" fixed="right">
                  <template #default="{ row }">
                    <div class="phone-actions">
                      <el-button link type="primary" @click="openPhoneDialog(row)">编辑</el-button>
                      <el-dropdown v-if="!row.primaryFlag" trigger="click" @command="(command: string) => handlePhoneCommand(command, row)">
                        <el-button link type="primary">更多</el-button>
                        <template #dropdown>
                          <el-dropdown-menu>
                            <el-dropdown-item v-if="row.enabled" command="PRIMARY">设为主号</el-dropdown-item>
                            <el-dropdown-item command="DELETE" divided>删除</el-dropdown-item>
                          </el-dropdown-menu>
                        </template>
                      </el-dropdown>
                    </div>
                  </template>
                </el-table-column>
              </el-table>
            </el-tab-pane>
            <el-tab-pane label="跟进记录" name="followUp">
                <el-input v-model="followUpContent" type="textarea" :rows="3" maxlength="2000" show-word-limit placeholder="填写本次跟进内容" />
                <div class="follow-up-actions">
                  <el-button type="primary" :loading="followUpSubmitting" :disabled="!followUpContent.trim()" @click="submitFollowUp">
                    添加跟进
                  </el-button>
                </div>
                <el-timeline v-if="followUps.length">
                  <el-timeline-item v-for="item in followUps" :key="String(item.id)" :timestamp="item.followUpTime" placement="top">
                    <el-card shadow="never">
                    <div class="follow-up-content">{{ formatFollowUpContent(item.content) }}</div>
                    <div class="follow-up-user">跟进人：{{ formatFollowUpOperator(item.followUpByName || item.followUpBy) }}</div>
                    </el-card>
                  </el-timeline-item>
                </el-timeline>
                <el-empty v-else description="暂无跟进记录" :image-size="70" />
            </el-tab-pane>
            <el-tab-pane label="通话记录" name="calls">
              <div v-if="callRecords.length" class="call-record-list">
                <el-card v-for="item in callRecords" :key="String(item.id)" class="call-record-item" shadow="never">
                  <div class="call-record-header">
                    <el-tag :type="item.direction === 'INBOUND' ? 'success' : item.direction === 'OUTBOUND' ? 'primary' : 'info'">
                      {{ directionLabel(item.direction) }}
                    </el-tag>
                    <span>{{ item.startedAt || '-' }}</span>
                  </div>
                  <div class="call-record-number">{{ item.callerNumber || '-' }} → {{ item.calledNumber || '-' }}</div>
                  <div class="call-record-meta">
                    <span>坐席分机：{{ item.agentExtension || '-' }}</span>
                    <span>通话时长：{{ formatDuration(item.billableSeconds) }}</span>
                    <span>挂断原因：{{ hangupCauseLabel(item.hangupCause) }}</span>
                  </div>
                  <audio v-if="item.recordingUrl" class="call-record-audio" :src="item.recordingUrl" controls preload="metadata" />
                </el-card>
              </div>
              <el-empty v-else description="暂无通话记录" :image-size="70" />
            </el-tab-pane>
          </el-tabs>
        </div>
      </div>
      </div>
    </div>
    <div v-if="isPage && $slots.footer" class="page-footer-bar">
      <slot name="footer" :detail="detail" :reload="loadDetail" />
    </div>
    <template v-if="!isPage && $slots.footer" #footer>
      <slot name="footer" :detail="detail" :reload="loadDetail" />
    </template>
  </component>
  <TicketCallbackDrawer ref="callbackDrawerRef" />
  <el-dialog
    v-model="processDialogVisible"
    :width="processDialogAction === 'EDIT' ? '640px' : '540px'"
    append-to-body
    destroy-on-close
    align-center
    :close-on-click-modal="false"
    class="ticket-process-op-dialog"
  >
    <template #header>
      <div class="process-op-head">
        <strong>{{ processDialogTitle }}</strong>
        <p>{{ processDialogSub }}</p>
      </div>
    </template>
    <el-form class="process-op-form" label-position="top">
      <template v-if="processDialogAction === 'SATISFACTION'">
        <div v-if="satisfactionReadonly" class="process-op-banner" data-tone="info">当前为查看模式。如需修改，请点「补登记」。</div>
        <div
          v-else-if="String(ticketDetail?.visitMode || '').toUpperCase() === 'MANUAL'"
          class="process-op-banner"
          data-tone="info"
        >人工回访结果登记后，回访状态将更新为「已回访」。</div>
        <el-form-item label="满意度">
          <el-select v-model="processForm.satisfaction" clearable style="width: 100%" :disabled="satisfactionReadonly">
            <el-option label="满意" value="满意" />
            <el-option label="一般" value="一般" />
            <el-option label="不满意" value="不满意" />
            <el-option label="未知" value="未知" />
          </el-select>
        </el-form-item>
        <el-form-item label="客户意见">
          <el-input
            v-model="processForm.customerOpinion"
            type="textarea"
            :rows="3"
            maxlength="1000"
            show-word-limit
            :disabled="satisfactionReadonly"
          />
        </el-form-item>
      </template>
      <template v-else-if="processDialogAction === 'FOLLOW' && isInternalTicket">
        <div class="process-op-banner" data-tone="internal">
          <span class="process-op-banner__tag">内部办理</span>
          <span>记录部门办理进展，环节不变，可上传图片与附件。</span>
        </div>
        <el-form-item label="跟进内容" required>
          <el-input
            v-model="processForm.content"
            type="textarea"
            :rows="4"
            maxlength="2000"
            show-word-limit
            placeholder="填写本次跟进内容"
          />
        </el-form-item>
        <el-form-item label="图片">
          <ImageUpload v-model="processForm.imageIds" :limit="9" />
        </el-form-item>
        <el-form-item label="附件">
          <FileUpload v-model="processForm.fileIds" :limit="5" :file-size="20" />
        </el-form-item>
      </template>
      <template v-else-if="processDialogAction === 'FOLLOW'">
        <div class="process-op-banner" data-tone="info">{{ secondaryOpHint }}</div>
        <el-form-item label="来电号码">
          <el-input v-model="processForm.callerNumber" clearable placeholder="再次来电号码" />
        </el-form-item>
        <el-form-item label="诉求类别">
          <el-select v-model="processForm.bizCategory" clearable filterable allow-create style="width: 100%" placeholder="可改或沿用原类别">
            <el-option label="业务咨询" value="业务咨询" />
            <el-option label="业务报修" value="业务报修" />
            <el-option label="信息反馈" value="信息反馈" />
            <el-option label="业务投诉" value="业务投诉" />
          </el-select>
        </el-form-item>
        <el-form-item label="诉求主题">
          <el-input v-model="processForm.bizTopic" clearable placeholder="二级主题，可补充" />
        </el-form-item>
        <el-form-item label="片区">
          <el-select v-model="processForm.district" clearable filterable allow-create style="width: 100%" placeholder="可选，来自字典 water_district">
            <el-option v-for="item in waterDistrictOptions" :key="item" :label="item" :value="item" />
          </el-select>
        </el-form-item>
        <el-form-item label="新诉求" required>
          <el-input v-model="processForm.content" type="textarea" :rows="4" maxlength="1000" show-word-limit placeholder="填写本次新诉求内容" />
        </el-form-item>
      </template>
      <template v-else-if="processDialogAction === 'EDIT'">
        <div class="process-op-banner" data-tone="internal">
          <span class="process-op-banner__tag">内部办理</span>
          <span>修改受理信息，不改变当前办理环节。</span>
        </div>
        <el-form-item label="联系人">
          <el-input v-model="editForm.contactName" clearable maxlength="64" />
        </el-form-item>
        <el-form-item label="户号">
          <el-input v-model="editForm.accountNo" clearable maxlength="64" />
        </el-form-item>
        <el-form-item label="联系电话">
          <el-input v-model="editForm.contactPhone" clearable maxlength="32" />
        </el-form-item>
        <el-form-item label="所属区域">
          <el-select v-model="editForm.district" clearable filterable style="width: 100%" placeholder="请选择所属区域">
            <el-option v-for="item in editDistrictOptions" :key="item.value" :label="item.label" :value="item.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="联系地址" required>
          <el-input v-model="editForm.address" clearable maxlength="200" />
        </el-form-item>
        <el-form-item label="小区名称">
          <el-input v-model="editForm.communityName" clearable maxlength="100" />
        </el-form-item>
        <el-form-item label="紧急程度">
          <el-select v-model="editForm.urgencyLevelId" clearable style="width: 100%" placeholder="请选择紧急程度">
            <el-option
              v-for="item in editUrgencyOptions"
              :key="String(item.id)"
              :label="item.levelName"
              :value="String(item.id)"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="工单来源">
          <el-select v-model="editForm.callSource" clearable filterable allow-create style="width: 100%" placeholder="请选择工单来源">
            <el-option v-for="item in editSourceOptions" :key="item.value" :label="item.label" :value="item.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="工单类型">
          <el-select v-model="editForm.bizCategory" clearable filterable style="width: 100%" placeholder="请选择工单类型" @change="onEditCategoryChange">
            <el-option v-for="item in editCategoryOptions" :key="item.value" :label="item.label" :value="item.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="业务主题">
          <el-select v-model="editForm.bizTopic" clearable filterable allow-create style="width: 100%" placeholder="请选择业务主题">
            <el-option v-for="item in editTopicOptions" :key="item.value" :label="item.label" :value="item.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="问题描述" required>
          <el-input v-model="editForm.callReason" type="textarea" :rows="4" maxlength="2000" show-word-limit />
        </el-form-item>
      </template>
      <template v-else-if="['URGE', 'RESEND', 'TERMINATE', 'REDISPATCH'].includes(processDialogAction)">
        <div
          class="process-op-banner"
          :data-tone="
            processDialogAction === 'TERMINATE'
              ? 'warn'
              : processDialogAction === 'REDISPATCH'
                ? 'internal'
                : isInternalTicket
                  ? 'internal'
                  : 'info'
          "
        >
          <span class="process-op-banner__tag">{{
            processDialogAction === 'REDISPATCH' ? '重新派发' : isInternalTicket ? '内部办理' : '二级同步'
          }}</span>
          <span>{{ secondaryOpHint }}</span>
        </div>
        <el-form-item v-if="processDialogAction === 'URGE' && isInternalTicket" label="催进部门" required>
          <el-select
            v-model="processForm.suggestedDeptCode"
            filterable
            style="width: 100%"
            placeholder="请选择催进部门"
            @change="onUrgeDeptChange"
          >
            <el-option
              v-for="item in resendDeptOptions"
              :key="String(item.deptId)"
              :label="item.deptName"
              :value="String(item.deptId)"
            />
          </el-select>
        </el-form-item>
        <el-form-item v-else-if="processDialogAction !== 'REDISPATCH'" label="来电号码">
          <el-input v-model="processForm.callerNumber" clearable placeholder="再次来电号码（可选）" />
        </el-form-item>
        <el-form-item v-if="processDialogAction === 'RESEND'" :label="isInternalTicket ? '转办部门' : '建议单位'">
          <el-select
            v-if="isInternalTicket"
            v-model="processForm.suggestedDeptCode"
            filterable
            clearable
            style="width: 100%"
            placeholder="可改内部部门；不可选管网管理部"
            @change="onResendDeptChange"
          >
            <el-option
              v-for="item in resendDeptOptions"
              :key="String(item.deptId)"
              :label="item.deptName"
              :value="String(item.deptId)"
            />
          </el-select>
          <el-input
            v-else
            v-model="processForm.suggestedDeptName"
            clearable
            placeholder="改派时填写建议处置单位，不改派可空"
          />
        </el-form-item>
        <el-form-item
          :label="
            processDialogAction === 'TERMINATE'
              ? '终止原因'
              : processDialogAction === 'REDISPATCH'
                ? '派发说明'
                : processDialogAction === 'URGE' && isInternalTicket
                  ? '跟进信息'
                  : '说明'
          "
          :required="processDialogAction !== 'REDISPATCH'"
        >
          <el-input
            v-model="processForm.content"
            type="textarea"
            :rows="4"
            maxlength="1000"
            show-word-limit
            :placeholder="
              processDialogAction === 'TERMINATE'
                ? isInternalTicket
                  ? '请填写终止原因（需用户明确不需要再处理）'
                  : '请填写终止原因（填错或不再办理）'
                : processDialogAction === 'REDISPATCH'
                  ? isInternalTicket
                    ? '可选：填写重新派发说明'
                    : '可选：填写重发说明'
                  : processDialogAction === 'URGE' && isInternalTicket
                    ? '请填写催办原因'
                    : processDialogTitle + '说明'
            "
          />
        </el-form-item>
        <template v-if="processDialogAction === 'URGE' && isInternalTicket">
          <el-form-item label="图片">
            <ImageUpload v-model="processForm.imageIds" :limit="9" />
          </el-form-item>
          <el-form-item label="附件">
            <FileUpload v-model="processForm.fileIds" :limit="5" :file-size="20" />
          </el-form-item>
        </template>
      </template>
      <el-form-item v-else label="说明" required>
        <el-input v-model="processForm.content" type="textarea" :rows="4" maxlength="1000" show-word-limit :placeholder="processDialogTitle + '说明'" />
      </el-form-item>
    </el-form>
    <template #footer>
      <template v-if="processDialogAction === 'SATISFACTION' && satisfactionReadonly">
        <el-button @click="processDialogVisible = false">关闭</el-button>
        <el-button type="primary" :disabled="!canVisitOrSatisfaction" @click="satisfactionReadonly = false">补登记</el-button>
      </template>
      <template v-else>
        <el-button @click="processDialogVisible = false">取消</el-button>
        <el-button
          :type="
            processDialogAction === 'TERMINATE'
              ? 'danger'
              : processDialogAction === 'REDISPATCH'
                ? 'warning'
                : 'primary'
          "
          :loading="processBusy"
          @click="submitProcessAction"
        >{{
          processDialogAction === 'TERMINATE'
            ? '确认终止'
            : processDialogAction === 'REDISPATCH'
              ? isInternalTicket
                ? '确认重新派发'
                : '确认重发'
              : '确认'
        }}</el-button>
      </template>
    </template>
  </el-dialog>
  <el-dialog v-model="phoneDialogVisible" :title="editingPhone ? '编辑电话号码' : '新增电话号码'" width="520px" append-to-body>
    <el-form label-width="82px">
      <el-form-item label="电话号码" required>
        <el-input v-model="phoneForm.phoneNumber" placeholder="请输入手机、座机或其他可呼叫号码" />
      </el-form-item>
      <el-form-item label="号码类型">
        <el-select v-model="phoneForm.phoneType" style="width: 100%">
          <el-option label="手机" value="MOBILE" />
          <el-option label="家庭电话" value="HOME" />
          <el-option label="工作电话" value="WORK" />
          <el-option label="其他" value="OTHER" />
        </el-select>
      </el-form-item>
      <el-form-item label="号码标签">
        <el-input v-model="phoneForm.phoneLabel" maxlength="32" placeholder="例如：本人、公司前台、家属" />
      </el-form-item>
      <el-form-item label="启用">
        <el-switch v-model="phoneForm.enabled" :disabled="Boolean(editingPhone?.primaryFlag)" />
      </el-form-item>
      <el-form-item label="主号码">
        <el-switch v-model="phoneForm.primaryFlag" :disabled="Boolean(editingPhone?.primaryFlag)" />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="phoneDialogVisible = false">取消</el-button>
      <el-button type="primary" :loading="phoneSubmitting" @click="submitPhone">保存</el-button>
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
          <span
            class="push-summary__urgency"
            :style="
              ticketDetail
                ? {
                    color: ticketDetail.urgencyColor || '#909399',
                    borderColor: `${ticketDetail.urgencyColor || '#909399'}55`,
                    backgroundColor: `${ticketDetail.urgencyColor || '#909399'}14`
                  }
                : undefined
            "
          >
            {{ ticketDetail?.urgencyName || '普通' }}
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
      <el-button type="primary" :loading="pushBusy" @click="confirmPushToSecondary">确认推送</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import {
  addCustomerFollowUp,
  addCustomerPhone,
  CustomerFollowUpVO,
  CustomerPhoneForm,
  CustomerPhoneVO,
  CustomerVO,
  deleteCustomerPhone,
  getCustomer,
  listCustomerFollowUps,
  setCustomerPrimaryPhone,
  updateCustomerPhone
} from '@/api/callcenter/customer';
import { ElDrawer, ElMessage, ElMessageBox } from 'element-plus';
import { getFormTemplate, listFormTemplates } from '@/api/callcenter/form-template';
import { FormBusinessType, FormField, FormTemplate } from '@/api/callcenter/form-template/types';
import {
  applyTicketProcess,
  armSimpleTicketCallback,
  armTicketAiCallback,
  getTicket,
  listTicketEvents,
  listTicketUrgencyLevels,
  type TicketProcessAction,
  type TicketProcessEventVO,
  type TicketUrgencyLevelVO,
  TicketVO
} from '@/api/callcenter/ticket';
import ImageUpload from '@/components/ImageUpload/index.vue';
import FileUpload from '@/components/FileUpload/index.vue';
import TicketCallbackDrawer from '@/views/callcenter/ticket/TicketCallbackDrawer.vue';
import { suggestVisitMode } from '@/utils/callcenter/water-collect-schema';
import DynamicFormSelect from '@/components/callcenter/DynamicFormSelect.vue';
import { listByIds } from '@/api/system/oss';
import { listCallRecords } from '@/api/callcenter/call-record';
import RecentCallerTags from '@/components/IncomingCallScreenPop/RecentCallerTags.vue';
import { hangupCauseLabel } from '@/api/callcenter/call-record/display';
import { CallDirection, CallRecordVO } from '@/api/callcenter/call-record/types';
import { resolveTicketVisitPhone, useAgentDialBus } from '@/composables/useAgentDial';
import {
  approveAgentAssistTicketDraft,
  getAgentAssist,
  regenerateAgentAssistSuggestion,
  streamAgentAssist,
  updateAgentAssistTicketDraft
} from '@/api/callcenter/agent-assist';
import type { AgentAssistDetailVO, AgentAssistSuggestionVO } from '@/api/callcenter/agent-assist/types';
import type { AiCallTranscriptSegmentVO } from '@/api/callcenter/ai-speech/types';
import type { AiTicketDraftVO } from '@/api/callcenter/ai-ticket-draft';
import { mergeConsecutiveAiSegments } from '@/utils/callcenter/transcript';
import {
  callSourceLabel,
  districtLabel,
  formatProcessEventContent,
  formatProcessEventTitle,
  parseProcessEventFields,
  visitNeedsFollowUp,
  processEventTypeLabel,
  ticketKindLabel,
  ticketStatusLabel,
  visitModeLabel,
  visitStatusLabel
} from '@/utils/callcenter/ticketLabels';
import {
  getWaterDispatchStatus,
  getWaterRuntimeMode,
  pushWaterSecondaryTicket,
  secondaryPushFriendlyMessage,
  queryWaterTicketStatus,
  WATER_DISPATCH_STEPS,
  type WaterTicketDispatchStatus
} from '@/api/callcenter/water-integration';
import {
  INTERNAL_DISPATCH_STEPS,
  formatNamePhone,
  canCloseInternalTicket,
  canOperateInternalTicket,
  isInternalHandlePath,
  isPipeNetworkDept,
  normalizeInternalNode
} from '@/utils/callcenter/ticketHandlePath';
import { useUserStore } from '@/store/modules/user';
import { useDict } from '@/utils/dict';
import { listDept } from '@/api/system/dept';
import type { DeptVO } from '@/api/system/dept/types';

const props = withDefaults(
  defineProps<{
    businessType: FormBusinessType;
    businessId?: string | number;
    businessCallId?: string;
    /** drawer=弹层；page=整页嵌入 */
    presentation?: 'drawer' | 'page';
  }>(),
  { presentation: 'drawer' }
);
const visible = defineModel<boolean>({ default: false });
const emit = defineEmits<{
  (e: 'dispatch-changed', status?: string): void;
  (e: 'process-done', payload?: { ticket?: TicketVO; action?: TicketProcessAction }): void;
}>();
const isPage = computed(() => props.presentation === 'page');
const shellBind = computed(() => {
  if (isPage.value) {
    return {
      class: [
        'business-detail-shell',
        'business-detail-shell--page',
        props.businessType === 'CUSTOMER' ? 'customer-detail-page' : 'ticket-detail-page'
      ]
    };
  }
  return {
    modelValue: visible.value,
    title: props.businessType === 'CUSTOMER' ? '客户详情' : '工单详情',
    size: props.businessType === 'CUSTOMER' ? 'min(1120px, 92vw)' : 'min(1180px, 94vw)',
    class: {
      'customer-detail-drawer': props.businessType === 'CUSTOMER',
      'ticket-detail-drawer': props.businessType === 'TICKET'
    },
    appendToBody: true
  };
});
const onShellVisible = (opened: boolean) => {
  if (!isPage.value) visible.value = opened;
};
const { water_district } = toRefs(useDict('water_district'));
const DISTRICT_FALLBACK = ['城东区', '城西区', '城北区', '城南新区', '经开区', '海湖新区', '生物园区', '装备园区', '多巴', '其他'];
const waterDistrictOptions = computed(() => {
  const list = water_district.value || [];
  if (!list.length) return DISTRICT_FALLBACK;
  return list.map((d: DictDataOption) => d.label);
});
const loading = ref(false);
const waterDispatch = ref<WaterTicketDispatchStatus>();
const waterStatusLoading = ref(false);
const waterConfigMode = ref<'MOCK' | 'REAL'>('REAL');
const pushBusy = ref(false);
const pushDialogVisible = ref(false);
const pushIssueText = ref('');
const pushDeptLabel = computed(() => {
  const ticket = ticketDetail.value;
  if (!ticket) return '未指定';
  return ticket.assignDeptName || ticket.suggestedDeptName || '未指定';
});
const pushDeptIsSuggested = computed(() => {
  const ticket = ticketDetail.value;
  return !!ticket && !ticket.assignDeptName && !!ticket.suggestedDeptName;
});

type DispatchAttachmentItem = { url: string; name: string; isImage: boolean };
const IMAGE_EXT_RE = /\.(png|jpe?g|gif|webp|bmp|svg)(\?.*)?$/i;
const parseDispatchAttachments = (raw?: string | null): DispatchAttachmentItem[] => {
  if (!raw?.trim()) return [];
  const text = raw.trim();
  const urls: string[] = [];
  if (text.startsWith('[')) {
    try {
      const parsed = JSON.parse(text);
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          if (typeof item === 'string' && item.trim()) urls.push(item.trim());
          else if (item && typeof item === 'object') {
            const url = String(item.url || item.fileUrl || item.path || item.href || '').trim();
            if (url) urls.push(url);
          }
        }
      }
    } catch {
      /* fall through to delimiter split */
    }
  }
  if (!urls.length) {
    for (const part of text.split(/[,;\n|]+/)) {
      const url = part.trim();
      if (url) urls.push(url);
    }
  }
  return urls.map((url) => {
    const clean = url.split('?')[0];
    const name = decodeURIComponent(clean.substring(clean.lastIndexOf('/') + 1) || '附件');
    return { url, name: name || '附件', isImage: IMAGE_EXT_RE.test(clean) || /picsum\.photos|placeholder|image/i.test(url) };
  });
};
const dispatchAttachmentItems = computed(() => parseDispatchAttachments(waterDispatch.value?.attachments));
const dispatchImageItems = computed(() => dispatchAttachmentItems.value.filter((item) => item.isImage));
const dispatchFileItems = computed(() => dispatchAttachmentItems.value.filter((item) => !item.isImage));
const dispatchImageUrls = computed(() => dispatchImageItems.value.map((item) => item.url));
const attachImageUrls = (items: Array<{ url: string; isImage: boolean }>) =>
  items.filter((item) => item.isImage && item.url).map((item) => item.url);
const dispatchFollowUps = computed(() => waterDispatch.value?.followUps?.filter((item) => item?.content || item?.attachments) || []);
const followUpAttachments = (item: { attachments?: string }) => parseDispatchAttachments(item?.attachments);
const processEvents = ref<TicketProcessEventVO[]>([]);
const processEventsLoading = ref(false);
const processBusy = ref(false);
const processDialogVisible = ref(false);
const opinionExpanded = ref(false);
const processDialogAction = ref<TicketProcessAction>('URGE');
const satisfactionReadonly = ref(false);
const processForm = reactive({
  content: '',
  visitMode: 'AI' as 'NONE' | 'MANUAL' | 'AI',
  satisfaction: '',
  customerOpinion: '',
  callerNumber: '',
  bizCategory: '',
  bizTopic: '',
  district: '',
  callReason: '',
  suggestedDeptName: '',
  suggestedDeptCode: '',
  imageIds: '',
  fileIds: ''
});
const editForm = reactive({
  contactName: '',
  accountNo: '',
  contactPhone: '',
  district: '',
  address: '',
  communityName: '',
  urgencyLevelId: '' as string | number,
  callSource: '',
  bizCategory: '',
  bizTopic: '',
  callReason: ''
});
const editTemplate = ref<FormTemplate>();
const editUrgencyOptions = ref<TicketUrgencyLevelVO[]>([]);
const resendDeptOptions = ref<DeptVO[]>([]);
const loadResendDepartments = async () => {
  try {
    const { data } = await listDept();
    const rows = Array.isArray(data) ? data : [];
    // Internal resend: only internal depts (exclude 管网管理部)
    resendDeptOptions.value = rows.filter(
      (item) => String(item.status ?? '0') === '0' && !isPipeNetworkDept(item.deptName)
    );
    syncSuggestedDept();
  } catch {
    resendDeptOptions.value = [];
  }
};
const syncSuggestedDept = () => {
  const code = String(processForm.suggestedDeptCode || '').trim();
  const name = String(processForm.suggestedDeptName || '').trim();
  const byId = resendDeptOptions.value.find((item) => String(item.deptId) === code);
  if (byId) {
    processForm.suggestedDeptCode = String(byId.deptId);
    processForm.suggestedDeptName = byId.deptName;
    return;
  }
  const byName = resendDeptOptions.value.find((item) => String(item.deptName || '').trim() === name);
  if (byName) {
    processForm.suggestedDeptCode = String(byName.deptId);
    processForm.suggestedDeptName = byName.deptName;
  }
};
const onResendDeptChange = (deptId?: string) => {
  if (!deptId) {
    processForm.suggestedDeptCode = '';
    processForm.suggestedDeptName = '';
    return;
  }
  const hit = resendDeptOptions.value.find((item) => String(item.deptId) === String(deptId));
  if (hit && isPipeNetworkDept(hit.deptName)) {
    ElMessage.warning('内部工单重发只能改内部部门，不能选择管网管理部');
    processForm.suggestedDeptCode = ticketDetail.value?.assignDeptCode
      ? String(ticketDetail.value.assignDeptCode)
      : '';
    processForm.suggestedDeptName = ticketDetail.value?.assignDeptName || '';
    return;
  }
  processForm.suggestedDeptCode = String(deptId);
  processForm.suggestedDeptName = hit?.deptName || '';
};
const onUrgeDeptChange = (deptId?: string) => {
  onResendDeptChange(deptId);
};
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
const editFieldList = computed(() => editTemplate.value?.fields || template.value?.fields || []);
const findEditField = (labels: string[], codes: string[]) =>
  editFieldList.value.find((field) => labels.includes(field.fieldName) || codes.includes(field.fieldCode));
const editFieldRaw = (labels: string[], codes: string[]) => {
  const field = findEditField(labels, codes);
  if (!field) return '';
  const raw = ticketDetail.value?.formData?.[field.fieldCode];
  if (raw == null || raw === '') return '';
  return Array.isArray(raw) ? raw.join('、') : String(raw);
};
const toEditOptions = (field?: FormField) =>
  (field?.options || []).map((item) => ({ label: item.label, value: item.value || item.label }));
const editDistrictOptions = computed(() => {
  const fromTemplate = toEditOptions(findEditField(['所属区域', '区域'], ['district', 'region']));
  if (fromTemplate.length) return fromTemplate;
  return waterDistrictOptions.value.map((item) => ({ label: item, value: item }));
});
const editSourceOptions = computed(() => {
  const fromTemplate = toEditOptions(findEditField(['工单来源', '来源'], ['callSource', 'sourceChannel', 'ticketSource']));
  if (fromTemplate.length) return fromTemplate;
  return [
    { label: '用户', value: 'USER' },
    { label: '12345', value: 'GOV_12345' },
    { label: '媒体', value: 'MEDIA' },
    { label: '部门', value: 'DEPT' }
  ];
});
const editCategoryOptions = computed(() => {
  const fromTemplate = toEditOptions(findEditField(['工单类别', '工单类型', '业务类型'], ['bizCategory', 'level1']));
  if (fromTemplate.length) return fromTemplate;
  return [
    { label: '业务咨询', value: '业务咨询' },
    { label: '业务报修', value:  '业务报修' },
    { label: '信息反馈', value: '信息反馈' },
    { label: '业务投诉', value: '业务投诉' }
  ];
});
const editTopicOptions = computed(() => {
  const field = findEditField(['工单主题', '业务主题'], ['bizTopic', 'level2']);
  const options = field?.options || [];
  const category = String(editForm.bizCategory || '').trim();
  const categoryLabel = editCategoryOptions.value.find((item) => item.value === category || item.label === category)?.label || category;
  const filtered = options.filter((item) => {
    const parents = item.parentOptionValues || [];
    return !parents.length || !category || parents.includes(category) || parents.includes(categoryLabel);
  });
  if (filtered.length) return filtered.map((item) => ({ label: item.label, value: item.value || item.label }));
  return [];
});
const onEditCategoryChange = () => {
  const values = editTopicOptions.value.map((item) => item.value);
  if (editForm.bizTopic && values.length && !values.includes(editForm.bizTopic)) {
    editForm.bizTopic = '';
  }
};
const fillEditForm = async () => {
  const ticket = ticketDetail.value;
  const templateId = ticket?.templateId;
  if (templateId) {
    try {
      editTemplate.value = (await getFormTemplate(templateId)).data;
    } catch {
      editTemplate.value = template.value;
    }
  } else {
    editTemplate.value = template.value;
  }
  try {
    editUrgencyOptions.value = (await listTicketUrgencyLevels()).data || [];
  } catch {
    editUrgencyOptions.value = [];
  }
  editForm.contactName = editFieldRaw(['联系人', '客户姓名'], ['contactName', 'customerName']);
  editForm.accountNo = String(ticket?.accountNo || editFieldRaw(['户号'], ['accountNo']) || '');
  editForm.contactPhone = editFieldRaw(['联系电话'], ['contactPhone', 'phone']) || String(ticket?.callerNumber || '');
  editForm.district = matchEditOption(
    editDistrictOptions.value,
    editFieldRaw(['所属区域', '区域'], ['district', 'region']) || String(ticket?.district || '')
  );
  editForm.address = editFieldRaw(['联系地址', '地址'], ['address', 'contactAddress']);
  editForm.communityName = editFieldRaw(['小区名称', '小区'], ['communityName', 'community', 'estateName']);
  editForm.urgencyLevelId = ticket?.urgencyLevelId != null && ticket.urgencyLevelId !== '' ? String(ticket.urgencyLevelId) : '';
  editForm.callSource = matchEditOption(
    editSourceOptions.value,
    editFieldRaw(['工单来源', '来源'], ['callSource', 'sourceChannel', 'ticketSource']) || String(ticket?.callSource || '')
  );
  editForm.bizCategory = matchEditOption(
    editCategoryOptions.value,
    editFieldRaw(['工单类别', '工单类型'], ['bizCategory', 'level1']) || String(ticket?.bizCategory || '')
  );
  editForm.bizTopic = matchEditOption(
    editTopicOptions.value,
    editFieldRaw(['工单主题', '业务主题'], ['bizTopic', 'level2']) || String(ticket?.bizTopic || '')
  );
  editForm.callReason = String(ticket?.callReason || editFieldRaw(['问题描述'], ['callReason', 'issueDescription']) || '');
};
const matchEditOption = (options: Array<{ label: string; value: string }>, raw?: string) => {
  const text = String(raw || '').trim();
  if (!text) return '';
  const label = districtLabel(text);
  const hit = options.find(
    (item) =>
      item.value === text ||
      item.label === text ||
      item.label === label ||
      districtLabel(item.value) === label ||
      districtLabel(item.label) === label ||
      item.value.toLowerCase() === text.toLowerCase()
  );
  return hit?.value || text;
};
getWaterRuntimeMode()
  .then((mode) => {
    waterConfigMode.value = mode;
  })
  .catch(() => undefined);
const detail = ref<CustomerVO | TicketVO>();
const template = ref<FormTemplate>();
const followUps = ref<CustomerFollowUpVO[]>([]);
const followUpContent = ref('');
const followUpSubmitting = ref(false);
const callRecords = ref<CallRecordVO[]>([]);
const activeTab = ref('followUp');
/** 工单详情：跟进 / 通话 Tab，避免左右对半分一空一满 */
const assistDetail = ref<AgentAssistDetailVO>();
const assistConnected = ref(false);
const ticketDraftApproving = ref(false);
const ticketDraftSaving = ref(false);
const ticketDraftEditing = ref(false);
const ticketDraftForm = ref<AiTicketDraftVO>();
const ticketDraftTemplate = ref<FormTemplate>();
const ticketDraftTemplateLoading = ref(false);
const selectedAssistSegmentId = ref<string | number>();
const assistTranscriptRef = ref<HTMLElement>();
const callsSectionRef = ref<HTMLElement>();
const sidePanelScrolling = ref(false);

const isSourceCallRecord = (item: CallRecordVO) => {
  const sourceId = String(detail.value?.sourceCallId || '').trim();
  if (!sourceId) return false;
  return String(item.businessCallId || '') === sourceId || String(item.id) === sourceId;
};

const scrollToCalls = () => {
  if (props.businessType === 'CUSTOMER') {
    activeTab.value = 'calls';
    return;
  }
  nextTick(() => {
    callsSectionRef.value?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  });
};

const phoneDialogVisible = ref(false);
const phoneSubmitting = ref(false);
const editingPhone = ref<CustomerPhoneVO>();
const phoneForm = reactive<CustomerPhoneForm>({
  phoneNumber: '',
  phoneType: 'MOBILE',
  phoneLabel: '',
  primaryFlag: false,
  enabled: true,
  sortOrder: 0
});
let scrollTimer: ReturnType<typeof setTimeout> | undefined;
let assistStreamController: AbortController | undefined;
let assistReconnectTimer: ReturnType<typeof setTimeout> | undefined;
let assistStreamCallId = '';
const customerDetail = computed(() => (props.businessType === 'CUSTOMER' ? (detail.value as CustomerVO | undefined) : undefined));
const ticketDetail = computed(() => (props.businessType === 'TICKET' ? (detail.value as TicketVO | undefined) : undefined));
const hasLongOpinion = computed(() => String(ticketDetail.value?.aiCustomerOpinion || '').trim().length > 80);
const isFormalTicket = computed(() => {
  const kind = ticketDetail.value?.ticketKind;
  return !kind || kind === 'formal';
});
/** 管网/二级不走内部签收派工；仅非管网 INTERNAL 才算内部单 */
const isInternalTicket = computed(() => {
  if (isPipeNetworkDept(ticketDetail.value?.assignDeptName)) return false;
  return isInternalHandlePath(ticketDetail.value?.handlePath);
});
const userStore = useUserStore();
const internalDeptOptions = computed(() => ({
  handlePath: ticketDetail.value?.handlePath,
  assignDeptName: ticketDetail.value?.assignDeptName,
  assignDeptCode: ticketDetail.value?.assignDeptCode,
  createDept: ticketDetail.value?.createDept,
  createBy: ticketDetail.value?.createBy,
  roles: userStore.roles,
  deptId: userStore.deptId,
  deptName: userStore.deptName,
  userId: userStore.userId
}));
const canOperateInternalTicketFlag = computed(() => {
  if (!isInternalTicket.value) return true;
  return canOperateInternalTicket(internalDeptOptions.value);
});
const canCloseInternalTicketFlag = computed(() => {
  if (!isInternalTicket.value) return true;
  return canCloseInternalTicket(internalDeptOptions.value);
});
const isSecondaryFormalTicket = computed(() => isFormalTicket.value && !isInternalTicket.value);
const formatInternalTime = (value?: string) => {
  const text = String(value || '').trim();
  if (!text) return '-';
  return text.replace('T', ' ').slice(0, 19);
};
const hasInternalHandleContent = computed(() => {
  const t = ticketDetail.value;
  if (!t) return false;
  return Boolean(
    t.dispatchPerson ||
      t.dispatchAt ||
      t.signPerson ||
      t.signTime ||
      t.assignTime ||
      t.internalHandlerName ||
      t.responsiblePhone ||
      t.expectedArrivalAt ||
      t.arrivalAt ||
      t.skipArrival ||
      t.processAt ||
      t.completeAt ||
      t.eventCause ||
      t.handleMeasure ||
      t.handleResult ||
      t.reportSummary ||
      t.reportTime ||
      t.arrivalAttachments ||
      t.handleAttachments ||
      t.completeAttachments ||
      (t.internalFollowUps && t.internalFollowUps.length)
  );
});
const internalFollowUps = computed(
  () => ticketDetail.value?.internalFollowUps?.filter((item) => item?.content || item?.attachments) || []
);

/** 内部附件存的是 MinIO OSS ID，展示前解析为可访问 URL */
const internalOssById = ref<Record<string, { url: string; name: string; isImage: boolean }>>({});
const collectOssIds = (...raws: Array<string | undefined | null>) => {
  const ids = new Set<string>();
  const pushToken = (token: string) => {
    const id = String(token || '').trim();
    if (!id || id.startsWith('http') || id.startsWith('/') || id.startsWith('[')) return;
    // 纯数字或雪花 ID
    if (/^\d+$/.test(id)) ids.add(id);
  };
  for (const raw of raws) {
    const text = String(raw || '').trim();
    if (!text) continue;
    if (text.startsWith('[')) {
      try {
        const arr = JSON.parse(text);
        if (Array.isArray(arr)) {
          arr.forEach((item) => pushToken(String(item)));
          continue;
        }
      } catch {
        // fall through to split
      }
    }
    text.split(/[,;\s]+/).forEach((part) => pushToken(part));
  }
  return [...ids];
};
const resolveInternalOssAttachments = async () => {
  const t = ticketDetail.value;
  if (!t || !isInternalTicket.value) {
    internalOssById.value = {};
    return;
  }
  const followIds = (t.internalFollowUps || []).flatMap((item) => collectOssIds(item.attachments));
  const eventIds = processEvents.value.flatMap((item) => collectOssIds(extractProcessEventAttachments(item)));
  const ids = collectOssIds(t.arrivalAttachments, t.handleAttachments, t.completeAttachments, ...followIds, ...eventIds);
  if (!ids.length) {
    internalOssById.value = {};
    return;
  }
  try {
    const { data } = await listByIds(ids.join(','));
    const map: Record<string, { url: string; name: string; isImage: boolean }> = {};
    for (const oss of data || []) {
      const id = String(oss.ossId);
      const url = String(oss.url || '').trim();
      if (!url) continue;
      const name = String(oss.originalName || oss.fileName || id);
      const suffix = String(oss.fileSuffix || name);
      map[id] = {
        url,
        name,
        isImage: IMAGE_EXT_RE.test(suffix) || IMAGE_EXT_RE.test(name) || IMAGE_EXT_RE.test(url)
      };
    }
    internalOssById.value = map;
  } catch {
    internalOssById.value = {};
  }
};
const mapOssIdsToItems = (raw?: string | null) => {
  const ids = collectOssIds(raw);
  if (!ids.length) {
    // 兼容已是完整 URL 的历史数据
    return parseDispatchAttachments(raw);
  }
  return ids
    .map((id) => internalOssById.value[id])
    .filter(Boolean) as Array<{ url: string; name: string; isImage: boolean }>;
};
const internalArrivalAttachItems = computed(() => mapOssIdsToItems(ticketDetail.value?.arrivalAttachments));
const internalHandleAttachItems = computed(() => mapOssIdsToItems(ticketDetail.value?.handleAttachments));
const internalCompleteAttachItems = computed(() => mapOssIdsToItems(ticketDetail.value?.completeAttachments));
const internalArrivalImageUrls = computed(() => attachImageUrls(internalArrivalAttachItems.value));
const internalHandleImageUrls = computed(() => attachImageUrls(internalHandleAttachItems.value));
const internalCompleteImageUrls = computed(() => attachImageUrls(internalCompleteAttachItems.value));
const internalFollowAttachItems = (item: { attachments?: string }) => mapOssIdsToItems(item?.attachments);

watch(
  () => [
    ticketDetail.value?.id,
    ticketDetail.value?.arrivalAttachments,
    ticketDetail.value?.handleAttachments,
    ticketDetail.value?.completeAttachments,
    ticketDetail.value?.internalFollowUps,
    processEvents.value
  ],
  () => {
    void resolveInternalOssAttachments();
  },
  { deep: true, immediate: true }
);
const hasInternalCloseBlock = computed(() => {
  const t = ticketDetail.value;
  if (!t) return false;
  return Boolean(
    t.arrivalOnTime ||
      t.overtimeFlag ||
      t.qualifiedFlag ||
      t.misjudgedFlag ||
      t.resentFlag ||
      t.terminatedFlag ||
      t.urgedFlag ||
      t.closeSatisfaction ||
      t.closedAt ||
      t.resolvedAt ||
      t.closerName ||
      t.closeResponsibility ||
      t.workHours != null ||
      t.closeUserOpinion ||
      t.closeRemark ||
      (t.arrivalAt && t.dispatchAt)
  );
});
const parseTicketTime = (value?: string) => {
  const text = String(value || '').trim();
  if (!text) return NaN;
  const normalized = text.replace('T', ' ');
  const ts = Date.parse(normalized);
  return Number.isNaN(ts) ? Date.parse(text) : ts;
};
const internalOvertimeDuration = computed(() => {
  const t = ticketDetail.value;
  if (!t || t.skipArrival) return '';
  const start = parseTicketTime(t.dispatchAt || t.createTime);
  const end = parseTicketTime(t.arrivalAt);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return '';
  const minutes = Math.max(0, Math.round((end - start) / 60000));
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours <= 0) return `${rest}分钟`;
  return rest ? `${hours}小时${rest}分钟` : `${hours}小时`;
});
const currentDispatchStatus = computed(() => {
  if (!isFormalTicket.value) return '—';
  if (isInternalTicket.value) {
    return normalizeInternalNode(
      ticketDetail.value?.dispatchStatus || ticketDetail.value?.currentNodeName || '待签收'
    );
  }
  if (waterDispatch.value?.status) return waterDispatch.value.status;
  if (ticketDetail.value?.dispatchStatus) return ticketDetail.value.dispatchStatus;
  if (ticketDetail.value?.externalTicketNo) return '待签收';
  return '未推送';
});
const displayDispatchStatus = computed(() =>
  currentDispatchStatus.value === '上报' ? '待办结' : currentDispatchStatus.value
);
const internalStepActive = computed(() => {
  const status = currentDispatchStatus.value;
  if (status === '办结') return INTERNAL_DISPATCH_STEPS.length;
  if (status === '上报') return INTERNAL_DISPATCH_STEPS.indexOf('办结');
  const index = INTERNAL_DISPATCH_STEPS.indexOf(status as (typeof INTERNAL_DISPATCH_STEPS)[number]);
  return index < 0 ? 0 : index;
});
const dispatchStepActive = computed(() => {
  const status = currentDispatchStatus.value;
  if (status === '办结') return WATER_DISPATCH_STEPS.length;
  if (status === '上报') return WATER_DISPATCH_STEPS.indexOf('办结');
  const index = WATER_DISPATCH_STEPS.indexOf(status as (typeof WATER_DISPATCH_STEPS)[number]);
  return index < 0 ? 0 : index;
});
const canProcessTicket = computed(() => {
  const status = ticketDetail.value?.ticketStatus;
  return status === 'OPEN' || status === 'PROCESSING';
});
/** 催办/重发/终止：二级已推送；内部正式单本系统落库 */
const canSecondarySync = computed(() => {
  if (!canProcessTicket.value || !isSecondaryFormalTicket.value) return false;
  const status = currentDispatchStatus.value;
  if (status === '未推送' || status === '—' || status === '办结' || status === '终止') return false;
  return Boolean(ticketDetail.value?.externalTicketNo || waterDispatch.value?.externalTicketNo);
});
const canInternalSecondaryOps = computed(() => {
  if (!canCloseInternalTicketFlag.value || !isInternalTicket.value || !isFormalTicket.value || !canProcessTicket.value) return false;
  const status = currentDispatchStatus.value;
  return status !== '办结' && status !== '终止' && ticketDetail.value?.terminatedFlag !== '是';
});
const canEditInternalTicket = computed(() => canInternalSecondaryOps.value);
const canUrgeOrResend = computed(() => isInternalTicket.value && canInternalSecondaryOps.value);
const canTerminateFormal = computed(() =>
  isInternalTicket.value
    ? canInternalSecondaryOps.value
    : isFormalTicket.value
      ? canSecondarySync.value
      : canProcessTicket.value
);
const canRedispatchFormal = computed(() => {
  if (!isFormalTicket.value) return false;
  if (isInternalTicket.value && !canCloseInternalTicketFlag.value) return false;
  const status = currentDispatchStatus.value;
  return status === '终止' || ticketDetail.value?.terminatedFlag === '是';
});
const showSecondaryOps = computed(
  () => isSecondaryFormalTicket.value || (isInternalTicket.value && isFormalTicket.value)
);
const secondaryOpsDisabledHint = computed(() => {
  if (isInternalTicket.value) {
    return canInternalSecondaryOps.value ? '' : '内部工单已结束，不可催办/重发/终止';
  }
  return canSecondarySync.value ? '填错请终止后重发' : '仅已推送二级且未办结/终止的正式单可终止';
});
/** 正式单上报后才可回访/满意度；内部单上报/处理中也可；简易/反馈不限制 */
const canVisitOrSatisfaction = computed(() => {
  if (isInternalTicket.value && !canCloseInternalTicketFlag.value) return false;
  if (!isFormalTicket.value) return true;
  const status = currentDispatchStatus.value || '';
  if (isInternalTicket.value) {
    return status === '上报' || status === '处理中' || status === '办结' || status === '已办结';
  }
  return status.includes('上报') || status === '办结' || status === '已办结';
});
const dispatchStatusTagType = (status?: string): 'primary' | 'success' | 'warning' | 'info' | 'danger' => {
  if (status === '办结') return 'success';
  if (status === '终止' || status === '未推送') return 'info';
  if (status === '待签收' || status === '上报') return 'warning';
  if (status === '处理中' || status === '进场' || status === '派工' || status === '已签收') return 'primary';
  return 'info';
};
const processDialogTitle = computed(() => {
  if (processDialogAction.value === 'SATISFACTION') {
    if (satisfactionReadonly.value) return '查看回访结果';
    return String(ticketDetail.value?.visitMode || '').toUpperCase() === 'MANUAL' ? '登记人工回访结果' : '满意度/客户意见';
  }
  const map: Partial<Record<TicketProcessAction, string>> = {
    URGE: '催办',
    RESEND: '重发',
    TERMINATE: '终止工单',
    REDISPATCH: isInternalTicket.value ? '重新派发' : '重发',
    FOLLOW: isInternalTicket.value ? '跟进' : '跟进·新诉求',
    EDIT: '修改工单'
  };
  return map[processDialogAction.value] || processEventTypeLabel(processDialogAction.value);
});
const processDialogSub = computed(() => {
  if (processDialogAction.value === 'SATISFACTION') {
    return satisfactionReadonly.value ? '查看已登记的回访结果' : '登记满意度与客户意见';
  }
  if (processDialogAction.value === 'REDISPATCH') {
    return isInternalTicket.value ? '重开为待签收，可再次内部派工' : '重开后可再次推送二级';
  }
  if (isInternalTicket.value) {
    if (processDialogAction.value === 'URGE') return '本系统记催办，不推二级';
    if (processDialogAction.value === 'RESEND') return '退回待签收，可改转办部门后重新办理';
    if (processDialogAction.value === 'TERMINATE') return '本系统终止关单';
    if (processDialogAction.value === 'FOLLOW') return '记录办理进展，环节不变';
    if (processDialogAction.value === 'EDIT') return '修改受理信息，不改变当前办理环节';
  }
  if (processDialogAction.value === 'URGE') return '写入催办并同步二级';
  if (processDialogAction.value === 'RESEND') return '补充说明并同步二级';
  if (processDialogAction.value === 'TERMINATE') return '填错或不再办理时终止二级工单，终止后可重发再推送';
  if (processDialogAction.value === 'FOLLOW') return '追加新诉求；已推二级时同步客户';
  return '填写说明后提交';
});
const secondaryOpHint = computed(() => {
  if (processDialogAction.value === 'REDISPATCH') {
    return isInternalTicket.value
      ? '终止单将重开为「待签收」，清空本轮办理进度后可再次签收/派工。'
      : '终止后重发：清空外业单号并回到待处理，请再点「推送二级部门」。';
  }
  if (isInternalTicket.value) {
    if (processDialogAction.value === 'URGE') {
      return '用户再来电催进度时使用。记催办标记与过程记录，责任人继续按当前环节办理。';
    }
    if (processDialogAction.value === 'RESEND') {
      return '办理不正确时重发：退回「待签收」，可改内部转办部门（不可选管网）；清空进度并通知目标部门后将返回列表。';
    }
    if (processDialogAction.value === 'FOLLOW') {
      return '记录部门办理进展，环节不变，可上传图片与附件。';
    }
    return '用户明确不需要再处理时终止：本系统直接关单，环节显示已终止。';
  }
  if (processDialogAction.value === 'URGE') {
    return '用户再来电催进度：主流程不变，写入催办子表并同步二级。';
  }
  if (processDialogAction.value === 'RESEND') {
    return '办理不正确：原办理环节不变，子表补充新说明并同步二级。';
  }
  if (processDialogAction.value === 'FOLLOW') {
    return '用户再来电提出新诉求：追加跟进记录；正式单已推二级时同步客户。';
  }
  return '填错或不再办理时终止：关闭当前二级工单。终止后可重发并再次推送。';
});
const agentDialBus = useAgentDialBus();
const businessCallId = computed(() => props.businessCallId?.trim() || '');
const assistSegments = computed(() => mergeConsecutiveAiSegments(assistDetail.value?.transcriptSegments || []));
const selectedCustomerSegment = computed(() =>
  assistSegments.value.find((item) => String(item.id) === String(selectedAssistSegmentId.value) && item.speaker === 'CUSTOMER')
);
const selectedSuggestion = computed(() =>
  assistDetail.value?.suggestions.find((item) => String(item.transcriptSegmentId) === String(selectedAssistSegmentId.value))
);
const draftFieldName = (code: string) => ticketDraftTemplate.value?.fields.find((field) => field.fieldCode === code)?.fieldName || code;
const draftMissingFieldNames = computed(() => (assistDetail.value?.ticketDraft?.missingFields || []).map(draftFieldName));
const emptyDraftValue = (value: unknown) =>
  value === null || value === undefined || (typeof value === 'string' && !value.trim()) || (Array.isArray(value) && !value.length);
const draftLocalMissingFields = computed(() =>
  (ticketDraftTemplate.value?.fields || [])
    .filter((field) => field.required && emptyDraftValue(ticketDraftForm.value?.formData?.[field.fieldCode]))
    .map((field) => field.fieldCode)
);
const draftLocalMissingFieldNames = computed(() => draftLocalMissingFields.value.map(draftFieldName));

const assistSpeakerLabel = (speaker?: string) => ({ CUSTOMER: '客户', AGENT: '坐席', AI: '智能体' })[speaker || ''] || '通话方';
const assistSourceLabel = (source?: string) => {
  if (!source) return '';
  if (source.startsWith('FAQ')) return 'FAQ';
  if (source === 'DOCUMENT') return '知识文档';
  if (source === 'MODEL') return '模型建议';
  return source;
};

const chooseLatestCustomerSegment = () => {
  const customers = assistSegments.value.filter((item) => item.speaker === 'CUSTOMER');
  if (!customers.length) return;
  const selectedStillExists = customers.some((item) => String(item.id) === String(selectedAssistSegmentId.value));
  if (!selectedStillExists || selectedAssistSegmentId.value === undefined) {
    selectedAssistSegmentId.value = customers[customers.length - 1].id;
  }
};

const loadAssist = async () => {
  if (!businessCallId.value) {
    assistDetail.value = undefined;
    return;
  }
  const nextDetail = (await getAgentAssist(businessCallId.value)).data;
  const previousDraftId = assistDetail.value?.ticketDraft?.id;
  assistDetail.value = nextDetail;
  const draft = nextDetail.ticketDraft;
  if (draft?.ticketTemplateId != null) await loadTicketDraftTemplate(draft.ticketTemplateId);
  if (!draft || draft.status === 'CREATED' || (ticketDraftEditing.value && String(previousDraftId) !== String(draft.id))) {
    cancelTicketDraftEdit();
  }
  chooseLatestCustomerSegment();
  await nextTick();
  assistTranscriptRef.value?.scrollTo({ top: assistTranscriptRef.value.scrollHeight, behavior: 'smooth' });
};

const selectAssistSegment = (segment: AiCallTranscriptSegmentVO) => {
  if (segment.speaker === 'CUSTOMER') selectedAssistSegmentId.value = segment.id;
};

const copySuggestion = async (content?: string) => {
  if (!content) return;
  await navigator.clipboard.writeText(content);
  ElMessage.success('建议话术已复制');
};

const regenerateSuggestion = async (suggestion: AgentAssistSuggestionVO) => {
  if (!businessCallId.value) return;
  await regenerateAgentAssistSuggestion(businessCallId.value, suggestion.id);
  await loadAssist();
};

const loadTicketDraftTemplate = async (templateId: string | number) => {
  if (String(ticketDraftTemplate.value?.id) === String(templateId)) return;
  ticketDraftTemplateLoading.value = true;
  try {
    ticketDraftTemplate.value = (await getFormTemplate(templateId)).data;
  } finally {
    ticketDraftTemplateLoading.value = false;
  }
};

const cloneTicketDraft = (draft: AiTicketDraftVO): AiTicketDraftVO => ({
  ...draft,
  formData: JSON.parse(JSON.stringify(draft.formData || {}))
});

const normalizeDraftCollectionFields = () => {
  if (!ticketDraftForm.value) return;
  for (const field of ticketDraftTemplate.value?.fields || []) {
    if (['CHECKBOX', 'MULTI_SELECT'].includes(field.fieldType) && !Array.isArray(ticketDraftForm.value.formData[field.fieldCode])) {
      ticketDraftForm.value.formData[field.fieldCode] = [];
    }
  }
};

const beginTicketDraftEdit = async () => {
  const draft = assistDetail.value?.ticketDraft;
  if (!draft || draft.status === 'CREATED') return;
  await loadTicketDraftTemplate(draft.ticketTemplateId);
  ticketDraftForm.value = cloneTicketDraft(draft);
  normalizeDraftCollectionFields();
  ticketDraftEditing.value = true;
};

const cancelTicketDraftEdit = () => {
  ticketDraftEditing.value = false;
  ticketDraftForm.value = undefined;
};

const saveLiveTicketDraft = async (showMessage = true) => {
  const draft = ticketDraftForm.value;
  if (!draft || !businessCallId.value) return undefined;
  if (!draft.title?.trim()) {
    ElMessage.warning('请填写工单标题');
    return undefined;
  }
  ticketDraftSaving.value = true;
  try {
    const response = await updateAgentAssistTicketDraft(businessCallId.value, draft.id, {
      version: draft.version,
      title: draft.title.trim(),
      summary: draft.summary?.trim(),
      formData: draft.formData
    });
    const saved = response.data;
    if (assistDetail.value) assistDetail.value.ticketDraft = saved;
    ticketDraftForm.value = cloneTicketDraft(saved);
    normalizeDraftCollectionFields();
    if (showMessage) ElMessage.success('工单草稿已保存');
    return saved;
  } finally {
    ticketDraftSaving.value = false;
  }
};

const saveAndApproveLiveTicketDraft = async () => {
  if (draftLocalMissingFields.value.length) {
    ElMessage.warning(`请先补齐必填字段：${draftLocalMissingFieldNames.value.join('、')}`);
    return;
  }
  await ElMessageBox.confirm('确认保存当前内容并创建正式工单吗？', '确认建单', { type: 'warning' });
  ticketDraftApproving.value = true;
  try {
    const saved = await saveLiveTicketDraft(false);
    if (!saved || !businessCallId.value) return;
    await approveAgentAssistTicketDraft(businessCallId.value, saved.id, saved.version);
    ElMessage.success('正式工单已创建');
    cancelTicketDraftEdit();
    await Promise.all([loadAssist(), loadDetail()]);
  } finally {
    ticketDraftApproving.value = false;
  }
};

const approveLiveTicketDraft = async () => {
  const draft = assistDetail.value?.ticketDraft;
  if (!draft || !businessCallId.value || draft.missingFields?.length) return;
  await ElMessageBox.confirm('确认使用当前智能体草稿创建正式工单吗？', '确认建单', { type: 'warning' });
  ticketDraftApproving.value = true;
  try {
    await approveAgentAssistTicketDraft(businessCallId.value, draft.id, draft.version);
    ElMessage.success('正式工单已创建');
    await Promise.all([loadAssist(), loadDetail()]);
  } finally {
    ticketDraftApproving.value = false;
  }
};

const stopAssistStream = () => {
  if (assistReconnectTimer) clearTimeout(assistReconnectTimer);
  assistReconnectTimer = undefined;
  assistStreamController?.abort();
  assistStreamController = undefined;
  assistStreamCallId = '';
  assistConnected.value = false;
};

const startAssistStream = () => {
  stopAssistStream();
  const callId = businessCallId.value;
  if (!callId || !(isPage.value || visible.value)) return;
  assistStreamCallId = callId;
  const connect = () => {
    if (assistStreamCallId !== callId || !(isPage.value || visible.value)) return;
    const controller = new AbortController();
    assistStreamController = controller;
    streamAgentAssist(
      callId,
      (event) => {
        if (event === 'connected') assistConnected.value = true;
        if (event === 'segment' || event === 'suggestion' || event === 'ticket-draft') void loadAssist();
      },
      controller.signal
    )
      .catch((error) => {
        if (error?.name !== 'AbortError') console.warn('Agent assist stream disconnected', error);
      })
      .finally(() => {
        assistConnected.value = false;
        if (controller.signal.aborted || assistStreamCallId !== callId || !(isPage.value || visible.value)) return;
        assistReconnectTimer = setTimeout(connect, 1500);
      });
  };
  connect();
};

const displayValue = (value: unknown, field?: FormField) => {
  if (value === null || value === undefined || value === '') return '-';
  const displayItem = (item: unknown) => field?.options.find((option) => String(option.value) === String(item))?.label || String(item);
  return Array.isArray(value) ? value.map(displayItem).join('、') : displayItem(value);
};
/** 表单无值时按转派策略 fieldCode 用工单投影列兜底（禁止中文名猜字段） */
const ticketFormFallbackValue = (field: FormField) => {
  const ticket = ticketDetail.value;
  if (!ticket) return undefined;
  const code = String(field.fieldCode || '').trim();
  if (!code) return undefined;
  const mapping = ticket.fieldMapping || {};
  if (mapping.accountField === code || code === 'accountNo') return ticket.accountNo;
  if (mapping.regionField === code || code === 'district' || code === 'region') return ticket.district;
  if (mapping.reasonField === code || code === 'callReason' || code === 'issueDescription') return ticket.callReason;
  if (mapping.categoryField === code || code === 'bizCategory' || code === 'level1') {
    return ticket.bizCategoryLabel || ticket.bizCategory;
  }
  if (mapping.topicField === code || code === 'bizTopic' || code === 'level2') {
    return ticket.bizTopicLabel || ticket.bizTopic;
  }
  if (mapping.phoneField === code || code === 'callerNumber' || code === 'contactPhone' || code === 'phone') {
    return ticket.callerNumber;
  }
  if (code === 'callSource' || code === 'sourceChannel') return callSourceLabel(ticket.callSource);
  return undefined;
};
const WIDE_FIELD_CODES = new Set([
  'callReason',
  'issueDescription',
  'description',
  'remark',
  'problemDesc',
  'problemDescription'
]);
const isWideCustomField = (field: FormField, text: string) => {
  const code = String(field.fieldCode || '').trim();
  const name = String(field.fieldName || '');
  return (
    field.fieldType === 'TEXTAREA' ||
    field.fieldType === 'FILE' ||
    (field.layoutSpan || 12) >= 24 ||
    WIDE_FIELD_CODES.has(code) ||
    /描述|备注|说明|意见|内容|详情/.test(name) ||
    text.length > 36
  );
};
const customFields = computed(() => {
  const formData = detail.value?.formData || {};
  const items = (template.value?.fields || [])
    .filter((field) => field.enabled !== false)
    .map((field) => {
      const raw = formData[field.fieldCode];
      const empty = raw === null || raw === undefined || raw === '' || (Array.isArray(raw) && !raw.length);
      const fallback = props.businessType === 'TICKET' && empty ? ticketFormFallbackValue(field) : undefined;
      const valueSource = empty && fallback !== undefined && fallback !== '' ? fallback : raw;
      const text =
        valueSource === null || valueSource === undefined
          ? ''
          : Array.isArray(valueSource)
            ? valueSource.join('、')
            : String(valueSource);
      const wide = isWideCustomField(field, text);
      return {
        code: field.fieldCode,
        label: field.fieldName,
        value: displayValue(valueSource, field),
        rawValue: raw,
        fieldType: field.fieldType,
        wide
      };
    });
  // 短字段先排两列；长文本整行放最后，避免和「小区名称」并排撑高空白
  const compact = items.filter((item) => !item.wide);
  const wide = items.filter((item) => item.wide);
  return [...compact, ...wide];
});

/** 页模式「来电信息」已展示的字段，避免在「其他字段」重复 */
const INTAKE_SHOWN_CODES = new Set([
  'callSource',
  'sourceChannel',
  'callerNumber',
  'accountNo',
  'contactName',
  'customerName',
  'contactPhone',
  'phone',
  'address',
  'contactAddress',
  'communityName',
  'community',
  'estateName',
  'district',
  'region',
  'bizCategory',
  'ticketCategory',
  'category',
  'bizTopic',
  'ticketSubject',
  'subject',
  'callReason',
  'issueDescription'
]);
const INTAKE_SHOWN_LABELS = new Set([
  '工单来源',
  '来源',
  '来电号码',
  '户号',
  '联系人',
  '联系电话',
  '地址',
  '联系地址',
  '小区名称',
  '小区',
  '所属区域',
  '区域',
  '工单类别',
  '工单类型',
  '业务类别',
  '工单主题',
  '业务主题',
  '二级主题',
  '问题描述'
]);
const hasDisplayText = (value?: unknown) => {
  const text = value == null ? '' : String(value).trim();
  return Boolean(text && text !== '-' && text !== '—');
};
/** 关键字段始终占位展示，空值用 -，避免整行消失 */
const displayOrDash = (value?: unknown) => (hasDisplayText(value) ? String(value).trim() : '-');
const intakeDisplay = (codes: string[], labels: string[] = []) => {
  const hit = customFields.value.find(
    (field) => codes.includes(field.code) || labels.includes(field.label)
  );
  const text = hit?.value == null ? '' : String(hit.value).trim();
  return text && text !== '-' ? text : '-';
};
/** 优先模版「工单来源」填写值（如市政府），再回退系统来电渠道码 */
const intakeCallSourceDisplay = () => {
  const byLabel = customFields.value.find((field) => field.label === '工单来源' || field.label === '来源');
  if (byLabel?.value && byLabel.value !== '-') return byLabel.value;
  const byCode = intakeDisplay(['callSource', 'sourceChannel', 'ticketSource'], []);
  if (byCode && byCode !== '-') return byCode;
  return callSourceLabel(ticketDetail.value?.callSource);
};
const intakeAccountNo = computed(() =>
  ticketDetail.value?.accountNo || intakeDisplay(['accountNo'], ['户号'])
);
const intakeContactName = computed(() => intakeDisplay(['contactName', 'customerName'], ['联系人']));
const intakeContactPhone = computed(
  () => intakeDisplay(['contactPhone', 'phone'], ['联系电话']) || ticketDetail.value?.callerNumber || '-'
);
const intakeAddress = computed(() => intakeDisplay(['address', 'contactAddress'], ['地址', '联系地址']));
const intakeCommunity = computed(() =>
  intakeDisplay(['communityName', 'community', 'estateName'], ['小区名称', '小区'])
);
const intakeDistrict = computed(() =>
  districtLabel(ticketDetail.value?.district || intakeDisplay(['district', 'region'], ['所属区域', '区域']))
);
const intakeBizCategory = computed(
  () =>
    ticketDetail.value?.bizCategoryLabel ||
    ticketDetail.value?.bizCategory ||
    intakeDisplay(['bizCategory', 'ticketCategory', 'category'], ['工单类型', '工单类别', '业务类别'])
);
const intakeBizTopic = computed(
  () =>
    ticketDetail.value?.bizTopicLabel ||
    ticketDetail.value?.bizTopic ||
    intakeDisplay(['bizTopic', 'ticketSubject', 'subject'], ['业务主题', '工单主题', '二级主题'])
);
const intakeProblem = computed(
  () => ticketDetail.value?.callReason || intakeDisplay(['callReason', 'issueDescription'], ['问题描述'])
);
const extraCustomFields = computed(() =>
  customFields.value.filter(
    (field) => !INTAKE_SHOWN_CODES.has(field.code) && !INTAKE_SHOWN_LABELS.has(field.label)
  )
);
/** 页模式：空值 / 「-」不展示，减少无信息噪声 */
const visibleExtraCustomFields = computed(() =>
  extraCustomFields.value.filter((field) => field.fieldType === 'FILE' || hasDisplayText(field.value))
);
const showVisitInfoPanel = computed(() => {
  const ticket = ticketDetail.value;
  if (!ticket) return false;
  const mode = String(ticket.visitMode || '').toUpperCase();
  if (mode && mode !== 'NONE') return true;
  const status = String(normalizedVisitStatus.value || '').toUpperCase();
  if (status && status !== 'NONE') return true;
  return hasDisplayText(ticket.aiSatisfaction) || hasDisplayText(ticket.aiCustomerOpinion);
});
const hasDispatchCloseBlock = computed(() => {
  const d = waterDispatch.value;
  if (!d) return false;
  return Boolean(
    d.arrivalOnTime ||
      d.overtime ||
      d.qualified ||
      d.misjudged ||
      d.resent ||
      d.terminated ||
      d.urged ||
      d.satisfaction ||
      d.closeTime ||
      d.closer ||
      d.responsibility ||
      d.workHours != null ||
      d.userOpinion ||
      d.remark
  );
});

const phoneTypeLabel = (type?: string) => ({ MOBILE: '手机', HOME: '家庭', WORK: '工作', OTHER: '其他' })[type || 'OTHER'] || '其他';

const openPhoneDialog = (phone?: CustomerPhoneVO) => {
  editingPhone.value = phone;
  phoneForm.phoneNumber = phone?.phoneNumber || '';
  phoneForm.phoneType = phone?.phoneType || 'MOBILE';
  phoneForm.phoneLabel = phone?.phoneLabel || '';
  phoneForm.primaryFlag = Boolean(phone?.primaryFlag);
  phoneForm.enabled = phone?.enabled ?? true;
  phoneForm.sortOrder = phone?.sortOrder || 0;
  phoneDialogVisible.value = true;
};

const submitPhone = async () => {
  if (!props.businessId || !phoneForm.phoneNumber.trim()) {
    ElMessage.warning('电话号码不能为空');
    return;
  }
  phoneSubmitting.value = true;
  try {
    if (editingPhone.value) {
      await updateCustomerPhone(props.businessId, editingPhone.value.id, { ...phoneForm });
    } else {
      await addCustomerPhone(props.businessId, { ...phoneForm });
    }
    ElMessage.success(editingPhone.value ? '电话号码已更新' : '电话号码已添加');
    phoneDialogVisible.value = false;
    await loadDetail();
  } finally {
    phoneSubmitting.value = false;
  }
};

const makePrimaryPhone = async (phone: CustomerPhoneVO) => {
  if (!props.businessId) return;
  await setCustomerPrimaryPhone(props.businessId, phone.id);
  ElMessage.success('主号码已更新');
  await loadDetail();
};

const removePhone = async (phone: CustomerPhoneVO) => {
  if (!props.businessId) return;
  await ElMessageBox.confirm(`确认删除电话号码 ${phone.phoneNumber}？`, '删除电话号码', { type: 'warning' });
  await deleteCustomerPhone(props.businessId, phone.id);
  ElMessage.success('电话号码已删除');
  await loadDetail();
};

const handlePhoneCommand = async (command: string, phone: CustomerPhoneVO) => {
  if (command === 'PRIMARY') {
    await makePrimaryPhone(phone);
    return;
  }
  if (command === 'DELETE') await removePhone(phone);
};

const requestDialPhone = async (phone: CustomerPhoneVO) => {
  if (!phone.enabled) return;
  try {
    await ElMessageBox.confirm(`确认拨打 ${phone.phoneNumber}？`, '拨打客户电话', {
      type: 'info',
      confirmButtonText: '立即拨打',
      cancelButtonText: '取消'
    });
  } catch {
    return;
  }
  agentDialBus.emit({
    destination: phone.phoneNumber,
    customerId: props.businessId,
    source: 'CUSTOMER_DETAIL'
  });
};

const loadFollowUps = async () => {
  if (props.businessType !== 'CUSTOMER' || !props.businessId) return;
  followUps.value = (await listCustomerFollowUps(props.businessId)).data;
};
let callRecordRequest = 0;
const loadCallRecords = async () => {
  const request = ++callRecordRequest;
  if (!props.businessId) {
    callRecords.value = [];
    return;
  }
  // 工单：只展示已关联通话（真实 ticketId / sourceCallId），禁止按号码或坐席近期通话兜底
  if (props.businessType === 'TICKET') {
    const ticketKey = String(props.businessId);
    const byTicketRaw =
      (await listCallRecords({ pageNum: 1, pageSize: 100, ticketId: ticketKey })).rows || [];
  if (request !== callRecordRequest) return;
    // 后端若未带上 ticketId 条件会返回坐席可见全量；前端再按真实关联收紧
    const byTicket = byTicketRaw.filter((record) => String(record.ticketId ?? '') === ticketKey);
    const sourceCallId = String(ticketDetail.value?.sourceCallId || detail.value?.sourceCallId || '').trim();
    let bySource: CallRecordVO[] = [];
    if (sourceCallId) {
      const sourceRaw =
        (await listCallRecords({ pageNum: 1, pageSize: 20, businessCallId: sourceCallId })).rows || [];
      if (request !== callRecordRequest) return;
      bySource = sourceRaw.filter(
        (record) =>
          String(record.businessCallId || '') === sourceCallId || String(record.id) === sourceCallId
      );
    }
    callRecords.value = [...new Map([...byTicket, ...bySource].map((record) => [String(record.id), record])).values()].sort(
      (left, right) => String(right.startedAt || '').localeCompare(String(left.startedAt || ''))
    );
    return;
  }
  // 客户：关联通话 + 号码历史
  const explicitRecords = (await listCallRecords({ pageNum: 1, pageSize: 100, customerId: props.businessId })).rows || [];
  if (request !== callRecordRequest) return;
  const participantNumbers = [
    customerDetail.value?.primaryPhone,
    ...(customerDetail.value?.phones || []).map((phone) => phone.normalizedPhone || phone.phoneNumber)
  ];
  const numbers = [...new Set(participantNumbers.filter(Boolean))] as string[];
  if (!numbers.length) {
    callRecords.value = explicitRecords;
    return;
  }
  const matched = await Promise.allSettled(numbers.map((participantNumber) => listCallRecords({ pageNum: 1, pageSize: 100, participantNumber })));
  if (request !== callRecordRequest) return;
  const numberRecords = matched.flatMap((result) => (result.status === 'fulfilled' ? result.value.rows || [] : []));
  callRecords.value = [...new Map([...numberRecords, ...explicitRecords].map((record) => [String(record.id), record])).values()]
    .sort((left, right) => String(right.startedAt || '').localeCompare(String(left.startedAt || '')))
    .slice(0, 100);
};
const directionLabel = (direction: CallDirection) =>
  ({ INBOUND: '呼入', OUTBOUND: '呼出', INTERNAL: '内部通话', UNKNOWN: '未知' })[direction] || direction;
const urgencyTagStyle = (ticket: TicketVO) => {
  const color = ticket.urgencyColor || '#909399';
  return { color, borderColor: color, backgroundColor: `${color}14` };
};
const chineseProcessEventTitle = (item?: { title?: string; content?: string; eventType?: string }) => {
  const title = formatProcessEventTitle(item?.title || '', item?.content);
  if (title && !/^[A-Z_]+$/.test(title)) return title;
  return processEventTypeLabel(item?.eventType);
};
const chineseProcessEventContent = (item?: { content?: string }) => formatProcessEventContent(item?.content);
const parseExtraObject = (extraJson?: string): Record<string, unknown> => {
  if (!extraJson) return {};
  try {
    const parsed = JSON.parse(extraJson);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
};
const stringifyAttachRaw = (raw: unknown) => {
  if (raw == null) return '';
  if (typeof raw === 'string') return raw.trim();
  if (Array.isArray(raw)) return raw.map((x) => String(x || '').trim()).filter(Boolean).join(',');
  return String(raw).trim();
};
/** 事件 extra 优先；旧数据无附件 ID 时按节点/内容回落到工单附件 */
const extractProcessEventAttachments = (item?: {
  extraJson?: string;
  eventType?: string;
  title?: string;
  content?: string;
}) => {
  const extra = parseExtraObject(item?.extraJson);
  const fromExtra = stringifyAttachRaw(
    extra.attachments ?? extra.followAttachments ?? extra.handleAttachments ?? extra.arrivalAttachments
  );
  if (fromExtra) return fromExtra;

  const title = String(item?.title || '');
  const type = String(item?.eventType || '').toUpperCase();
  const t = ticketDetail.value;
  if (!t) return '';

  if (type === 'INTERNAL_FOLLOW' || title.includes('跟进')) {
    const follows = t.internalFollowUps || [];
    const content = String(item?.content || '').trim();
    const byContent = follows.find(
      (row) => row?.attachments && content && String(row.content || '').trim() === content
    );
    if (byContent?.attachments) return String(byContent.attachments);
    const withAttach = follows.filter((row) => row?.attachments);
    return withAttach.length === 1 ? String(withAttach[0].attachments || '') : '';
  }
  if (title.includes('进场') || title.includes('无需进场')) {
    return String(t.arrivalAttachments || '');
  }
  if (title.includes('处理中') || title.includes('上报')) {
    return String(t.handleAttachments || '');
  }
  return '';
};
const processEventAttachItems = (item?: {
  extraJson?: string;
  eventType?: string;
  title?: string;
  content?: string;
}) => mapOssIdsToItems(extractProcessEventAttachments(item));
const processEventFields = (item?: {
  content?: string;
  extraJson?: string;
  eventType?: string;
  title?: string;
}) => parseProcessEventFields(item);
const processEventCompactFields = (item?: {
  content?: string;
  extraJson?: string;
  eventType?: string;
  title?: string;
}) => processEventFields(item).filter((field) => field.label !== '用户意见' && field.label !== '备注');
const processEventNoteFields = (item?: {
  content?: string;
  extraJson?: string;
  eventType?: string;
  title?: string;
}) => processEventFields(item).filter((field) => field.label === '用户意见' || field.label === '备注');
const processFieldTone = (label: string, value: string) => {
  if (label !== '满意度') return '';
  const text = String(value || '');
  if (text.includes('不满意')) return 'danger';
  if (text.includes('满意')) return 'success';
  if (text.includes('一般') || text.includes('未评价')) return 'warn';
  return '';
};
/** 客户跟进同样去掉通话 UUID / ESL 英文等技术字段 */
const formatFollowUpContent = (content?: string) => formatProcessEventContent(content) || '-';
const formatFollowUpOperator = (name?: string) => {
  const raw = String(name || '').trim();
  if (!raw) return '-';
  if (raw === '自动外呼') return '自动回访';
  return raw;
};
const chineseOperatorName = (name?: string) => {
  const raw = String(name || '').trim();
  if (!raw) return '-';
  if (raw.toLowerCase() === 'operator') return '操作员';
  if (raw.toLowerCase() === 'admin') return '管理员';
  return raw;
};
const loadProcessEvents = async () => {
  if (props.businessType !== 'TICKET' || !props.businessId) {
    processEvents.value = [];
    return;
  }
  processEventsLoading.value = true;
  try {
    processEvents.value = (await listTicketEvents(props.businessId)).data || [];
  } catch {
    processEvents.value = [];
  } finally {
    processEventsLoading.value = false;
  }
};
const openProcessDialog = async (
  action: TicketProcessAction,
  options?: { edit?: boolean; satisfaction?: string; customerOpinion?: string; visitStatus?: string }
) => {
  processDialogAction.value = action;
  processForm.content = '';
  processForm.visitMode =
    (ticketDetail.value?.visitMode as 'NONE' | 'MANUAL' | 'AI') ||
    suggestVisitMode({
      callSource: ticketDetail.value?.callSource,
      urgencyCode: ticketDetail.value?.urgencyCode,
      urgencyName: ticketDetail.value?.urgencyName
    });
  // 优先用调用方传入的已加载工单数据，避免详情异步未完成时弹窗空白
  processForm.satisfaction = options?.satisfaction || ticketDetail.value?.aiSatisfaction || '';
  processForm.customerOpinion = options?.customerOpinion || ticketDetail.value?.aiCustomerOpinion || '';
  processForm.callerNumber = ticketDetail.value?.callerNumber || '';
  processForm.bizCategory = ticketDetail.value?.bizCategory || '';
  processForm.bizTopic = ticketDetail.value?.bizTopic || '';
  processForm.district = ticketDetail.value?.district || '';
  processForm.callReason = '';
  processForm.suggestedDeptName = ticketDetail.value?.assignDeptName || '';
  processForm.suggestedDeptCode = ticketDetail.value?.assignDeptCode ? String(ticketDetail.value.assignDeptCode) : '';
  processForm.imageIds = '';
  processForm.fileIds = '';
  if ((action === 'RESEND' || action === 'URGE') && isInternalTicket.value) {
    void loadResendDepartments();
  }
  if (action === 'EDIT') {
    await fillEditForm();
  }
  if (action === 'SATISFACTION') {
    const status = String(options?.visitStatus || ticketDetail.value?.visitStatus || '')
      .trim()
      .toUpperCase();
    const hasResult = Boolean(processForm.satisfaction || processForm.customerOpinion);
    if (options?.edit === false) {
      satisfactionReadonly.value = true;
    } else if (options?.edit === true) {
      satisfactionReadonly.value = false;
    } else {
      // 默认：已回访或已有结果时先只读；登记/失败时直接编辑
      satisfactionReadonly.value = status === 'DONE' || (hasResult && status !== 'FAILED');
    }
  } else {
    satisfactionReadonly.value = false;
  }
  processDialogVisible.value = true;
};
const callbackDrawerRef = ref<{ open: (id: string | number, resolved: boolean) => void }>();
const currentVisitMode = computed(() => String(ticketDetail.value?.visitMode || '').trim().toUpperCase());
const currentVisitStatus = computed(() => {
  const mode = currentVisitMode.value;
  let status = String(ticketDetail.value?.visitStatus || '').trim().toUpperCase();
  if ((mode === 'AI' || mode === 'MANUAL') && (!status || status === 'NONE')) return 'PENDING';
  return status || 'NONE';
});
const normalizedVisitStatus = currentVisitStatus;
const hasVisitPlan = computed(() => currentVisitMode.value === 'MANUAL' || currentVisitMode.value === 'AI');
const isManualVisit = computed(() => currentVisitMode.value === 'MANUAL');
const visitDone = computed(() => currentVisitStatus.value === 'DONE');
const visitFailed = computed(() => visitNeedsFollowUp(currentVisitStatus.value));
/** 已入队/拨打中：不再展示「继续回访」，避免重复点 */
const visitInFlight = computed(() => {
  const status = currentVisitStatus.value;
  return status === 'PENDING' || status === 'IN_PROGRESS';
});
const ticketResolved = computed(() => ['RESOLVED', 'CLOSED'].includes(String(ticketDetail.value?.ticketStatus || '')));
const openCallbackDrawer = (id?: string | number, resolved?: boolean) => {
  const ticketId = id ?? props.businessId;
  if (ticketId == null) return;
  callbackDrawerRef.value?.open(ticketId, resolved ?? true);
};
const openVisitRecords = () => {
  if (!props.businessId) return;
  if (isManualVisit.value) {
    openProcessDialog('SATISFACTION', { edit: false });
    return;
  }
  openCallbackDrawer(props.businessId, true);
};
const continueAiVisit = async () => {
  if (!props.businessId || processBusy.value) return;
  if (hasVisitPlan.value && !canVisitOrSatisfaction.value && !visitDone.value && !visitFailed.value) return;
  processBusy.value = true;
  try {
    if (!hasVisitPlan.value) {
      await armSimpleTicketCallback(props.businessId);
      ElMessage.success('已登记自动回访，将按等待/有效期入队');
    } else {
      await armTicketAiCallback(props.businessId);
      ElMessage.success('已自动取号并加入外呼队列');
    }
    await reload();
  } catch (error: any) {
    const msg = String(error?.message || '');
    if (msg.includes('已存在')) {
      ElMessage.warning(msg);
    } else {
      ElMessage.error(msg || '自动入队失败，请确认工单有有效联系电话');
    }
  } finally {
    processBusy.value = false;
  }
};
const applyVisitMode = async (mode: 'MANUAL' | 'AI') => {
  if (!props.businessId || processBusy.value || !canVisitOrSatisfaction.value) return;
  const isManual = mode === 'MANUAL';
  const visitPhone = isManual ? resolveTicketVisitPhone(ticketDetail.value) : '';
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
      cancelButtonText: '取消'
    });
  } catch {
    return;
  }
  processBusy.value = true;
  try {
    const { data } = await applyTicketProcess(props.businessId, { action: 'VISIT', visitMode: mode });
    detail.value = data;
    await loadProcessEvents();
    if (isManual) {
      agentDialBus.emit({
        destination: visitPhone,
        customerId: ticketDetail.value?.customerId,
        source: 'TICKET_MANUAL_VISIT'
      });
      ElMessage.success(`已发起外呼 ${visitPhone}，通话结束后请点「登记结果」`);
    } else {
      await armTicketAiCallback(props.businessId);
      ElMessage.success('已标记智能体回访，并自动加入外呼队列');
      await reload();
    }
  } catch (error: any) {
    ElMessage.error(error?.message || '回访操作失败');
  } finally {
    processBusy.value = false;
  }
};
const submitProcessAction = async () => {
  if (!props.businessId) return;
  processBusy.value = true;
  try {
    const action = processDialogAction.value;
    const payload: Parameters<typeof applyTicketProcess>[1] = { action };
    if (action === 'SATISFACTION') {
      payload.satisfaction = processForm.satisfaction || undefined;
      payload.customerOpinion = processForm.customerOpinion || undefined;
    } else if (action === 'FOLLOW') {
      if (!String(processForm.content || '').trim()) {
        ElMessage.warning(isInternalTicket.value ? '请填写跟进内容' : '请填写新诉求内容');
        return;
      }
      payload.content = processForm.content;
      if (isInternalTicket.value) {
        payload.attachments = mergeOssIds(processForm.imageIds, processForm.fileIds) || undefined;
      } else {
        payload.callerNumber = processForm.callerNumber || undefined;
        payload.bizCategory = processForm.bizCategory || undefined;
        payload.bizTopic = processForm.bizTopic || undefined;
        payload.district = processForm.district || undefined;
        payload.callReason = processForm.content || undefined;
      }
    } else if (action === 'EDIT') {
      if (!String(editForm.address || '').trim()) {
        ElMessage.warning('请填写联系地址');
        return;
      }
      if (!String(editForm.bizCategory || '').trim()) {
        ElMessage.warning('请选择工单类型');
        return;
      }
      if (!String(editForm.callReason || '').trim()) {
        ElMessage.warning('请填写问题描述');
        return;
      }
      payload.contactName = editForm.contactName;
      payload.accountNo = editForm.accountNo;
      payload.contactPhone = editForm.contactPhone;
      payload.callerNumber = editForm.contactPhone || undefined;
      payload.district = editForm.district;
      payload.address = editForm.address;
      payload.communityName = editForm.communityName;
      payload.urgencyLevelId = editForm.urgencyLevelId || undefined;
      payload.callSource = editForm.callSource;
      payload.bizCategory = editForm.bizCategory;
      payload.bizTopic = editForm.bizTopic;
      payload.callReason = editForm.callReason;
    } else if (action === 'URGE' || action === 'RESEND' || action === 'TERMINATE' || action === 'REDISPATCH') {
      payload.content = processForm.content || (action === 'REDISPATCH' ? '终止后重新派发' : undefined);
      if (action !== 'REDISPATCH') {
      payload.callerNumber = processForm.callerNumber || undefined;
      }
      if (action === 'RESEND' || (action === 'URGE' && isInternalTicket.value)) {
        payload.suggestedDeptName = processForm.suggestedDeptName || undefined;
        payload.suggestedDeptCode = processForm.suggestedDeptCode || undefined;
      }
      if (action === 'URGE' && isInternalTicket.value) {
        if (!payload.suggestedDeptName) {
          ElMessage.warning('请选择催进部门');
          return;
        }
        payload.attachments = mergeOssIds(processForm.imageIds, processForm.fileIds) || undefined;
      }
    } else {
      payload.content = processForm.content;
    }
    const { data } = await applyTicketProcess(props.businessId, payload);
    detail.value = data;
    processDialogVisible.value = false;
    const node = data?.dispatchStatus || data?.currentNodeName;
    emit('dispatch-changed', node);
    emit('process-done', { ticket: data, action });
    if (action === 'RESEND' && isInternalTicket.value) {
      // Parent closes process page; skip local reload/toast
      return;
    }
    ElMessage.success(`${processDialogTitle.value}已提交`);
    await Promise.all([loadProcessEvents(), loadDetail(), refreshWaterStatus()]);
  } catch (error: any) {
    ElMessage.error(error?.message || '操作失败');
  } finally {
    processBusy.value = false;
  }
};
const formatDuration = (seconds?: number) => {
  const value = Math.max(0, seconds || 0);
  const minutes = Math.floor(value / 60);
  const remainSeconds = value % 60;
  return minutes > 0 ? `${minutes}分${remainSeconds}秒` : `${remainSeconds}秒`;
};
const submitFollowUp = async () => {
  if (!props.businessId || !followUpContent.value.trim()) return;
  followUpSubmitting.value = true;
  try {
    await addCustomerFollowUp(props.businessId, followUpContent.value.trim());
    followUpContent.value = '';
    await Promise.all([loadFollowUps(), loadCallRecords()]);
    ElMessage.success('跟进记录已添加');
  } finally {
    followUpSubmitting.value = false;
  }
};

const refreshWaterStatus = async () => {
  if (props.businessType !== 'TICKET') return;
  const ticket = detail.value as TicketVO | undefined;
  if (!ticket?.ticketNo) {
    waterDispatch.value = undefined;
    return;
  }
  waterStatusLoading.value = true;
  try {
    const cached = await getWaterDispatchStatus(ticket.ticketNo);
    const ext = cached?.externalTicketNo || ticket.externalTicketNo;
    // 未推送：只读本地，不调远端 status（MOCK 会伪造待签收并落库）
    if (!cached && !ext) {
      waterDispatch.value = undefined;
      emit('dispatch-changed', undefined);
      return;
    }
    if (cached) waterDispatch.value = cached;
    try {
      waterDispatch.value = await queryWaterTicketStatus(ticket.ticketNo, ext);
    } catch {
      // 远端不可用时保留本地缓存，不弹错（占位 example.com / 网络失败等）
      if (!waterDispatch.value && cached) waterDispatch.value = cached;
    }
    emit('dispatch-changed', waterDispatch.value?.status || ticket.dispatchStatus);
  } catch {
    // ignore: 打开处理页拉状态失败不打扰坐席
  } finally {
    waterStatusLoading.value = false;
  }
};

/** 抽屉模式：未推送正式单首次推送（与处理页「推送二级部门」一致，需核对内容） */
const pushToThirdParty = () => {
  const ticket = ticketDetail.value;
  if (!ticket?.ticketNo || pushBusy.value) return;
  if (isInternalHandlePath(ticket.handlePath)) {
    ElMessage.warning('内部工单不可推送二级，请按内部环节办理');
    return;
  }
  if (ticket.ticketStatus !== 'OPEN') {
    ElMessage.warning('仅待处理正式工单可推送');
    return;
  }
  if (!ticket.assignDeptName && !ticket.suggestedDeptName) {
    ElMessage.warning('请先确认或选择转办部门，再推送二级部门');
    return;
  }
  pushIssueText.value = String(ticket.callReason || '').trim();
  pushDialogVisible.value = true;
};

const confirmPushToSecondary = async () => {
  const ticket = ticketDetail.value;
  if (!ticket?.ticketNo || pushBusy.value) return;
  const issue = pushIssueText.value.trim();
  if (!issue) {
    ElMessage.warning('请填写工单内容');
    return;
  }
  pushBusy.value = true;
  try {
    const result = await pushWaterSecondaryTicket({
      ticketNo: ticket.ticketNo,
      callerNumber: ticket.callerNumber || '',
      accountNo: ticket.accountNo,
      issueDescription: issue,
      urgency: ticket.urgencyName || '普通',
      pushedAt: ''
    });
    if (!result.accepted || !result.externalTicketNo) {
      ElMessage.info(secondaryPushFriendlyMessage(result.message) || '二级暂未推送成功，可稍后重试');
      return;
    }
    ElMessage.success('已推送二级部门并收到回执');
    pushDialogVisible.value = false;
    await Promise.all([loadDetail(), refreshWaterStatus()]);
    emit('dispatch-changed', waterDispatch.value?.status || '待签收');
  } catch (error: any) {
    ElMessage.info(secondaryPushFriendlyMessage(error));
  } finally {
    pushBusy.value = false;
  }
};

const loadDetail = async () => {
  if (!props.businessId) return;
  loading.value = true;
  try {
    detail.value = props.businessType === 'CUSTOMER' ? (await getCustomer(props.businessId)).data : (await getTicket(props.businessId)).data;
    const templates = (await listFormTemplates(props.businessType)).data;
    template.value = templates.find((item) => String(item.id) === String(detail.value?.templateId));
    followUpContent.value = '';
    activeTab.value = businessCallId.value ? 'assist' : 'followUp';
    await Promise.all([loadFollowUps(), loadCallRecords(), loadAssist(), refreshWaterStatus(), loadProcessEvents()]);
  } finally {
    loading.value = false;
  }
};

const detailActive = computed(() => isPage.value || visible.value);

watch(visible, async (opened) => {
  if (isPage.value) return;
  if (!opened) {
    stopAssistStream();
    cancelTicketDraftEdit();
    return;
  }
  opinionExpanded.value = false;
  await loadDetail();
  startAssistStream();
});

watch(
  () => [isPage.value, props.businessId] as const,
  async ([page, id]) => {
    if (!page || !id) return;
    opinionExpanded.value = false;
    visible.value = true;
    await loadDetail();
    startAssistStream();
  },
  { immediate: true }
);

watch(
  () => ticketDetail.value?.aiCustomerOpinion,
  () => {
    opinionExpanded.value = false;
  }
);

watch(businessCallId, async (callId) => {
  if (!detailActive.value) return;
  if (callId) activeTab.value = 'assist';
  await loadAssist();
  startAssistStream();
});

const handleSideScroll = () => {
  sidePanelScrolling.value = true;
  clearTimeout(scrollTimer);
  scrollTimer = setTimeout(() => {
    sidePanelScrolling.value = false;
  }, 200);
};

onBeforeUnmount(() => {
  clearTimeout(scrollTimer);
  stopAssistStream();
});

defineExpose({
  reload: loadDetail,
  openProcessDialog,
  openCallbackDrawer,
  applyVisitMode,
  refreshWaterStatus,
  pushToThirdParty,
  processBusy,
  canProcessTicket,
  waterStatusLoading,
  waterConfigMode
});
</script>

<style scoped lang="scss">
.ticket-process-panel {
  margin-top: 14px;
  padding-top: 8px;
}

.mb12 {
  margin-bottom: 12px;
}

.mb-2 {
  margin-bottom: 8px;
}

.mt-2 {
  margin-top: 8px;
}

.ticket-flow-block {
  flex: 0 0 auto;
  width: 100%;
  margin: 0 0 12px;
  padding: 10px 14px;
  border: 1px solid #ebeef5;
  border-radius: 8px;
  background: #fff;
}

.ticket-flow-block--page {
  margin-bottom: 0;
}

.ticket-flow-block__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 8px;
}

.ticket-flow-block__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;

  strong {
    color: #303133;
    font-size: 13px;
  }
}

.ticket-flow-block__hint {
  color: #909399;
  font-size: 12px;
}

.ticket-flow-block__tools {
  display: flex;
  flex-wrap: wrap;
  gap: 2px;
}

.flow-note {
  margin-bottom: 8px;
  color: #909399;
  font-size: 12px;

  &--warn {
    color: #b45309;
  }
}

.flow-strip {
  display: flex;
  align-items: center;
  gap: 0;
  margin: 0 0 8px;
  padding: 0;
  list-style: none;
  overflow-x: auto;
}

.flow-strip__item {
  position: relative;
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: center;
  min-width: 56px;
  gap: 4px;
  color: #909399;
  font-size: 12px;
  line-height: 1.2;

  &:not(:last-child)::after {
    content: '';
    position: absolute;
    top: 5px;
    left: calc(50% + 8px);
    right: calc(-50% + 8px);
    height: 2px;
    background: #e2e8f0;
  }

  &.is-done {
    color: #15803d;

    .flow-strip__dot {
      background: #22c55e;
      border-color: #22c55e;
    }

    &:not(:last-child)::after {
      background: #86efac;
    }
  }

  &.is-current,
  &.is-finished {
    color: var(--el-color-primary);
    font-weight: 600;

    .flow-strip__dot {
      background: var(--el-color-primary);
      border-color: var(--el-color-primary);
      box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.18);
    }
  }

  &.is-done.is-finished,
  &.is-finished {
    color: #15803d;

    .flow-strip__dot {
      background: #22c55e;
      border-color: #22c55e;
      box-shadow: none;
    }
  }
}

.flow-strip__dot {
  position: relative;
  z-index: 1;
  width: 10px;
  height: 10px;
  border: 2px solid #cbd5e1;
  border-radius: 50%;
  background: #fff;
}

.flow-strip__label {
  white-space: nowrap;
}

.ticket-action-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  padding-top: 8px;
  border-top: 1px solid #eef2f7;
}

.ticket-action-bar__label {
  margin-right: 2px;
  color: #909399;
  font-size: 12px;
}

.ticket-action-bar__wrap {
  display: inline-flex;
}

.ticket-action-bar__visit {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.detail-body {
  display: flex;
  flex: 1;
  gap: 18px;
  min-width: 0;
  min-height: 0;
}

.ticket-section {
  margin-top: 14px;

  &:first-child {
    margin-top: 0;
  }
}

.water-dispatch-panel {
  &.is-empty {
    padding-bottom: 2px;
  }
}

.section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 14px;
  min-width: 0;
}

.section-count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 22px;
  height: 22px;
  padding: 0 7px;
  border-radius: 6px;
  background: #f2f4f7;
  color: #606266;
  font-size: 12px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  line-height: 1;
}

.mono-value {
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.01em;
}

.process-log {
  margin: 0;
  padding: 4px 0 0;
  list-style: none;
}

.process-log__item {
  display: grid;
  grid-template-columns: 14px minmax(0, 1fr);
  column-gap: 10px;
  position: relative;

  &:not(:last-child) {
    padding-bottom: 14px;

    .process-log__rail::after {
      content: '';
      position: absolute;
      top: 14px;
      bottom: 0;
      left: 6px;
      width: 1px;
      background: #e5e7eb;
    }
  }
}

.process-log__rail {
  position: relative;
  display: flex;
  justify-content: center;
  padding-top: 4px;
}

.process-log__dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: #fff;
  border: 2px solid #c0c4cc;
  box-sizing: border-box;
  z-index: 1;
}

.process-log__item:first-child .process-log__dot {
  border-color: var(--el-color-primary);
  background: var(--el-color-primary);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--el-color-primary) 14%, #fff);
}

.process-log__main {
  display: grid;
  gap: 6px;
  min-width: 0;
}

.process-log__time {
  color: #909399;
  font-size: 12px;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  line-height: 1.3;
}

.process-log__card {
  display: grid;
  gap: 8px;
  min-width: 0;
  padding: 12px 14px;
  border: 1px solid #ebeef5;
  border-radius: 8px;
  background: #fff;
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.03);
}

.process-log__title {
  color: #303133;
  font-size: 14px;
  font-weight: 700;
  line-height: 1.35;
}

.process-log__fields {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.process-log__chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  max-width: 100%;
  padding: 2px 8px;
  border-radius: 4px;
  background: #f5f7fa;
  border: 1px solid #e4e7ed;
  color: #303133;
  font-size: 12px;
  font-weight: 600;
  line-height: 1.45;

  em {
    color: #909399;
    font-style: normal;
    font-weight: 500;
  }

  &[data-tone='success'] {
    background: #f0f9eb;
    border-color: #e1f3d8;
    color: #67c23a;

    em {
      color: #67c23a;
    }
  }

  &[data-tone='danger'] {
    background: #fef0f0;
    border-color: #fde2e2;
    color: #f56c6c;

    em {
      color: #f56c6c;
    }
  }

  &[data-tone='warn'] {
    background: #fdf6ec;
    border-color: #faecd8;
    color: #e6a23c;

    em {
      color: #e6a23c;
    }
  }
}

.process-log__note,
.process-log__text {
  margin: 0;
  color: #606266;
  font-size: 13px;
  line-height: 1.55;
  white-space: pre-line;
  word-break: break-word;
  overflow-wrap: anywhere;
}

.process-log__note em {
  margin-right: 4px;
  color: #909399;
  font-style: normal;
  font-weight: 500;
}

.process-log__attach {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 8px;
}

.process-log__images {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.process-log__files {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.process-log__file {
  display: inline-flex;
  align-items: center;
  max-width: 100%;
  padding: 4px 8px;
  border-radius: 6px;
  border: 1px solid #e5e7eb;
  background: #f8fafc;
  color: #2563eb;
  font-size: 12px;
  line-height: 1.4;
  text-decoration: none;
  word-break: break-all;

  &:hover {
    border-color: #bfdbfe;
    background: #eff6ff;
  }
}

.process-log__thumb {
  display: block;
  width: 88px;
  height: 88px;
  overflow: hidden;
  border-radius: 8px;
  border: 1px solid #e5e7eb;
  background: #f3f4f6;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;

  &:hover {
    border-color: #93c5fd;
    box-shadow: 0 2px 8px rgba(37, 99, 235, 0.16);
  }

  img,
  :deep(.el-image__inner),
  :deep(.el-image__wrapper) {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
}

.process-log__foot {
  padding-top: 8px;
  border-top: 1px solid #f2f3f5;
  color: #909399;
  font-size: 12px;
  line-height: 1.4;
}

.ticket-empty {
  padding: 8px 0 4px;
}

.dispatch-empty {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  margin-top: 4px;
  padding: 10px 12px;
  border-radius: 8px;
  border: 1px dashed #dcdfe6;
  background: #fafafa;
  color: #909399;
  font-size: 13px;
  line-height: 1.45;

  p {
    margin: 0;
  }
}

.dispatch-empty__dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #c0c4cc;
  flex: 0 0 auto;
}

.dispatch-updated {
  color: #909399;
  font-size: 12px;
  font-weight: 400;
}

.desc-multiline {
  display: block;
  white-space: pre-wrap;
  word-break: break-word;
  line-height: 1.55;
}

.desc-multiline--block {
  max-width: 100%;
}

.desc-multiline--clamp {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
  overflow: hidden;
  white-space: normal;
}

.opinion-block {
  display: grid;
  gap: 4px;
  min-width: 0;
}

.opinion-block__toggle {
  justify-self: start;
  height: auto;
  padding: 0;
}

.dispatch-attach {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.dispatch-attach__block {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.dispatch-attach__images {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.dispatch-attach__thumb {
  display: block;
  width: 88px;
  height: 88px;
  border-radius: 6px;
  border: 1px solid #e5e7eb;
  overflow: hidden;
  cursor: pointer;
  background: #f5f7fa;

  img,
  :deep(.el-image__inner),
  :deep(.el-image__wrapper) {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
}
.dispatch-attach__files {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 12px;
}
.dispatch-attach__link {
  color: var(--el-color-primary);
  font-size: 13px;
  word-break: break-all;
}
.dispatch-attach__group {
  flex-shrink: 0;
  color: #909399;
  font-size: 12px;
}
.dispatch-followups {
  margin-top: 12px;
  padding-top: 10px;
  border-top: 1px dashed #e5e7eb;
}
.dispatch-followups__title {
  margin: 0 0 8px;
  font-size: 13px;
  font-weight: 600;
  color: #303133;
}
.dispatch-followups__list {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.dispatch-followups__item {
  padding: 8px 10px;
  border-radius: 6px;
  background: #f8fafc;
  border: 1px solid #eef2f7;
}
.dispatch-followups__meta {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  font-size: 12px;
  color: #606266;
}
.dispatch-followups__content {
  margin: 6px 0 0;
  font-size: 13px;
  color: #303133;
  white-space: pre-wrap;
  word-break: break-word;
}
.text-muted {
  color: #909399;
}
.row-between {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
}
.detail-container {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.detail-container:not(.is-page) {
  .detail-body {
    flex-direction: row;
  }
}

.detail-container.customer-layout {
  height: calc(100dvh - 102px);
  min-height: 0;
  align-items: stretch;
}

.detail-container.assist-active {
  .detail-body .detail-left {
    flex: 8;
  }

  .detail-body .detail-right {
    flex: 16;
  }
}

:deep(.customer-detail-drawer .el-drawer__body) {
  padding: 16px 20px 20px;
  overflow: hidden;
  background: #fafafa;
}

:deep(.ticket-detail-drawer .el-drawer__body) {
  padding: 16px 20px 20px;
  overflow-y: auto;
}

.business-detail-shell--page {
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.detail-container.is-page {
  flex: 1;
  min-height: 0;
  align-items: stretch;
}

.page-footer-bar {
  position: sticky;
  bottom: 0;
  z-index: 5;
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 12px;
  padding: 12px 4px 4px;
  background: #fff;
  border-top: 1px solid #ebeef5;
}

.detail-left {
  flex: 14;
  min-width: 0;
}

.customer-layout .detail-left {
  padding-right: 4px;
  overflow-y: auto;
}

.detail-right {
  flex: 10;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.assist-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;

  > div {
    display: grid;
    gap: 3px;
  }

  strong {
    color: #303133;
    font-size: 15px;
  }

  span {
    color: #909399;
    font-size: 12px;
  }
}

.assist-workspace {
  display: grid;
  grid-template-columns: minmax(0, 1.25fr) minmax(260px, 0.75fr);
  gap: 12px;
  min-height: 410px;
}

.assist-transcript,
.assist-recommendation {
  min-width: 0;
  border: 1px solid #ebeef5;
  border-radius: 8px;
  background: #fafafa;
}

.assist-transcript {
  max-height: 520px;
  overflow-y: auto;
  padding: 12px;
}

.assist-dialogue-list {
  display: grid;
  gap: 10px;
}

.assist-dialogue-item {
  display: grid;
  width: min(82%, 560px);
  padding: 9px 12px;
  border: 1px solid transparent;
  border-radius: 12px;
  color: #303133;
  font: inherit;
  text-align: left;
  cursor: default;
  background: #fff;
  transition:
    border-color 0.16s ease,
    box-shadow 0.16s ease;

  &.speaker-customer {
    cursor: pointer;
  }

  &.speaker-agent,
  &.speaker-ai {
    justify-self: end;
    background: var(--el-color-primary-light-9);
  }

  &.selected {
    border-color: var(--el-color-primary-light-5);
    box-shadow: 0 0 0 2px var(--el-color-primary-light-8);
  }
}

.assist-speaker {
  margin-bottom: 3px;
  color: #909399;
  font-size: 11px;
}

.assist-text {
  overflow-wrap: anywhere;
  font-size: 13px;
  line-height: 1.65;
}

.assist-recommendation {
  align-self: start;
  min-height: 210px;
  padding: 14px;
  background: #fafafa;
}

.recommendation-title,
.recommendation-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.live-ticket-draft {
  margin-top: 12px;
  padding: 14px 16px;
  border: 1px solid #ebeef5;
  border-radius: 8px;
  background: #fff;

  p {
    margin: 10px 0;
    color: #606266;
    font-size: 12px;
    line-height: 1.7;
    white-space: pre-wrap;
  }
}

.live-ticket-header,
.live-ticket-actions,
.live-ticket-meta {
  display: flex;
  align-items: center;
  gap: 10px;
}

.live-ticket-header {
  justify-content: space-between;

  > div {
    display: grid;
    gap: 3px;
  }

  strong {
    color: #1d2c45;
    font-size: 14px;
  }
}

.live-ticket-label,
.live-ticket-meta,
.live-ticket-actions {
  color: #7b899d;
  font-size: 11px;
}

.live-ticket-meta {
  flex-wrap: wrap;
}

.live-ticket-missing {
  color: #d97706;
}

.live-ticket-actions {
  justify-content: space-between;
  margin-top: 12px;
  padding-top: 10px;
  border-top: 1px solid #ebeef5;

  > div {
    display: flex;
    gap: 8px;
  }
}

.live-ticket-editor {
  max-height: 520px;
  margin-top: 12px;
  padding: 14px;
  overflow-y: auto;
  border: 1px solid #ebeef5;
  border-radius: 8px;
  background: #fff;

  :deep(.el-form-item) {
    margin-bottom: 14px;
  }

  :deep(.el-form-item__label) {
    color: #606266;
    font-size: 12px;
  }
}

.live-ticket-template-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin: 4px 0 12px;
  padding-top: 12px;
  border-top: 1px solid #ebeef5;

  strong {
    color: #303133;
    font-size: 13px;
  }

  span {
    color: #909399;
    font-size: 11px;
  }
}

.w-full {
  width: 100%;
}

.recommendation-title {
  color: #303133;
  font-size: 14px;
  font-weight: 700;
}

.recommendation-content {
  margin-top: 12px;
  padding: 12px;
  border-radius: 8px;
  color: #303133;
  font-size: 13px;
  line-height: 1.75;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  background: #fff;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.04);
}

.recommendation-actions {
  justify-content: flex-end;
  margin-top: 8px;
  color: #909399;
  font-size: 11px;
}

.assist-thinking,
.assist-failed {
  display: flex;
  align-items: center;
  gap: 6px;
  min-height: 120px;
  color: #909399;
  font-size: 12px;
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
    animation-delay: 0.28s;
    margin-right: 4px;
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

@media (max-width: 1080px) {
  .assist-workspace {
    grid-template-columns: 1fr;
  }
}

.customer-hero {
  display: flex;
  align-items: center;
  gap: 14px;
  margin-bottom: 14px;
  padding: 14px 16px;
  border: 1px solid #ebeef5;
  border-radius: 8px;
  background: #fafafa;
}

.customer-avatar {
  display: grid;
  place-items: center;
  width: 46px;
  height: 46px;
  color: #fff;
  font-size: 18px;
  font-weight: 700;
  border-radius: 8px;
  background: var(--el-color-primary);
  box-shadow: none;
}

.customer-hero-copy {
  display: grid;
  gap: 4px;
  min-width: 0;
  flex: 1;

  strong {
    overflow: hidden;
    color: #303133;
    font-size: 16px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  small {
    color: #909399;
    font-size: 12px;
  }
}

.detail-summary {
  width: 100%;
  overflow: hidden;
  border-radius: 8px;
  border: 1px solid #ebeef5;
  background: #fff;

  :deep(.el-descriptions__table) {
    table-layout: fixed;
    width: 100%;
  }

  :deep(.el-descriptions__body .el-descriptions__table) {
    border-collapse: collapse;
  }
}

.detail-unified {
  margin-bottom: 4px;
}

.detail-summary :deep(.el-descriptions__label),
.detail-summary :deep(.el-descriptions__cell.is-bordered-label) {
  width: 108px;
  min-width: 108px;
  max-width: 108px;
  padding: 10px 10px;
  white-space: normal;
  word-break: break-word;
  line-height: 1.35;
  color: #909399;
  font-weight: 600;
  background: #fafafa;
  vertical-align: top;
  overflow: hidden;
}

.detail-summary :deep(.el-descriptions__content),
.detail-summary :deep(.el-descriptions__cell.is-bordered-content) {
  min-width: 120px;
  padding: 10px 14px;
  color: #303133;
  font-weight: 500;
  word-break: break-word;
  overflow-wrap: anywhere;
  white-space: normal;
  writing-mode: horizontal-tb;
  vertical-align: top;
}

.section-title {
  margin-bottom: 12px;
  color: #303133;
  font-weight: 700;
}

.side-panel {
  height: 100%;
  padding: 0 14px 14px;
  border: 1px solid #ebeef5;
  border-radius: 8px;
  background: #fff;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.04);
  overflow: hidden;
  display: flex;
  flex-direction: column;
  min-height: 240px;

  :deep(.el-tabs__header) {
    margin: 0 0 12px;
  }

  :deep(.el-tabs__item) {
    font-weight: 600;
  }

  :deep(.el-tabs) {
    display: flex;
    flex-direction: column;
    flex: 1;
    min-height: 0;
    overflow: hidden;
  }

  :deep(.el-tabs__content) {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    scrollbar-color: transparent transparent;
    scrollbar-width: thin;

    &::-webkit-scrollbar {
      width: 6px;
    }

    &::-webkit-scrollbar-thumb {
      border-radius: 6px;
      background: transparent;
    }
  }

  :deep(.el-tab-pane) {
    height: 100%;
  }

  &.is-scrolling :deep(.el-tabs__content) {
    scrollbar-color: #c0c4cc transparent;

    &::-webkit-scrollbar-thumb {
      background: #c0c4cc;
    }
  }
}

.ticket-layout {
  --ticket-ink: #1f2937;
  --ticket-muted: #64748b;
  --ticket-line: #ebeef5;
  --ticket-label: #f7f9fb;
  --ticket-label-text: #6b7c8f;
  counter-reset: ticket-section;

  .detail-body {
    flex-direction: column;
  }

  .detail-left {
    width: 100%;
    flex: 1 1 auto;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .ticket-section {
    position: relative;
    margin-top: 0;
    padding: 0;
    overflow: hidden;
    border: 1px solid var(--ticket-line);
    border-radius: 10px;
    background: #fff;
    box-shadow: 0 1px 2px rgba(15, 23, 42, 0.035);
  }

  .section-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    margin: 0;
    padding: 10px 14px;
    border-bottom: 1px solid #edf1f6;
    background: linear-gradient(180deg, #f8fbfe 0%, #ffffff 100%);
  }

  .section-head__meta {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
  }

  .section-title {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    margin: 0;
    color: var(--ticket-ink);
    font-size: 14px;
    font-weight: 700;
    line-height: 1.2;

    &::before {
      counter-increment: ticket-section;
      content: counter(ticket-section, decimal-leading-zero);
      display: inline-grid;
      place-items: center;
      min-width: 28px;
      height: 22px;
      padding: 0 6px;
      border-radius: 6px;
      background: var(--el-color-primary-light-9);
      color: var(--el-color-primary-dark-2);
      font-size: 11px;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
      letter-spacing: 0.02em;
      box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--el-color-primary) 18%, transparent);
    }
  }

  .section-count {
    background: var(--el-color-primary-light-9);
    color: var(--el-color-primary-dark-2);
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--el-color-primary) 16%, transparent);
  }

  .detail-summary {
    margin: 0;
    border: none;
    border-radius: 0;
    overflow: hidden;
    background: transparent;

    :deep(.el-descriptions__body) {
      padding: 0 12px 12px;
      background: #fff;
    }

    :deep(.el-descriptions__body .el-descriptions__table) {
      border-color: var(--ticket-line);
      border-radius: 8px;
      overflow: hidden;
    }
  }

  .detail-summary :deep(.el-descriptions__label),
  .detail-summary :deep(.el-descriptions__cell.is-bordered-label) {
    width: 108px;
    min-width: 108px;
    max-width: 108px;
    padding: 10px 10px;
    color: var(--ticket-label-text);
    font-size: 13px;
    font-weight: 400;
    line-height: 1.35;
    white-space: normal;
    word-break: break-word;
    background: var(--ticket-label);
    overflow: hidden;
  }

  .detail-summary :deep(.el-descriptions__content),
  .detail-summary :deep(.el-descriptions__cell.is-bordered-content) {
    padding: 10px 14px;
    color: var(--ticket-ink);
    font-size: 13px;
    font-weight: 500;
    background: #fff;
  }

  .detail-summary :deep(tr:nth-child(even) .el-descriptions__label),
  .detail-summary :deep(tr:nth-child(even) .el-descriptions__cell.is-bordered-label) {
    background: #f5f7fa;
  }

  .detail-summary :deep(tr:nth-child(even) .el-descriptions__content),
  .detail-summary :deep(tr:nth-child(even) .el-descriptions__cell.is-bordered-content) {
    background: #fcfcfd;
  }

  .desc-multiline--block {
    display: block;
    padding: 6px 0;
    border-radius: 0;
    background: transparent;
    border: none;
    line-height: 1.6;
  }

  .dispatch-empty {
    margin: 0 12px 12px;
    border-color: color-mix(in srgb, var(--el-color-primary-light-5) 45%, #d5dde8);
    background: var(--ticket-label);
    color: var(--ticket-muted);
  }

  .dispatch-empty__dot {
    background: var(--el-color-primary-light-3);
  }

  .ticket-records-panel {
    padding: 8px 14px 14px;

    .ticket-records-tabs :deep(.el-tabs__header) {
      background: linear-gradient(180deg, #f8fbfe 0%, #ffffff 100%);
      margin: 0 -14px 12px;
      padding: 0 14px;
    }
  }

  .process-log {
    padding: 2px 2px 4px;
  }

  .call-record-list {
    display: grid;
    gap: 10px;
    padding: 2px 0 4px;
  }
}

.ticket-records-panel {
  min-width: 0;
}

.ticket-records-tabs {
  :deep(.el-tabs__header) {
    margin: 0 0 12px;
  }

  :deep(.el-tabs__nav-wrap::after) {
    height: 1px;
    background: #edf1f6;
  }

  :deep(.el-tabs__item) {
    height: 40px;
    font-weight: 650;
  }

  :deep(.el-tabs__content) {
    padding: 0;
    min-height: 120px;
  }

  :deep(.el-tab-pane) {
    min-height: 100px;
  }
}

.records-tab-label {
  display: inline-flex;
  align-items: center;
  gap: 6px;

  em {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 18px;
    height: 18px;
    padding: 0 5px;
    border-radius: 999px;
    background: #eef2f7;
    color: #64748b;
    font-size: 11px;
    font-style: normal;
    font-weight: 700;
    line-height: 1;
  }
}

.ticket-records-tabs :deep(.el-tabs__item.is-active) .records-tab-label em {
  background: var(--el-color-primary-light-9);
  color: var(--el-color-primary);
}

.follow-up-actions {
  margin: 10px 0 18px;
  text-align: right;
}

.phone-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
  padding: 10px 12px;
  border: 1px solid #ebeef5;
  border-radius: 8px;
  background: #fafafa;
}

.phone-tip {
  color: #909399;
  font-size: 12px;
  line-height: 18px;
}

.disabled-phone {
  color: #a8abb2;
  text-decoration: line-through;
}

.phone-dial-link {
  height: auto;
  padding: 0;
  font-weight: 600;
}

.phone-actions {
  display: flex;
  align-items: center;
  gap: 12px;
  white-space: nowrap;

  :deep(.el-button + .el-button) {
    margin-left: 0;
  }
}

.follow-up-content {
  margin: 0;
  color: #4b5563;
  font-size: 12px;
  line-height: 1.45;
  white-space: pre-line;
  overflow-wrap: anywhere;
}

.follow-up-user {
  color: #909399;
  font-size: 12px;
  white-space: nowrap;
}

:deep(.el-timeline-item__timestamp) {
  color: #909399;
}

:deep(.el-timeline .el-card) {
  border: 1px solid #ebeef5;
  border-radius: 8px;
  background: #fff;
  box-shadow: none;
}

.call-record-item {
  margin: 0;
  padding: 12px 14px;
  border: 1px solid #ebeef5;
  border-radius: 8px;
  background: #fff;
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.03);

  &.is-source {
    border-color: #ebeef5;
    background: #fff;
  }
}

.call-record-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.call-record-header__tags {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.call-record-dir {
  display: inline-flex;
  align-items: center;
  height: 22px;
  padding: 0 8px;
  border-radius: 4px;
  font-size: 12px;
  font-weight: 650;
  line-height: 1;

  &[data-dir='in'] {
    background: #f0f9eb;
    color: #67c23a;
  }

  &[data-dir='out'] {
    background: var(--el-color-primary-light-9);
    color: var(--el-color-primary);
  }

  &[data-dir='other'] {
    background: #f4f4f5;
  color: #909399;
  }
}

.call-record-source {
  display: inline-flex;
  align-items: center;
  height: 22px;
  padding: 0 8px;
  border-radius: 4px;
  background: #fdf6ec;
  color: #e6a23c;
  font-size: 12px;
  font-weight: 650;
  line-height: 1;
}

.call-record-time {
  color: #909399;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.call-record-number {
  margin: 10px 0 8px;
  color: #303133;
  font-size: 16px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.01em;
  line-height: 1.35;
}

.call-record-meta {
  display: grid;
  gap: 4px;
  margin: 0;

  > div {
    display: grid;
    grid-template-columns: 64px minmax(0, 1fr);
    gap: 8px;
    align-items: baseline;
  }

  dt {
    margin: 0;
    color: #909399;
    font-size: 12px;
    font-weight: 500;
    line-height: 1.5;
  }

  dd {
    margin: 0;
  color: #606266;
    font-size: 12px;
    font-weight: 600;
    line-height: 1.5;
    word-break: break-word;
  }
}

.call-record-audio {
  width: 100%;
  height: 36px;
  margin-top: 12px;
  border-radius: 6px;
}

.el-timeline.is-start {
  padding-left: 20px;
  padding-right: 20px;
}

@media (max-width: 900px) {
  .detail-container {
    flex-direction: column;
  }

  .side-panel {
    height: auto !important;
    max-height: 560px;
  }
}
</style>

<style lang="scss">
/* 推送弹窗：抽屉单独打开时兜底（主样式在 process.vue） */
.ticket-push-dialog.el-dialog {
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
    padding: 12px 20px 4px;
  }

  .el-dialog__footer {
    padding: 12px 20px 16px;
  }
}

.ticket-process-op-dialog.el-dialog {
  border-radius: 12px;
  overflow: hidden;
  box-shadow: 0 16px 40px rgba(15, 23, 42, 0.14);

  .el-dialog__header {
    margin: 0;
    padding: 18px 22px 0;
  }

  .el-dialog__body {
    padding: 12px 22px 6px;
  }

  .el-dialog__footer {
    padding: 12px 22px 18px;
    border-top: 1px solid #eef0f3;
  }
}

.process-op-head {
  strong {
    display: block;
    color: #111827;
    font-size: 17px;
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

.process-op-form {
  .el-form-item {
    margin-bottom: 14px;
  }

  .el-form-item__label {
    color: #374151;
    font-weight: 600;
    padding-bottom: 4px !important;
  }
}

.process-op-banner {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin-bottom: 14px;
  padding: 10px 12px;
  border-radius: 8px;
  border: 1px solid transparent;
  font-size: 12px;
  line-height: 1.55;
  color: #4b5563;

  &[data-tone='info'] {
    border-color: #d6e4ff;
    background: linear-gradient(180deg, #f5f9ff, #eef4ff);
    color: #3b6fd9;
  }

  &[data-tone='internal'] {
    border-color: #bbf7d0;
    background: linear-gradient(180deg, #f3fdf7, #ecfdf3);
    color: #15803d;
  }

  &[data-tone='warn'] {
    border-color: #fde68a;
    background: linear-gradient(180deg, #fffbeb, #fef3c7);
    color: #b45309;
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
</style>

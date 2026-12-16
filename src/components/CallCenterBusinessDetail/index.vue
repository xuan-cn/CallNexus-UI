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

        <div v-if="isFormalTicket && currentDispatchStatus === '终止'" class="flow-note flow-note--warn">已终止</div>
        <div v-else-if="isFormalTicket && currentDispatchStatus === '未推送'" class="flow-note">
          尚未推送，推送后从「待签收」开始
          <el-button
            v-if="ticketDetail?.ticketNo && ticketDetail?.ticketStatus === 'OPEN'"
            v-hasPermi="['callcenter:ticket:create']"
            link
            type="primary"
            :loading="pushBusy"
            @click="pushToThirdParty"
          >推送第三方</el-button>
        </div>
        <ol v-else-if="isFormalTicket" class="flow-strip" aria-label="办理环节">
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

        <div class="ticket-action-bar">
          <span class="ticket-action-bar__label">办理操作</span>
          <el-button size="small" :disabled="processBusy || !canProcessTicket" @click="openProcessDialog('FOLLOW')">跟进</el-button>
          <el-button size="small" :disabled="processBusy || !canUrgeOrResend" @click="openProcessDialog('URGE')">催办</el-button>
          <el-button size="small" :disabled="processBusy || !canUrgeOrResend" @click="openProcessDialog('RESEND')">重发</el-button>
          <el-button size="small" type="danger" plain :disabled="processBusy || !canTerminateFormal" @click="openProcessDialog('TERMINATE')">终止</el-button>
          <el-tooltip
            :disabled="canVisitOrSatisfaction"
            content="二级报到「上报」后方可回访/登记满意度"
            placement="top"
          >
            <span class="ticket-action-bar__visit">
              <!-- 简易单只看回访进度，不切换人工/智能体 -->
              <template v-if="!isFormalTicket">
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
        <!-- 系统元数据 + 模板自定义字段同一张表，避免上下两截 -->
        <el-descriptions v-if="detail" class="detail-summary detail-unified" :column="2" border>
          <template v-if="businessType === 'CUSTOMER'">
            <el-descriptions-item label="主号码">{{ customerDetail?.primaryPhone }}</el-descriptions-item>
            <el-descriptions-item label="客户姓名">{{ customerDetail?.customerName || '未提供' }}</el-descriptions-item>
          </template>
          <template v-else>
            <el-descriptions-item label="工单编号">{{ ticketDetail?.ticketNo }}</el-descriptions-item>
            <el-descriptions-item label="工单状态">{{ ticketStatusLabel(ticketDetail?.ticketStatus) }}</el-descriptions-item>
            <el-descriptions-item label="工单标题" :span="2">{{ ticketDetail?.title || '-' }}</el-descriptions-item>
            <el-descriptions-item label="工单类型">{{ ticketKindLabel(ticketDetail?.ticketKind) }}</el-descriptions-item>
            <el-descriptions-item label="紧急程度">
              <el-tag v-if="ticketDetail" effect="plain" size="small" :style="urgencyTagStyle(ticketDetail)">{{ ticketDetail.urgencyName || '普通' }}</el-tag>
            </el-descriptions-item>
            <el-descriptions-item label="转办部门">{{ ticketDetail?.assignDeptName || ticketDetail?.suggestedDeptName || '-' }}</el-descriptions-item>
            <el-descriptions-item label="来电号码">{{ ticketDetail?.callerNumber || '-' }}</el-descriptions-item>
          </template>
          <el-descriptions-item label="来源通话">
            <el-button
              v-if="detail.sourceCallId"
              link
              type="primary"
              @click="activeTab = 'calls'"
            >查看通话记录</el-button>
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

        <div v-if="businessType === 'TICKET' && isFormalTicket" class="water-dispatch-panel" :class="{ 'is-empty': !waterDispatch && !waterStatusLoading }">
          <div class="section-title row-between">
            <span>二级办理详情</span>
            <span v-if="waterDispatch?.updatedAt" class="dispatch-updated">更新 {{ waterDispatch.updatedAt }}</span>
          </div>
          <div v-if="!waterDispatch && !waterStatusLoading" class="dispatch-empty">
            <span class="dispatch-empty__dot" aria-hidden="true" />
            <p>尚未推送二级，暂无签收 / 派工 / 上报回写</p>
          </div>
          <el-descriptions v-else-if="waterDispatch" class="detail-summary" :column="2" border>
            <el-descriptions-item label="外部工单号">{{ waterDispatch.externalTicketNo || '-' }}</el-descriptions-item>
            <el-descriptions-item label="处置状态">
              <el-tag size="small" effect="plain" :type="dispatchStatusTagType(waterDispatch.status)">{{ waterDispatch.status || '-' }}</el-tag>
            </el-descriptions-item>
            <el-descriptions-item label="签收部门">{{ waterDispatch.signDept || '-' }}</el-descriptions-item>
            <el-descriptions-item label="签收人">{{ waterDispatch.signPerson || '-' }}</el-descriptions-item>
            <el-descriptions-item label="签收时间">{{ waterDispatch.signTime || '-' }}</el-descriptions-item>
            <el-descriptions-item label="派工时间">{{ waterDispatch.assignTime || '-' }}</el-descriptions-item>
            <el-descriptions-item label="责任人">{{ waterDispatch.responsiblePerson || '-' }}</el-descriptions-item>
            <el-descriptions-item label="联系电话">{{ waterDispatch.responsiblePhone || '-' }}</el-descriptions-item>
            <el-descriptions-item label="实际进场">{{ waterDispatch.actualArrivalTime || '-' }}</el-descriptions-item>
            <el-descriptions-item label="办结时间">{{ waterDispatch.closeTime || '-' }}</el-descriptions-item>
            <el-descriptions-item label="事件原因" :span="2">
              <span class="desc-multiline">{{ waterDispatch.eventCause || '-' }}</span>
            </el-descriptions-item>
            <el-descriptions-item label="处置措施" :span="2">
              <span class="desc-multiline">{{ waterDispatch.handleMeasure || '-' }}</span>
            </el-descriptions-item>
            <el-descriptions-item label="处理结果" :span="2">
              <span class="desc-multiline">{{ waterDispatch.handleResult || '-' }}</span>
            </el-descriptions-item>
            <el-descriptions-item label="用户意见" :span="2">
              <span class="desc-multiline">{{ waterDispatch.userOpinion || '-' }}</span>
            </el-descriptions-item>
            <el-descriptions-item label="备注" :span="2">
              <span class="desc-multiline">{{ waterDispatch.remark || '-' }}</span>
            </el-descriptions-item>
            <el-descriptions-item label="办理附件" :span="2">
              <div v-if="dispatchAttachmentItems.length" class="dispatch-attach">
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
              <span v-else class="text-muted">暂无附件</span>
            </el-descriptions-item>
          </el-descriptions>
        </div>

        <div v-if="businessType === 'TICKET' && ticketDetail" class="ticket-process-panel">
          <div class="section-title">回访信息</div>
          <el-descriptions class="detail-summary" :column="2" border>
            <el-descriptions-item label="回访方式">{{ visitModeLabel(ticketDetail.visitMode) }}</el-descriptions-item>
            <el-descriptions-item label="回访状态">{{ visitStatusLabel(normalizedVisitStatus) }}</el-descriptions-item>
            <el-descriptions-item label="满意度" :span="2">{{ ticketDetail.aiSatisfaction || '-' }}</el-descriptions-item>
            <el-descriptions-item label="客户意见" :span="2">
              <div class="opinion-block">
                <span class="desc-multiline" :class="{ 'desc-multiline--clamp': !opinionExpanded }">
                  {{ ticketDetail.aiCustomerOpinion || '-' }}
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

      </div>

      <div class="detail-right">
        <div class="side-panel" :class="{ 'is-scrolling': sidePanelScrolling }" @scroll.capture="handleSideScroll">
          <el-tabs v-model="activeTab">
            <el-tab-pane v-if="businessType === 'CUSTOMER' && businessCallId" label="通话辅助" name="assist">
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
            <el-tab-pane v-if="businessType === 'CUSTOMER'" label="电话号码" name="phones">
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
              <template v-if="businessType === 'CUSTOMER'">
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
              </template>
              <div v-else>
                <el-timeline v-if="processEvents.length">
                  <el-timeline-item
                    v-for="item in processEvents"
                    :key="String(item.id)"
                    :timestamp="item.createTime"
                    placement="top"
                  >
                    <el-card shadow="never">
                      <div class="follow-up-content">
                        <strong>{{ chineseProcessEventTitle(item) }}</strong>
                        <span v-if="chineseProcessEventContent(item)">：{{ chineseProcessEventContent(item) }}</span>
                      </div>
                      <div class="follow-up-user">操作人：{{ chineseOperatorName(item.operatorName) }}</div>
                    </el-card>
                  </el-timeline-item>
                </el-timeline>
                <el-empty v-else description="暂无过程/跟进记录" :image-size="48" />
              </div>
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
  <el-dialog v-model="processDialogVisible" :title="processDialogTitle" width="520px" append-to-body destroy-on-close>
    <el-form label-width="96px">
      <template v-if="processDialogAction === 'SATISFACTION'">
        <el-alert
          v-if="satisfactionReadonly"
          type="info"
          :closable="false"
          show-icon
          class="mb12"
          title="当前为查看模式。如需修改，请点「补登记」。"
        />
        <el-alert
          v-else-if="String(ticketDetail?.visitMode || '').toUpperCase() === 'MANUAL'"
          type="info"
          :closable="false"
          show-icon
          class="mb12"
          title="人工回访结果登记后，回访状态将更新为「已回访」。"
        />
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
      <template v-else-if="processDialogAction === 'FOLLOW'">
        <el-alert
          type="info"
          :closable="false"
          show-icon
          class="mb12"
          title="用户再来电提出新诉求：追加跟进记录；正式单已推二级时同步客户。"
        />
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
      <template v-else-if="['URGE', 'RESEND', 'TERMINATE'].includes(processDialogAction)">
        <el-alert
          :type="processDialogAction === 'TERMINATE' ? 'warning' : 'info'"
          :closable="false"
          show-icon
          class="mb12"
          :title="secondaryOpHint"
        />
        <el-form-item label="来电号码">
          <el-input v-model="processForm.callerNumber" clearable placeholder="再次来电号码" />
        </el-form-item>
        <el-form-item v-if="processDialogAction === 'RESEND'" label="建议单位">
          <el-input
            v-model="processForm.suggestedDeptName"
            clearable
            placeholder="改派时填写建议处置单位，不改派可空"
          />
        </el-form-item>
        <el-form-item label="说明" required>
          <el-input
            v-model="processForm.content"
            type="textarea"
            :rows="4"
            maxlength="1000"
            show-word-limit
            :placeholder="processDialogTitle + '说明'"
          />
        </el-form-item>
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
        <el-button type="primary" :loading="processBusy" @click="submitProcessAction">确认</el-button>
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
  type TicketProcessAction,
  type TicketProcessEventVO,
  TicketVO
} from '@/api/callcenter/ticket';
import TicketCallbackDrawer from '@/views/callcenter/ticket/TicketCallbackDrawer.vue';
import { suggestVisitMode } from '@/utils/callcenter/water-collect-schema';
import DynamicFormSelect from '@/components/callcenter/DynamicFormSelect.vue';
import { listCallRecords } from '@/api/callcenter/call-record';
import RecentCallerTags from '@/components/IncomingCallScreenPop/RecentCallerTags.vue';
import { hangupCauseLabel } from '@/api/callcenter/call-record/display';
import { CallDirection, CallRecordVO } from '@/api/callcenter/call-record/types';
import { useAgentDialBus } from '@/composables/useAgentDial';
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
  formatProcessEventContent,
  formatProcessEventTitle,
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
import { useDict } from '@/utils/dict';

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
const emit = defineEmits<{ (e: 'dispatch-changed', status?: string): void }>();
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
  suggestedDeptCode: ''
});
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
const sidePanelScrolling = ref(false);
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
const currentDispatchStatus = computed(() => {
  if (!isFormalTicket.value) return '—';
  if (waterDispatch.value?.status) return waterDispatch.value.status;
  if (ticketDetail.value?.dispatchStatus) return ticketDetail.value.dispatchStatus;
  if (ticketDetail.value?.externalTicketNo) return '待签收';
  return '未推送';
});
const dispatchStepActive = computed(() => {
  const status = currentDispatchStatus.value;
  if (status === '办结') return WATER_DISPATCH_STEPS.length;
  const index = WATER_DISPATCH_STEPS.indexOf(status as (typeof WATER_DISPATCH_STEPS)[number]);
  return index < 0 ? 0 : index;
});
const canProcessTicket = computed(() => {
  const status = ticketDetail.value?.ticketStatus;
  return status === 'OPEN' || status === 'PROCESSING';
});
/** 催办/重发/终止：正式单且已推二级、未办结/终止 */
const canSecondarySync = computed(() => {
  if (!canProcessTicket.value || !isFormalTicket.value) return false;
  const status = currentDispatchStatus.value;
  if (status === '未推送' || status === '—' || status === '办结' || status === '终止') return false;
  return Boolean(ticketDetail.value?.externalTicketNo || waterDispatch.value?.externalTicketNo);
});
const canUrgeOrResend = computed(() => canSecondarySync.value);
const canTerminateFormal = computed(() => (isFormalTicket.value ? canSecondarySync.value : canProcessTicket.value));
/** 正式单上报后才可回访/满意度；简易/反馈不限制 */
const canVisitOrSatisfaction = computed(() => {
  if (!isFormalTicket.value) return true;
  const status = currentDispatchStatus.value || '';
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
    TERMINATE: '终止工单',
    FOLLOW: '跟进·新诉求'
  };
  return map[processDialogAction.value] || processEventTypeLabel(processDialogAction.value);
});
const secondaryOpHint = computed(() => {
  if (processDialogAction.value === 'URGE') {
    return '用户再来电催进度：主流程不变，写入催办子表并同步二级。';
  }
  if (processDialogAction.value === 'RESEND') {
    return '办理不正确：原办理环节不变，子表补充新说明并同步二级。';
  }
  return '用户明确不需要再处理：终止本单并同步二级关闭。';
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
  const explicitQuery =
    props.businessType === 'CUSTOMER'
      ? { pageNum: 1, pageSize: 100, customerId: props.businessId }
      : { pageNum: 1, pageSize: 100, ticketId: props.businessId };
  const explicitRecords = (await listCallRecords(explicitQuery)).rows || [];
  if (request !== callRecordRequest) return;
  callRecords.value = explicitRecords;
  if (props.businessType !== 'CUSTOMER' && explicitRecords.length) return;
  const participantNumbers =
    props.businessType === 'CUSTOMER'
      ? [customerDetail.value?.primaryPhone, ...(customerDetail.value?.phones || []).map((phone) => phone.normalizedPhone || phone.phoneNumber)]
      : [ticketDetail.value?.callerNumber];
  const numbers = [...new Set(participantNumbers.filter(Boolean))] as string[];
  if (!numbers.length) return;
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
const openProcessDialog = (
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
  processForm.suggestedDeptCode = ticketDetail.value?.assignDeptCode || '';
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
      ElMessage.success('已标记人工回访，请登记回访结果');
      openProcessDialog('SATISFACTION', { edit: true });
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
      payload.content = processForm.content;
      payload.callerNumber = processForm.callerNumber || undefined;
      payload.bizCategory = processForm.bizCategory || undefined;
      payload.bizTopic = processForm.bizTopic || undefined;
      payload.district = processForm.district || undefined;
      payload.callReason = processForm.content || undefined;
    } else if (action === 'URGE' || action === 'RESEND' || action === 'TERMINATE') {
      payload.content = processForm.content;
      payload.callerNumber = processForm.callerNumber || undefined;
      if (action === 'RESEND') {
        payload.suggestedDeptName = processForm.suggestedDeptName || undefined;
        payload.suggestedDeptCode = processForm.suggestedDeptCode || undefined;
      }
    } else {
      payload.content = processForm.content;
    }
    const { data } = await applyTicketProcess(props.businessId, payload);
    detail.value = data;
    processDialogVisible.value = false;
    ElMessage.success(`${processDialogTitle.value}已提交`);
    await Promise.all([loadProcessEvents(), refreshWaterStatus()]);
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

/** 抽屉模式：未推送正式单首次推送（与处理页「推送第三方」一致，需核对内容） */
const pushToThirdParty = async () => {
  const ticket = ticketDetail.value;
  if (!ticket?.ticketNo || pushBusy.value) return;
  if (ticket.ticketStatus !== 'OPEN') {
    ElMessage.warning('仅待处理正式工单可推送');
    return;
  }
  pushBusy.value = true;
  try {
    const answer = await ElMessageBox.prompt('核对工单内容。系统会按已修改的部门或当前建议取第三方编码。', '推送已登记工单', {
      inputType: 'textarea',
      inputValue: ticket.callReason || '',
      inputValidator: (text) => !!text?.trim() || '请填写工单内容',
      confirmButtonText: '确认推送',
      cancelButtonText: '取消'
    }).catch(() => null);
    if (!answer) return;
    const result = await pushWaterSecondaryTicket({
      ticketNo: ticket.ticketNo,
      callerNumber: ticket.callerNumber || '',
      accountNo: ticket.accountNo,
      issueDescription: answer.value.trim(),
      urgency: ticket.urgencyName || '普通',
      pushedAt: ''
    });
    if (!result.accepted || !result.externalTicketNo) {
      ElMessage.info(secondaryPushFriendlyMessage(result.message) || '二级暂未推送成功，可稍后重试');
      return;
    }
    ElMessage.success('已收到第三方回执');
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

.water-dispatch-panel {
  margin-top: 14px;
  padding-top: 8px;

  &.is-empty {
    padding-bottom: 2px;
  }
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
  gap: 8px;
}
.dispatch-attach__images {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.dispatch-attach__thumb {
  width: 88px;
  height: 88px;
  border-radius: 6px;
  border: 1px solid #e5e7eb;
  overflow: hidden;
  cursor: pointer;
  background: #f5f7fa;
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
  width: 100px;
  min-width: 100px;
  max-width: 100px;
  padding: 10px 12px;
  white-space: nowrap;
  word-break: keep-all;
  color: #909399;
  font-weight: 600;
  background: #fafafa;
  vertical-align: top;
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
  white-space: pre-line;
  line-height: 1.8;
  overflow-wrap: anywhere;
  color: #303133;
}

.follow-up-user {
  margin-top: 8px;
  font-size: 12px;
  color: #909399;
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
  margin-bottom: 12px;
  border: 1px solid #ebeef5;
  border-radius: 8px;
  background: #fff;
}

.call-record-item :deep(.el-card__body) {
  padding: 14px;
}

.call-record-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  color: #909399;
  font-size: 12px;
}

.call-record-number {
  margin: 12px 0;
  color: #303133;
  font-size: 16px;
  font-weight: 700;
}

.call-record-meta {
  display: flex;
  flex-direction: column;
  gap: 6px;
  color: #606266;
  font-size: 13px;
}

.call-record-audio {
  width: 100%;
  height: 34px;
  margin-top: 12px;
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

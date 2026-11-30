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
            <el-button
              v-if="waterConfigMode === 'MOCK' && ticketDetail?.ticketNo && isFormalTicket"
              link
              type="warning"
              @click="advanceMockWaterStatus"
            >模拟推进</el-button>
          </div>
        </div>

        <div v-if="isFormalTicket && currentDispatchStatus === '终止'" class="flow-note flow-note--warn">已终止</div>
        <div v-else-if="isFormalTicket && currentDispatchStatus === '未推送'" class="flow-note">尚未推送，推送后从「待签收」开始</div>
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
          <el-button size="small" :disabled="processBusy" @click="openProcessDialog('VISIT')">回访分流</el-button>
          <el-button size="small" :disabled="processBusy" @click="openProcessDialog('SATISFACTION')">满意度</el-button>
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
        </div>
        <el-descriptions v-if="detail" class="detail-summary" :column="2" border>
          <template v-if="businessType === 'CUSTOMER'">
            <el-descriptions-item label="主号码">{{ customerDetail?.primaryPhone }}</el-descriptions-item>
            <el-descriptions-item label="客户姓名">{{ customerDetail?.customerName || '未提供' }}</el-descriptions-item>
          </template>
          <template v-else>
            <el-descriptions-item label="工单编号">{{ ticketDetail?.ticketNo }}</el-descriptions-item>
            <el-descriptions-item label="工单状态">{{ ticketStatusLabel(ticketDetail?.ticketStatus) }}</el-descriptions-item>
            <el-descriptions-item label="工单类型">{{ ticketKindLabel(ticketDetail?.ticketKind) }}</el-descriptions-item>
            <el-descriptions-item label="来电来源">{{ callSourceLabel(ticketDetail?.callSource) }}</el-descriptions-item>
            <el-descriptions-item label="问题描述" :span="2">{{ ticketDetail?.callReason || '-' }}</el-descriptions-item>
            <el-descriptions-item label="业务类别">{{ ticketDetail?.bizCategory || '-' }}</el-descriptions-item>
            <el-descriptions-item label="业务主题">{{ ticketDetail?.bizTopic || '-' }}</el-descriptions-item>
            <el-descriptions-item label="转办部门">{{ ticketDetail?.assignDeptName || '-' }}</el-descriptions-item>
            <el-descriptions-item label="户号">{{ ticketDetail?.accountNo || '-' }}</el-descriptions-item>
            <el-descriptions-item label="紧急程度">
              <el-tag v-if="ticketDetail" effect="plain" size="small" :style="urgencyTagStyle(ticketDetail)">{{ ticketDetail.urgencyName || '普通' }}</el-tag>
            </el-descriptions-item>
            <el-descriptions-item label="来电号码">{{ ticketDetail?.callerNumber || '-' }}</el-descriptions-item>
          </template>
          <el-descriptions-item label="来源通话">{{ detail.sourceCallId || '-' }}</el-descriptions-item>
          <el-descriptions-item label="创建时间">{{ detail.createTime }}</el-descriptions-item>
        </el-descriptions>

        <div v-if="businessType === 'TICKET'" class="water-dispatch-panel">
          <div class="section-title">二级办理详情</div>
          <el-empty v-if="!waterDispatch && !waterStatusLoading" description="尚未推送或暂无回调数据" :image-size="52" />
          <el-descriptions v-else-if="waterDispatch" :column="2" border size="small">
            <el-descriptions-item label="外部工单号">{{ waterDispatch.externalTicketNo || '-' }}</el-descriptions-item>
            <el-descriptions-item label="处置状态">
              <el-tag effect="plain" :type="dispatchStatusTagType(waterDispatch.status)">{{ waterDispatch.status }}</el-tag>
            </el-descriptions-item>
            <el-descriptions-item label="签收部门">{{ waterDispatch.signDept || '-' }}</el-descriptions-item>
            <el-descriptions-item label="签收人">{{ waterDispatch.signPerson || '-' }}</el-descriptions-item>
            <el-descriptions-item label="签收时间">{{ waterDispatch.signTime || '-' }}</el-descriptions-item>
            <el-descriptions-item label="派工时间">{{ waterDispatch.assignTime || '-' }}</el-descriptions-item>
            <el-descriptions-item label="责任人">{{ waterDispatch.responsiblePerson || '-' }}</el-descriptions-item>
            <el-descriptions-item label="联系电话">{{ waterDispatch.responsiblePhone || '-' }}</el-descriptions-item>
            <el-descriptions-item label="实际进场">{{ waterDispatch.actualArrivalTime || '-' }}</el-descriptions-item>
            <el-descriptions-item label="处理结果">{{ waterDispatch.handleResult || '-' }}</el-descriptions-item>
            <el-descriptions-item label="进场">{{ waterDispatch.arrivalOnTime || '-' }}</el-descriptions-item>
            <el-descriptions-item label="超时">{{ waterDispatch.overtime || '-' }}</el-descriptions-item>
            <el-descriptions-item label="合格">{{ waterDispatch.qualified || '-' }}</el-descriptions-item>
            <el-descriptions-item label="误判">{{ waterDispatch.misjudged || '-' }}</el-descriptions-item>
            <el-descriptions-item label="工时">{{ waterDispatch.workHours ?? '-' }}</el-descriptions-item>
            <el-descriptions-item label="办结时间">{{ waterDispatch.closeTime || '-' }}</el-descriptions-item>
            <el-descriptions-item label="满意度">{{ waterDispatch.satisfaction || '-' }}</el-descriptions-item>
            <el-descriptions-item label="责任方">{{ waterDispatch.responsibility || '-' }}</el-descriptions-item>
            <el-descriptions-item label="催办">{{ waterDispatch.urged || '-' }}</el-descriptions-item>
            <el-descriptions-item label="重发">{{ waterDispatch.resent || '-' }}</el-descriptions-item>
            <el-descriptions-item label="终止">{{ waterDispatch.terminated || '-' }}</el-descriptions-item>
            <el-descriptions-item label="用户意见" :span="2">{{ waterDispatch.userOpinion || '-' }}</el-descriptions-item>
            <el-descriptions-item label="备注" :span="2">{{ waterDispatch.remark || '-' }}</el-descriptions-item>
            <el-descriptions-item label="更新时间">{{ waterDispatch.updatedAt || '-' }}</el-descriptions-item>
          </el-descriptions>
        </div>

        <div v-if="businessType === 'TICKET' && ticketDetail" class="ticket-process-panel">
          <div class="section-title row-between">
            <span>闭环补充</span>
            <el-button link type="primary" :loading="processEventsLoading" @click="loadProcessEvents">刷新过程</el-button>
          </div>
          <el-descriptions :column="2" border size="small" class="mb-2">
            <el-descriptions-item label="审核状态">{{ auditStatusLabel(ticketDetail.auditStatus) }}</el-descriptions-item>
            <el-descriptions-item label="回传状态">{{ returnStatusLabel(ticketDetail.returnStatus) }}</el-descriptions-item>
            <el-descriptions-item label="回传渠道">{{ callSourceLabel(ticketDetail.returnChannel) }}</el-descriptions-item>
            <el-descriptions-item label="回传单号">{{ ticketDetail.returnRefNo || '-' }}</el-descriptions-item>
            <el-descriptions-item label="媒体核对">
              {{ ticketDetail.mediaChecked == null ? '-' : ticketDetail.mediaChecked === 1 ? '已核对' : '未核对' }}
            </el-descriptions-item>
            <el-descriptions-item label="回访方式">{{ visitModeLabel(ticketDetail.visitMode) }}</el-descriptions-item>
            <el-descriptions-item label="智能体满意度">{{ ticketDetail.aiSatisfaction || '-' }}</el-descriptions-item>
            <el-descriptions-item label="客户意见">{{ ticketDetail.aiCustomerOpinion || '-' }}</el-descriptions-item>
          </el-descriptions>
          <div v-if="isGovOrMedia || isMediaSource" class="process-action-row">
            <el-button
              v-if="isGovOrMedia"
              size="small"
              type="primary"
              plain
              :disabled="processBusy"
              @click="openProcessDialog('AUDIT')"
            >审核</el-button>
            <el-button
              v-if="isGovOrMedia"
              size="small"
              type="primary"
              plain
              :disabled="processBusy"
              @click="openProcessDialog('RETURN')"
            >回传来源</el-button>
            <el-button
              v-if="isMediaSource"
              size="small"
              :disabled="processBusy"
              @click="openProcessDialog('MEDIA_CHECK')"
            >媒体核对</el-button>
            <el-button size="small" :loading="extractingOpinion" @click="runExtractOpinion">抽取意见</el-button>
          </div>
          <el-table :data="processEvents" size="small" max-height="220" empty-text="暂无过程记录" class="mt-2">
            <el-table-column prop="createTime" label="时间" width="160" />
            <el-table-column prop="title" label="类型" width="100" />
            <el-table-column prop="operatorName" label="操作人" width="100" />
            <el-table-column prop="content" label="说明" min-width="180" show-overflow-tooltip />
          </el-table>
        </div>

        <div v-if="customFields.length" class="custom-detail">
          <div class="section-title">自定义字段</div>
          <el-row :gutter="12">
            <el-col v-for="field in customFields" :key="field.code" :span="field.layoutSpan">
              <div class="custom-field">
                <div class="custom-field-label">{{ field.label }}</div>
                <file-upload v-if="field.fieldType === 'FILE' && field.rawValue" :model-value="field.rawValue" :is-show-tip="false" disabled />
                <div v-else class="custom-field-value">{{ field.value }}</div>
              </div>
            </el-col>
          </el-row>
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
                            <el-select
                              v-else
                              v-model="ticketDraftForm.formData[field.fieldCode]"
                              :multiple="field.fieldType === 'MULTI_SELECT'"
                              clearable
                              filterable
                              class="w-full"
                            >
                              <el-option v-for="option in field.options || []" :key="option.value" :label="option.label" :value="option.value" />
                            </el-select>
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
                      <div class="follow-up-content">{{ item.content }}</div>
                      <div class="follow-up-user">跟进人：{{ item.followUpByName || item.followUpBy || '-' }}</div>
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
                <el-empty v-else description="暂无过程/跟进记录" :image-size="70" />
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
  <el-dialog v-model="processDialogVisible" :title="processDialogTitle" width="520px" append-to-body destroy-on-close>
    <el-form label-width="96px">
      <template v-if="processDialogAction === 'AUDIT'">
        <el-form-item label="审核级别" required>
          <el-radio-group v-model="processForm.auditLevel">
            <el-radio value="SECTION">科室审核</el-radio>
            <el-radio value="DIRECTOR">科长审核</el-radio>
          </el-radio-group>
        </el-form-item>
      </template>
      <template v-else-if="processDialogAction === 'RETURN'">
        <el-form-item label="回传渠道" required>
          <el-select v-model="processForm.returnChannel" style="width: 100%">
            <el-option label="12345" value="GOV_12345" />
            <el-option label="媒体" value="MEDIA" />
            <el-option label="其他" value="OTHER" />
          </el-select>
        </el-form-item>
        <el-form-item label="回传单号">
          <el-input v-model="processForm.returnRefNo" clearable placeholder="可选" />
        </el-form-item>
        <el-form-item label="回传内容" required>
          <el-input v-model="processForm.returnContent" type="textarea" :rows="3" maxlength="1000" show-word-limit />
        </el-form-item>
      </template>
      <template v-else-if="processDialogAction === 'MEDIA_CHECK'">
        <el-form-item label="是否刊登">
          <el-switch v-model="processForm.mediaChecked" active-text="已核对刊登" inactive-text="未刊登/待核" />
        </el-form-item>
        <el-form-item label="核对说明">
          <el-input v-model="processForm.mediaCheckNote" type="textarea" :rows="3" maxlength="500" show-word-limit />
        </el-form-item>
      </template>
      <template v-else-if="processDialogAction === 'VISIT'">
        <el-form-item label="回访方式" required>
          <el-radio-group v-model="processForm.visitMode">
            <el-radio value="MANUAL">人工回访</el-radio>
            <el-radio value="AI">智能回访</el-radio>
            <el-radio value="NONE">暂不回访</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-alert
          type="info"
          :closable="false"
          show-icon
          title="12345/媒体/紧急建议人工回访；其余可走智能回访。选定后可在「工单回访」中执行。"
        />
      </template>
      <template v-else-if="processDialogAction === 'SATISFACTION'">
        <el-form-item label="满意度">
          <el-select v-model="processForm.satisfaction" clearable style="width: 100%">
            <el-option label="满意" value="满意" />
            <el-option label="一般" value="一般" />
            <el-option label="不满意" value="不满意" />
            <el-option label="未知" value="未知" />
          </el-select>
        </el-form-item>
        <el-form-item label="客户意见">
          <el-input v-model="processForm.customerOpinion" type="textarea" :rows="3" maxlength="1000" show-word-limit />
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
      <el-form-item v-if="['AUDIT', 'VISIT'].includes(processDialogAction)" label="备注">
        <el-input v-model="processForm.content" type="textarea" :rows="2" maxlength="500" show-word-limit />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="processDialogVisible = false">取消</el-button>
      <el-button type="primary" :loading="processBusy" @click="submitProcessAction">确认</el-button>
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
  extractTicketOpinion,
  getTicket,
  listTicketEvents,
  type TicketProcessAction,
  type TicketProcessEventVO,
  TicketVO
} from '@/api/callcenter/ticket';
import { suggestVisitMode } from '@/utils/callcenter/water-collect-schema';
import { listCallRecords } from '@/api/callcenter/call-record';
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
  auditStatusLabel,
  callSourceLabel,
  formatProcessEventContent,
  processEventTypeLabel,
  returnStatusLabel,
  ticketKindLabel,
  ticketStatusLabel,
  visitModeLabel
} from '@/utils/callcenter/ticketLabels';
import {
  getWaterDispatchStatus,
  getWaterRuntimeMode,
  mockAdvanceDispatch,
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
const processEvents = ref<TicketProcessEventVO[]>([]);
const processEventsLoading = ref(false);
const processBusy = ref(false);
const extractingOpinion = ref(false);
const processDialogVisible = ref(false);
const processDialogAction = ref<TicketProcessAction>('URGE');
const processForm = reactive({
  content: '',
  auditLevel: 'SECTION' as 'SECTION' | 'DIRECTOR',
  returnChannel: 'GOV_12345',
  returnRefNo: '',
  returnContent: '',
  mediaChecked: true,
  mediaCheckNote: '',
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
const isGovOrMedia = computed(() => {
  const source = String(ticketDetail.value?.callSource || '').toUpperCase();
  return source === 'GOV_12345' || source === 'MEDIA';
});
const isMediaSource = computed(() => String(ticketDetail.value?.callSource || '').toUpperCase() === 'MEDIA');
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
const dispatchStatusTagType = (status?: string): 'primary' | 'success' | 'warning' | 'info' | 'danger' => {
  if (status === '办结') return 'success';
  if (status === '终止' || status === '未推送') return 'info';
  if (status === '待签收' || status === '上报') return 'warning';
  if (status === '处理中' || status === '进场' || status === '派工' || status === '已签收') return 'primary';
  return 'info';
};
const processDialogTitle = computed(() => {
  const map: Partial<Record<TicketProcessAction, string>> = {
    TERMINATE: '终止工单',
    FOLLOW: '跟进·新诉求',
    AUDIT: '来源审核',
    MEDIA_CHECK: '媒体刊登核对',
    VISIT: '回访分流',
    SATISFACTION: '满意度/客户意见',
    EDIT: '修改内容'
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
const customFields = computed(() => {
  const formData = detail.value?.formData || {};
  return (template.value?.fields || []).map((field) => ({
    code: field.fieldCode,
    label: field.fieldName,
    value: displayValue(formData[field.fieldCode], field),
    rawValue: formData[field.fieldCode],
    fieldType: field.fieldType,
    layoutSpan: field.layoutSpan || 12
  }));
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
const loadCallRecords = async () => {
  if (!props.businessId) {
    callRecords.value = [];
    return;
  }
  const explicitQuery =
    props.businessType === 'CUSTOMER'
      ? { pageNum: 1, pageSize: 100, customerId: props.businessId }
      : { pageNum: 1, pageSize: 100, ticketId: props.businessId };
  callRecords.value = (await listCallRecords(explicitQuery)).rows;
  if (callRecords.value.length) return;
  const participantNumbers =
    props.businessType === 'CUSTOMER'
      ? (customerDetail.value?.phones || []).map((phone) => phone.normalizedPhone || phone.phoneNumber)
      : [ticketDetail.value?.callerNumber];
  const numbers = [...new Set(participantNumbers.filter(Boolean))] as string[];
  if (!numbers.length && customerDetail.value?.primaryPhone) numbers.push(customerDetail.value.primaryPhone);
  if (!numbers.length) return;
  const fallbackRecords = await Promise.all(numbers.map((participantNumber) => listCallRecords({ pageNum: 1, pageSize: 100, participantNumber })));
  callRecords.value = [...new Map(fallbackRecords.flatMap((response) => response.rows).map((record) => [String(record.id), record])).values()].sort(
    (left, right) => String(right.startedAt || '').localeCompare(String(left.startedAt || ''))
  );
};
const directionLabel = (direction: CallDirection) =>
  ({ INBOUND: '呼入', OUTBOUND: '呼出', INTERNAL: '内部通话', UNKNOWN: '未知' })[direction] || direction;
const urgencyTagStyle = (ticket: TicketVO) => {
  const color = ticket.urgencyColor || '#909399';
  return { color, borderColor: color, backgroundColor: `${color}14` };
};
const chineseProcessEventTitle = (item?: { title?: string; eventType?: string }) => {
  const title = formatProcessEventContent(item?.title || '');
  if (title && !/^[A-Z_]+$/.test(title)) return title;
  return processEventTypeLabel(item?.eventType);
};
const chineseProcessEventContent = (item?: { content?: string }) => formatProcessEventContent(item?.content);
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
const openProcessDialog = (action: TicketProcessAction) => {
  processDialogAction.value = action;
  processForm.content = '';
  processForm.auditLevel = 'SECTION';
  processForm.returnChannel = String(ticketDetail.value?.callSource || 'GOV_12345').toUpperCase() === 'MEDIA' ? 'MEDIA' : 'GOV_12345';
  processForm.returnRefNo = ticketDetail.value?.sourceRefNo || '';
  processForm.returnContent = '';
  processForm.mediaChecked = ticketDetail.value?.mediaChecked !== 0;
  processForm.mediaCheckNote = ticketDetail.value?.mediaCheckNote || '';
  processForm.visitMode =
    (ticketDetail.value?.visitMode as 'NONE' | 'MANUAL' | 'AI') ||
    suggestVisitMode({
      callSource: ticketDetail.value?.callSource,
      urgencyCode: ticketDetail.value?.urgencyCode,
      urgencyName: ticketDetail.value?.urgencyName
    });
  processForm.satisfaction = ticketDetail.value?.aiSatisfaction || '';
  processForm.customerOpinion = ticketDetail.value?.aiCustomerOpinion || '';
  processForm.callerNumber = ticketDetail.value?.callerNumber || '';
  processForm.bizCategory = ticketDetail.value?.bizCategory || '';
  processForm.bizTopic = ticketDetail.value?.bizTopic || '';
  processForm.district = ticketDetail.value?.district || '';
  processForm.callReason = '';
  processForm.suggestedDeptName = ticketDetail.value?.assignDeptName || '';
  processForm.suggestedDeptCode = ticketDetail.value?.assignDeptCode || '';
  processDialogVisible.value = true;
};
const submitProcessAction = async () => {
  if (!props.businessId) return;
  processBusy.value = true;
  try {
    const action = processDialogAction.value;
    const payload: Parameters<typeof applyTicketProcess>[1] = { action };
    if (action === 'AUDIT') {
      payload.auditLevel = processForm.auditLevel;
      payload.content = processForm.content || undefined;
    } else if (action === 'RETURN') {
      payload.returnChannel = processForm.returnChannel;
      payload.returnRefNo = processForm.returnRefNo || undefined;
      payload.returnContent = processForm.returnContent;
    } else if (action === 'MEDIA_CHECK') {
      payload.mediaChecked = processForm.mediaChecked;
      payload.mediaCheckNote = processForm.mediaCheckNote || undefined;
    } else if (action === 'VISIT') {
      payload.visitMode = processForm.visitMode;
      payload.content = processForm.content || undefined;
    } else if (action === 'SATISFACTION') {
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
const runExtractOpinion = async () => {
  if (!props.businessId) return;
  extractingOpinion.value = true;
  try {
    const sourceText = [ticketDetail.value?.callReason, ticketDetail.value?.aiCustomerOpinion].filter(Boolean).join('\n');
    const { data } = await extractTicketOpinion(props.businessId, sourceText || undefined);
    detail.value = data;
    ElMessage.success(`已抽取：${data.aiSatisfaction || '未知'}`);
    await loadProcessEvents();
  } catch (error: any) {
    ElMessage.error(error?.message || '抽取失败');
  } finally {
    extractingOpinion.value = false;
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
    if (cached) waterDispatch.value = cached;
    waterDispatch.value = await queryWaterTicketStatus(ticket.ticketNo, cached?.externalTicketNo || ticket.externalTicketNo);
    emit('dispatch-changed', waterDispatch.value?.status || ticket.dispatchStatus);
  } catch (error: any) {
    if (!waterDispatch.value) ElMessage.warning(error?.message || '暂无法查询二级工单状态');
  } finally {
    waterStatusLoading.value = false;
  }
};

const advanceMockWaterStatus = async () => {
  const ticket = detail.value as TicketVO | undefined;
  if (!ticket?.ticketNo) return;
  try {
    waterDispatch.value = await mockAdvanceDispatch(ticket.ticketNo);
    emit('dispatch-changed', waterDispatch.value?.status);
    ElMessage.success(`模拟推进至：${waterDispatch.value.status}`);
  } catch (error: any) {
    ElMessage.warning(error?.message || '模拟推进失败');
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
  await loadDetail();
  startAssistStream();
});

watch(
  () => [isPage.value, props.businessId] as const,
  async ([page, id]) => {
    if (!page || !id) return;
    visible.value = true;
    await loadDetail();
    startAssistStream();
  },
  { immediate: true }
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
  refreshWaterStatus,
  advanceMockWaterStatus,
  processBusy,
  canProcessTicket,
  waterStatusLoading,
  waterConfigMode
});
</script>

<style scoped lang="scss">
.ticket-process-panel {
  margin-top: 14px;
  padding: 12px 14px;
  border: 1px solid #e6edf8;
  border-radius: 12px;
  background: #fbfcfe;
}

.process-action-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 10px 0 4px;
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
  border: 1px solid #e2eaf4;
  border-radius: 10px;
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
    color: #16324f;
    font-size: 13px;
  }
}

.ticket-flow-block__hint {
  color: #64748b;
  font-size: 12px;
}

.ticket-flow-block__tools {
  display: flex;
  flex-wrap: wrap;
  gap: 2px;
}

.flow-note {
  margin-bottom: 8px;
  color: #64748b;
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
  color: #94a3b8;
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
    color: #1d4ed8;
    font-weight: 600;

    .flow-strip__dot {
      background: #3b82f6;
      border-color: #3b82f6;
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
  color: #64748b;
  font-size: 12px;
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
  background: linear-gradient(180deg, #f7faff 0%, #ffffff 28%);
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
  background: linear-gradient(180deg, rgba(255, 255, 255, 0) 0%, #fff 28%);
  border-top: 1px solid #e8eef6;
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
    color: #17345f;
    font-size: 15px;
  }

  span {
    color: #8391a7;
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
  border: 1px solid #e3eaf4;
  border-radius: 12px;
  background: #f7f9fc;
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
  color: #243552;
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
    background: #edf6ff;
  }

  &.selected {
    border-color: #5c9ee8;
    box-shadow: 0 0 0 2px rgba(64, 158, 255, 0.1);
  }
}

.assist-speaker {
  margin-bottom: 3px;
  color: #8190a6;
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
  background: linear-gradient(155deg, #f6fbff, #eef6ff);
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
  border: 1px solid #d9e7fb;
  border-radius: 12px;
  background: linear-gradient(135deg, #f7fbff, #eef6ff);

  p {
    margin: 10px 0;
    color: #46566f;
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
  border-top: 1px solid #dce8f8;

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
  border: 1px solid #dce8f8;
  border-radius: 10px;
  background: #fff;

  :deep(.el-form-item) {
    margin-bottom: 14px;
  }

  :deep(.el-form-item__label) {
    color: #53637a;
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
  border-top: 1px solid #edf1f6;

  strong {
    color: #27364d;
    font-size: 13px;
  }

  span {
    color: #8391a7;
    font-size: 11px;
  }
}

.w-full {
  width: 100%;
}

.recommendation-title {
  color: #17345f;
  font-size: 14px;
  font-weight: 700;
}

.recommendation-content {
  margin-top: 12px;
  padding: 12px;
  border-radius: 10px;
  color: #1d3557;
  font-size: 13px;
  line-height: 1.75;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  background: #fff;
  box-shadow: 0 6px 18px rgba(45, 96, 158, 0.08);
}

.recommendation-actions {
  justify-content: flex-end;
  margin-top: 8px;
  color: #97a3b6;
  font-size: 11px;
}

.assist-thinking,
.assist-failed {
  display: flex;
  align-items: center;
  gap: 6px;
  min-height: 120px;
  color: #7d899b;
  font-size: 12px;
}

.assist-thinking i {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #aeb8c7;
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
  border: 1px solid #dce8f8;
  border-radius: 14px;
  background: radial-gradient(circle at 100% 0%, rgba(56, 189, 248, 0.16), transparent 42%), linear-gradient(135deg, #f4f9ff, #eef5ff);
}

.customer-avatar {
  display: grid;
  place-items: center;
  width: 46px;
  height: 46px;
  color: #fff;
  font-size: 18px;
  font-weight: 700;
  border-radius: 14px;
  background: linear-gradient(145deg, #38bdf8, #2563eb);
  box-shadow: 0 8px 16px rgba(37, 99, 235, 0.22);
}

.customer-hero-copy {
  display: grid;
  gap: 4px;
  min-width: 0;
  flex: 1;

  strong {
    overflow: hidden;
    color: #15233d;
    font-size: 16px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  small {
    color: #6b7c94;
    font-size: 12px;
  }
}

.detail-summary {
  overflow: hidden;
  border-radius: 12px;
}

.detail-summary :deep(.el-descriptions__label) {
  width: 92px;
  color: #5b6b82;
  font-weight: 600;
  background: #f5f8fc;
}

.detail-summary :deep(.el-descriptions__content) {
  color: #24324c;
  font-weight: 500;
}

.custom-detail {
  padding: 14px;
  margin-top: 16px;
  border: 1px solid #dce8f8;
  border-radius: 12px;
  background: linear-gradient(180deg, #ffffff, #f8fbff);
}

.custom-field {
  min-height: 60px;
  padding: 10px 12px;
  margin-bottom: 10px;
  border: 1px solid #e4eaf3;
  border-radius: 10px;
  background: #fff;
  transition:
    border-color 0.16s ease,
    box-shadow 0.16s ease;
}

.custom-field:hover {
  border-color: #c9dbf8;
  box-shadow: 0 6px 14px rgba(37, 99, 235, 0.06);
}

.custom-field-label {
  margin-bottom: 6px;
  font-size: 12px;
  color: #7b8798;
}

.custom-field-value {
  font-size: 13px;
  line-height: 20px;
  color: #24324c;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.section-title {
  margin-bottom: 12px;
  color: #15233d;
  font-weight: 700;
}

.side-panel {
  height: 100%;
  padding: 0 14px 14px;
  border: 1px solid #dce8f8;
  border-radius: 14px;
  background: #fff;
  box-shadow: 0 10px 24px rgba(28, 48, 78, 0.05);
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
  border: 1px solid #e8eef6;
  border-radius: 10px;
  background: #f7faff;
}

.phone-tip {
  color: #7b8798;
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
  color: #24324c;
}

.follow-up-user {
  margin-top: 8px;
  font-size: 12px;
  color: #7b8798;
}

:deep(.el-timeline-item__timestamp) {
  color: #8b97aa;
}

:deep(.el-timeline .el-card) {
  border: 1px solid #e8eef6;
  border-radius: 12px;
  background: #fafcff;
  box-shadow: none;
}

.call-record-item {
  margin-bottom: 12px;
  border: 1px solid #e8eef6;
  border-radius: 12px;
  background: #fafcff;
}

.call-record-item :deep(.el-card__body) {
  padding: 14px;
}

.call-record-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  color: #7b8798;
  font-size: 12px;
}

.call-record-number {
  margin: 12px 0;
  color: #15233d;
  font-size: 16px;
  font-weight: 700;
}

.call-record-meta {
  display: flex;
  flex-direction: column;
  gap: 6px;
  color: #5f6e86;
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

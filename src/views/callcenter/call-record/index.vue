<template>
  <div class="app-container call-record-page">
    <el-card class="filter-card" shadow="never">
      <el-form
        ref="queryFormRef"
        :model="queryParams"
        class="filter-form"
        :class="{ 'is-missed-only': props.missedOnly }"
        label-width="68px"
        @submit.prevent
      >
        <div class="filter-grid" :class="{ 'is-search-collapsed': !queryExpanded }">
          <el-form-item label="主叫号码" prop="callerNumber">
            <el-input v-model="queryParams.callerNumber" clearable placeholder="主叫号码" @keyup.enter="handleQuery" />
          </el-form-item>
          <el-form-item label="被叫号码" prop="calledNumber">
            <el-input v-model="queryParams.calledNumber" clearable placeholder="被叫号码" @keyup.enter="handleQuery" />
          </el-form-item>
          <el-form-item v-if="!props.missedOnly" label="呼叫方向" prop="direction">
            <el-select v-model="queryParams.direction" clearable placeholder="全部方向" class="w-full">
              <el-option v-for="item in directionOptions" :key="item.value" :label="item.label" :value="item.value" />
            </el-select>
          </el-form-item>
          <el-form-item v-if="!props.missedOnly" label="状态" prop="callStatus">
            <el-select v-model="queryParams.callStatus" clearable placeholder="全部状态" class="w-full">
              <el-option v-for="item in statusOptions" :key="item.value" :label="item.label" :value="item.value" />
            </el-select>
          </el-form-item>
          <el-form-item v-if="!props.missedOnly" label="接听结果" prop="answerResult">
            <el-select v-model="queryParams.answerResult" clearable placeholder="全部结果" class="w-full">
              <el-option label="已接听" value="ANSWERED" />
              <el-option label="未接来电" value="MISSED" />
            </el-select>
          </el-form-item>
          <el-form-item label="挂断原因" prop="hangupCause">
            <el-select v-model="queryParams.hangupCause" clearable filterable placeholder="全部原因" class="w-full">
              <el-option v-for="item in hangupCauseOptions" :key="item.value" :label="item.label" :value="item.value" />
            </el-select>
          </el-form-item>
          <el-form-item label="开始时间" class="filter-item--time">
            <el-date-picker
              v-model="startedAtRange"
              type="datetimerange"
              range-separator="至"
              start-placeholder="开始"
              end-placeholder="结束"
              value-format="YYYY-MM-DD HH:mm:ss"
              class="w-full"
            />
          </el-form-item>
          <el-form-item label="录音时长" class="filter-item--duration">
            <div class="duration-range">
              <el-input-number v-model="queryParams.minRecordingDurationSeconds" :min="0" :max="86400" :controls="false" placeholder="最短" />
              <span>至</span>
              <el-input-number v-model="queryParams.maxRecordingDurationSeconds" :min="0" :max="86400" :controls="false" placeholder="最长" />
              <span>秒</span>
            </div>
          </el-form-item>
          <div class="filter-actions">
            <el-button type="primary" icon="Search" @click="handleQuery">查询</el-button>
            <el-button icon="Refresh" @click="resetQuery">重置</el-button>
            <CollapsibleSearchToggle v-model="queryExpanded" />
          </div>
        </div>
      </el-form>
    </el-card>

    <el-card shadow="never" class="table-card">
      <div class="table-toolbar">
        <div class="table-toolbar__title">
          <span class="table-toolbar__badge" />
          <strong>{{ props.missedOnly ? '未接来电' : '通话记录' }}</strong>
          <span class="table-toolbar__count">共 {{ total }} 条</span>
        </div>
      </div>
      <div class="table-wrap">
        <el-table v-loading="loading" :data="recordList" class="record-table" height="100%">
          <el-table-column label="呼叫方向" width="108">
            <template #default="{ row }">
              <el-tag effect="light" round :type="directionTag(row.direction)">{{ directionLabel(row.direction) }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column label="主叫号码" min-width="140">
            <template #default="{ row }">
              <span class="phone-text">{{ row.callerNumber || '-' }}</span>
            </template>
          </el-table-column>
          <el-table-column label="主叫归属地" min-width="140" show-overflow-tooltip>
            <template #default="{ row }">
              <span class="loc-text">{{ formatNumberLocation(row, 'caller') }}</span>
            </template>
          </el-table-column>
          <el-table-column label="被叫号码" min-width="140">
            <template #default="{ row }">
              <span class="phone-text">{{ row.calledNumber || '-' }}</span>
            </template>
          </el-table-column>
          <el-table-column label="被叫归属地" min-width="140" show-overflow-tooltip>
            <template #default="{ row }">
              <span class="loc-text">{{ formatNumberLocation(row, 'called') }}</span>
            </template>
          </el-table-column>
          <el-table-column label="坐席分机" width="110">
            <template #default="{ row }">
              <span v-if="row.agentExtension" class="ext-chip">{{ row.agentExtension }}</span>
              <span v-else class="text-muted">-</span>
            </template>
          </el-table-column>
          <el-table-column label="接听队列" min-width="120" show-overflow-tooltip>
            <template #default="{ row }">
              <el-tag v-if="row.handlingQueueName" type="info" size="small" effect="light" round>{{ row.handlingQueueName }}</el-tag>
              <span v-else class="text-muted">-</span>
            </template>
          </el-table-column>
          <el-table-column label="状态" width="110">
            <template #default="{ row }">
              <el-tag v-if="isMissedCall(row)" type="danger" effect="light" round>未接来电</el-tag>
              <el-tag v-else effect="light" round :type="statusTag(row.callStatus)">{{ statusLabel(row.callStatus) }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column label="开始时间" min-width="168">
            <template #default="{ row }">
              <span class="time-text">{{ row.startedAt || '-' }}</span>
            </template>
          </el-table-column>
          <el-table-column label="通话时长" width="110">
            <template #default="{ row }">
              <span class="duration-text">{{ formatDuration(row.billableSeconds) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="总时长" width="110">
            <template #default="{ row }">
              <span class="duration-text">{{ formatDuration(row.durationSeconds) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="挂断原因" min-width="200" show-overflow-tooltip>
            <template #default="{ row }">
              <span class="hangup-text">{{ hangupCauseLabel(row.hangupCause) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="关联工单" min-width="120" show-overflow-tooltip>
            <template #default="{ row }">
              <el-button
                v-if="row.ticketId || row.businessCallId"
                v-hasPermi="['callcenter:ticket:query', 'callcenter:ticket:list', 'callcenter:ticket:create']"
                link
                type="primary"
                @click="openTicketsForCall(row)"
              >查看工单</el-button>
              <span v-else class="text-muted">-</span>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="236" align="center" fixed="right">
            <template #default="{ row }">
              <div class="row-actions">
                <el-button
                  v-if="canCallback(row)"
                  link
                  type="danger"
                  @click="callbackMissed(row)"
                >回拨</el-button>
                <el-button v-hasPermi="['callcenter:call-record:query']" link type="primary" @click="handleDetail(row)">详情</el-button>
                <el-button
                  v-if="row.ticketId || row.businessCallId"
                  v-hasPermi="['callcenter:ticket:query', 'callcenter:ticket:list', 'callcenter:ticket:create']"
                  link
                  type="success"
                  @click="openTicketsForCall(row)"
                >工单</el-button>
                <el-button
                  v-if="row.recordingOssId && row.recordingStatus === 'UPLOADED'"
                  v-hasPermi="['callcenter:call-record:query']"
                  link
                  type="warning"
                  @click="handleDownloadRecording(row)"
                >录音</el-button>
              </div>
            </template>
          </el-table-column>
        </el-table>
      </div>
      <pagination
        v-show="total > 0"
        v-model:page="queryParams.pageNum"
        v-model:limit="queryParams.pageSize"
        class="record-pagination"
        :total="total"
        :auto-scroll="false"
        @pagination="getList"
      />
    </el-card>

    <el-drawer
      v-model="detailVisible"
      class="call-record-detail-drawer"
      size="82%"
      append-to-body
      destroy-on-close
      :with-header="false"
    >
      <div v-if="detail" class="detail-shell">
        <header class="detail-shell__head">
          <div class="detail-shell__title">
            <span class="detail-eyebrow">通话记录详情</span>
            <strong class="detail-call-id">{{ detail.businessCallId || '-' }}</strong>
            <div class="detail-hero-tags">
              <el-tag effect="plain" round type="primary">{{ directionLabel(detail.direction) }}</el-tag>
              <el-tag effect="plain" round type="info">{{ statusLabel(detail.callStatus) }}</el-tag>
              <el-tag v-if="isMissedCall(detail)" effect="plain" round type="danger">未接来电</el-tag>
              <el-tag v-if="detail.handlingQueueName" effect="plain" round type="info">{{ detail.handlingQueueName }}</el-tag>
              <el-tag v-if="detail.agentExtension" effect="plain" round type="info">分机 {{ detail.agentExtension }}</el-tag>
            </div>
          </div>
          <div class="detail-shell__actions">
            <el-button
              v-if="detail && canCallback(detail)"
              type="danger"
              size="small"
              @click="callbackMissed(detail)"
            >回拨</el-button>
            <el-button
              v-if="relatedTickets.length === 1"
              v-hasPermi="['callcenter:ticket:query', 'callcenter:ticket:list', 'callcenter:ticket:create']"
              type="primary"
              size="small"
              @click="openTicketDetail(relatedTickets[0].id)"
            >进入工单</el-button>
            <span
              v-else-if="relatedTickets.length > 1"
              v-hasPermi="['callcenter:ticket:query', 'callcenter:ticket:list', 'callcenter:ticket:create']"
            >
              <el-dropdown trigger="click" @command="openTicketDetail">
                <el-button type="primary" size="small">
                  进入工单（{{ relatedTickets.length }}）
                  <el-icon class="el-icon--right"><ArrowDown /></el-icon>
                </el-button>
                <template #dropdown>
                  <el-dropdown-menu>
                    <el-dropdown-item v-for="(ticket, index) in relatedTickets" :key="String(ticket.id)" :command="ticket.id">
                      {{ index === 0 ? '最新 · ' : '' }}{{ ticket.ticketNo || ticket.id }}
                      · {{ ticketStatusLabel(ticket.ticketStatus) }}
                      · {{ ticket.createTime || '-' }}
                    </el-dropdown-item>
                  </el-dropdown-menu>
                </template>
              </el-dropdown>
            </span>
            <el-button size="small" @click="detailVisible = false">关闭</el-button>
          </div>
        </header>

        <el-tabs v-model="detailTab" class="detail-tabs">
        <el-tab-pane label="基本信息" name="basic">
          <div class="basic-panel">
            <div class="detail-hero">
              <div class="detail-hero-copy">
                <span class="detail-eyebrow">号码与挂断</span>
                <strong class="detail-call-id detail-call-id--plain">
                  {{ detail.callerNumber || '-' }} → {{ detail.calledNumber || '-' }}
                </strong>
                <div class="detail-hero-meta">
                  <span>开始 {{ detail.startedAt || '-' }}</span>
                  <span>时长 {{ formatDuration(detail.billableSeconds || detail.durationSeconds) }}</span>
                </div>
              </div>
              <div class="detail-hero-side">
                <span>挂断原因</span>
                <strong>{{ hangupCauseLabel(detail.hangupCause) }}</strong>
              </div>
            </div>

            <section class="detail-section">
              <div class="detail-section-title">号码与坐席</div>
              <div class="info-grid">
                <div class="info-cell">
                  <span>主叫号码</span>
                  <strong>{{ detail.callerNumber || '-' }}</strong>
                </div>
                <div class="info-cell">
                  <span>被叫号码</span>
                  <strong>{{ detail.calledNumber || '-' }}</strong>
                </div>
                <div v-if="detail.direction === 'OUTBOUND' || detail.direction === 'INBOUND'" class="info-cell">
                  <span>客户号码</span>
                  <strong>{{ (detail.direction === 'OUTBOUND' ? detail.calledNumber : detail.callerNumber) || '-' }}</strong>
                </div>
                <div class="info-cell">
                  <span>坐席分机</span>
                  <strong>{{ detail.agentExtension || '-' }}</strong>
                </div>
                <div class="info-cell">
                  <span>主叫归属地</span>
                  <strong>{{ formatNumberLocation(detail, 'caller') }}</strong>
                </div>
                <div class="info-cell">
                  <span>被叫归属地</span>
                  <strong>{{ formatNumberLocation(detail, 'called') }}</strong>
                </div>
                <div class="info-cell">
                  <span>接听队列</span>
                  <strong>{{ detail.handlingQueueName || '-' }}</strong>
                </div>
              </div>
            </section>

            <section class="detail-section">
              <div class="detail-section-title">关联业务</div>
              <div class="related-biz">
                <div class="related-biz__row">
                  <span class="related-biz__label">关联客户</span>
                  <el-button
                    v-if="detail.customerId"
                    link
                    type="primary"
                    class="id-link"
                    @click="openCustomerDetail(detail.customerId)"
                  >
                    {{ detail.customerId }}
                  </el-button>
                  <strong v-else class="related-biz__empty">-</strong>
                </div>
                <div class="related-biz__tickets">
                  <div class="related-biz__tickets-head">
                    <span class="related-biz__label">关联工单</span>
                    <em v-if="relatedTickets.length">{{ relatedTickets.length }}</em>
                  </div>
                  <div v-if="relatedTickets.length" class="related-ticket-list">
                    <button
                      v-for="(ticket, index) in relatedTickets"
                      :key="String(ticket.id)"
                      type="button"
                      class="related-ticket-item"
                      @click="openTicketDetail(ticket.id)"
                    >
                      <div class="related-ticket-item__main">
                        <div class="related-ticket-item__top">
                          <strong>{{ ticket.ticketNo || ticket.id }}</strong>
                          <span v-if="index === 0" class="ticket-chip ticket-chip--latest">最新</span>
                          <span class="ticket-chip">{{ ticketKindLabel(ticket.ticketKind) }}</span>
                          <span class="ticket-chip">{{ ticketStatusLabel(ticket.ticketStatus) }}</span>
                        </div>
                        <div class="related-ticket-item__title">{{ ticketTitleText(ticket) }}</div>
                        <div class="related-ticket-item__meta">
                          <span v-if="ticket.urgencyName">{{ ticket.urgencyName }}</span>
                          <span v-if="ticket.assignDeptName || ticket.suggestedDeptName">
                            {{ ticket.assignDeptName || ticket.suggestedDeptName }}
                          </span>
                          <span>{{ ticket.createTime || '-' }}</span>
                        </div>
                      </div>
                      <el-icon class="related-ticket-item__arrow"><ArrowRight /></el-icon>
                    </button>
                  </div>
                  <div v-else-if="relatedTicketsLoading" class="related-biz__empty">加载中…</div>
                  <div v-else class="related-biz__empty">暂无关联工单</div>
                </div>
              </div>
            </section>

            <section class="detail-section">
              <div class="detail-section-title">时间节点</div>
              <div class="info-grid time-grid">
                <div class="info-cell">
                  <span>开始时间</span>
                  <strong>{{ detail.startedAt || '-' }}</strong>
                </div>
                <div class="info-cell">
                  <span>振铃时间</span>
                  <strong>{{ detail.ringingAt || '-' }}</strong>
                </div>
                <div class="info-cell">
                  <span>接听时间</span>
                  <strong>{{ detail.answeredAt || '-' }}</strong>
                </div>
                <div class="info-cell">
                  <span>结束时间</span>
                  <strong>{{ detail.endedAt || '-' }}</strong>
                </div>
              </div>
            </section>

            <section class="detail-section metric-section">
              <div class="detail-section-title">时长与评价</div>
              <div class="metric-grid">
                <div v-for="item in summaryMetrics" :key="item.label" class="metric-item">
                  <span>{{ item.label }}</span>
                  <div v-if="item.rating !== undefined" class="satisfaction-rating">
                    <el-rate :model-value="item.rating" :max="5" disabled />
                  </div>
                  <strong v-else>{{ item.value }}</strong>
                </div>
              </div>
            </section>
          </div>
        </el-tab-pane>
        <el-tab-pane label="通话录音" name="recording">
          <div v-if="detail.recordingOssId && detail.recordingStatus === 'UPLOADED'" class="recording-toolbar">
            <el-button type="primary" :icon="Download" @click="handleDownloadRecording(detail)">下载录音</el-button>
          </div>
          <div v-if="detail.recordingUrl" class="recording-player">
            <AudioWaveform :src="detail.recordingUrl" />
          </div>
          <el-empty v-else :description="recordingStatusLabel(detail.recordingStatus)" :image-size="70" />
        </el-tab-pane>
        <el-tab-pane label="语音转写" name="transcript">
          <div class="transcript-toolbar">
            <div>
              <div class="transcript-title-line">
                <strong>通话语音转写</strong>
                <el-tag size="small" :type="transcriptStreamConnected ? 'success' : 'info'" effect="plain">
                  {{ transcriptStreamActive ? (transcriptStreamConnected ? '实时接收中' : '实时连接中') : '实时未连接' }}
                </el-tag>
              </div>
              <span>按说话人展示客户、坐席和智能体的对话内容；无法识别来源时显示为未知。</span>
            </div>
            <el-button type="primary" :loading="transcriptLoading" :disabled="!detail.recordingUrl" @click="handleTranscribe">
              {{ transcript?.status === 'SUCCESS' ? '重新转写' : '开始转写' }}
            </el-button>
          </div>
          <el-alert
            v-if="!detail.recordingUrl"
            type="warning"
            show-icon
            :closable="false"
            title="当前通话还没有可播放录音，录音上传完成后才能转写。"
          />
          <el-alert
            v-else-if="transcript?.status === 'FAILED'"
            class="mb-2"
            type="error"
            show-icon
            :closable="false"
            :title="transcript.failureReason || '转写失败'"
          />
          <div v-if="transcript?.status === 'SUCCESS'" class="transcript-content">
            <div v-if="transcriptSegments.length" ref="transcriptChatRef" class="transcript-chat">
              <div
                v-for="segment in transcriptSegments"
                :key="transcriptSegmentKey(segment)"
                class="transcript-message"
                :class="speakerClass(segment.speaker)"
              >
                <div class="transcript-avatar">{{ speakerInitial(segment.speaker) }}</div>
                <div class="transcript-bubble-wrap">
                  <div class="transcript-meta">
                    <span>{{ speakerLabel(segment.speaker) }}</span>
                    <span>{{ transcriptSegmentTime(segment) }}</span>
                    <span v-if="segment.confidence !== undefined">置信度 {{ formatConfidence(segment.confidence) }}</span>
                  </div>
                  <div class="transcript-bubble">{{ segment.textContent || '-' }}</div>
                </div>
              </div>
            </div>
            <el-empty v-else description="暂无转写分句" :image-size="70" />
            <el-collapse v-if="transcriptFullText" class="transcript-raw">
              <el-collapse-item title="查看完整文本" name="fullText">
                <div class="transcript-full-text">{{ transcriptFullText }}</div>
              </el-collapse-item>
            </el-collapse>
          </div>
          <el-empty v-else-if="transcript?.status === 'PROCESSING'" description="语音转写处理中，实时分句会自动追加到这里" :image-size="70" />
          <el-empty v-else-if="!transcriptLoading && detail.recordingUrl && !transcript" description="暂无转写结果" :image-size="70" />
        </el-tab-pane>
        <el-tab-pane label="语音留言" name="voicemail">
          <div v-if="detail.voicemailMessages?.length" class="voicemail-list">
            <el-card v-for="message in detail.voicemailMessages" :key="String(message.id)" class="voicemail-card" shadow="never">
              <template #header>
                <div class="voicemail-header">
                  <div>
                    <strong>留言 #{{ message.id }}</strong>
                    <span>{{ message.createTime || '-' }}</span>
                  </div>
                  <div class="voicemail-actions">
                    <el-tag :type="voicemailStatusTag(message.status)" size="small">{{ voicemailStatusLabel(message.status) }}</el-tag>
                    <el-button v-if="message.status !== 'HANDLED'" link type="success" @click="handleVoiceMail(message.id)">标记已处理</el-button>
                  </div>
                </div>
              </template>
              <el-descriptions :column="3" border size="small">
                <el-descriptions-item label="留言箱ID">{{ message.voicemailBoxId || '-' }}</el-descriptions-item>
                <el-descriptions-item label="主叫号码">{{ message.callerNumber || '-' }}</el-descriptions-item>
                <el-descriptions-item label="被叫号码">{{ message.calledNumber || '-' }}</el-descriptions-item>
                <el-descriptions-item label="留言时长">{{ formatMilliseconds(message.durationMs) }}</el-descriptions-item>
                <el-descriptions-item label="处理人">{{ message.handledBy || '-' }}</el-descriptions-item>
                <el-descriptions-item label="处理时间">{{ message.handledAt || '-' }}</el-descriptions-item>
                <el-descriptions-item label="处理备注" :span="3">{{ message.handleRemark || '-' }}</el-descriptions-item>
              </el-descriptions>
              <div v-if="message.playbackUrl" class="voicemail-player">
                <AudioWaveform :src="message.playbackUrl" />
              </div>
              <el-empty v-else description="留言录音不可播放" :image-size="60" />
            </el-card>
          </div>
          <el-empty v-else description="暂无语音留言" :image-size="70" />
        </el-tab-pane>
        <el-tab-pane label="处理时间线" name="timeline">
          <div v-if="timelineEvents.length" class="timeline-layout">
            <div class="timeline-list">
              <div v-for="event in timelineEvents" :key="String(event.id)" class="timeline-row">
                <time>{{ formatClock(event.occurredAt) }}</time>
                <div class="timeline-marker" :class="event.tone || eventTone(event.eventType)"></div>
                <div class="timeline-content">
                  <strong>{{ event.title || eventLabel(event.eventType) }}</strong>
                  <span>{{ event.description || `${event.fromTarget || '-'} → ${event.toTarget || '-'}` }}</span>
                </div>
              </div>
            </div>
            <div class="flow-panel">
              <h4>通话流程图</h4>
              <div class="flow-track">
                <template v-for="(node, index) in flowNodes" :key="`flow-${index}`">
                  <div v-if="node.gapLabel" class="flow-gap" :class="node.gapTone">
                    <span>{{ node.gapLabel }}</span>
                  </div>
                  <div class="flow-node" :class="node.tone">
                    <div class="flow-node-marker">
                      <el-icon :size="16"><component :is="node.icon" /></el-icon>
                    </div>
                    <div class="flow-node-body">
                      <strong>{{ node.label }}</strong>
                      <span v-if="node.detail">{{ node.detail }}</span>
                    </div>
                  </div>
                </template>
                <el-empty v-if="!flowNodes.length" description="暂无可绘制的主链路事件" :image-size="60" />
              </div>
            </div>
          </div>
          <el-empty v-else description="暂无处理时间线" :image-size="70" />
          <div class="metric-grid timeline-metrics">
            <div v-for="item in summaryMetrics" :key="`timeline-${item.label}`" class="metric-item">
              <span>{{ item.label }}</span>
              <div v-if="item.rating !== undefined" class="satisfaction-rating">
                <el-rate :model-value="item.rating" :max="5" disabled />
              </div>
              <strong v-else>{{ item.value }}</strong>
            </div>
          </div>
        </el-tab-pane>
        <el-tab-pane label="底层通话腿" name="legs">
          <el-table :data="detail.legs || []" size="small">
            <el-table-column label="主叫" prop="callerNumber" min-width="120" />
            <el-table-column label="被叫" prop="calledNumber" min-width="120" />
            <el-table-column label="坐席分机" prop="agentExtension" width="100" />
            <el-table-column label="状态" width="90">
              <template #default="{ row }">{{ statusLabel(row.callStatus) }}</template>
            </el-table-column>
            <el-table-column label="开始时间" prop="startedAt" min-width="165" />
            <el-table-column label="通话时长" width="100">
              <template #default="{ row }">{{ formatDuration(row.billableSeconds) }}</template>
            </el-table-column>
            <el-table-column label="挂断原因" min-width="210" show-overflow-tooltip>
              <template #default="{ row }">{{ hangupCauseLabel(row.hangupCause) }}</template>
            </el-table-column>
          </el-table>
        </el-tab-pane>
        <el-tab-pane label="技术诊断" name="diagnostics">
          <div class="diagnostic-panel">
            <p class="diagnostic-note">
              排查转接、静音、DTMF、无声、状态残留：对照通话腿 UUID、桥接关系与坐席参与记录。
            </p>
            <el-collapse v-model="diagnosticOpen" class="diagnostic-collapse">
              <el-collapse-item name="legs">
                <template #title>
                  <span class="diagnostic-title">通话腿 <em>{{ detail.diagnosticLegs?.length || 0 }}</em></span>
                </template>
                <el-table v-if="detail.diagnosticLegs?.length" :data="detail.diagnosticLegs" size="small" class="diagnostic-table" stripe>
                  <el-table-column label="角色" width="110">
                    <template #default="{ row }">{{ legRoleLabel(row.legRole) }}</template>
                  </el-table-column>
                  <el-table-column label="UUID" prop="legUuid" min-width="220" show-overflow-tooltip />
                  <el-table-column label="坐席" width="110">
                    <template #default="{ row }">{{ row.agentExtension || row.agentId || '-' }}</template>
                  </el-table-column>
                  <el-table-column label="主叫" prop="callerNumber" min-width="120" />
                  <el-table-column label="被叫" prop="calledNumber" min-width="120" />
                  <el-table-column label="状态" prop="legState" width="100" />
                  <el-table-column label="活跃" width="72">
                    <template #default="{ row }">
                      <el-tag :type="row.active ? 'success' : 'info'" size="small">{{ row.active ? '是' : '否' }}</el-tag>
                    </template>
                  </el-table-column>
                  <el-table-column label="振铃" prop="ringingAt" min-width="160" />
                  <el-table-column label="接听" prop="answeredAt" min-width="160" />
                  <el-table-column label="桥接" prop="bridgedAt" min-width="160" />
                  <el-table-column label="结束" prop="endedAt" min-width="160" />
                  <el-table-column label="挂断原因" min-width="160" show-overflow-tooltip>
                    <template #default="{ row }">{{ hangupCauseLabel(row.hangupCause) }}</template>
                  </el-table-column>
                </el-table>
                <div v-else class="panel-empty">暂无通话腿诊断数据</div>
              </el-collapse-item>
              <el-collapse-item name="bridges">
                <template #title>
                  <span class="diagnostic-title">桥接关系 <em>{{ detail.diagnosticBridges?.length || 0 }}</em></span>
                </template>
                <el-table v-if="detail.diagnosticBridges?.length" :data="detail.diagnosticBridges" size="small" class="diagnostic-table" stripe>
                  <el-table-column label="类型" width="110">
                    <template #default="{ row }">{{ bridgeTypeLabel(row.bridgeType) }}</template>
                  </el-table-column>
                  <el-table-column label="状态" prop="bridgeState" width="120" />
                  <el-table-column label="左腿 UUID" prop="leftLegUuid" min-width="220" show-overflow-tooltip />
                  <el-table-column label="右腿 UUID" prop="rightLegUuid" min-width="220" show-overflow-tooltip />
                  <el-table-column label="开始时间" prop="startedAt" min-width="160" />
                  <el-table-column label="结束时间" prop="endedAt" min-width="160" />
                </el-table>
                <div v-else class="panel-empty">暂无桥接关系</div>
              </el-collapse-item>
              <el-collapse-item name="agents">
                <template #title>
                  <span class="diagnostic-title">坐席参与 <em>{{ detail.agentSessions?.length || 0 }}</em></span>
                </template>
                <el-table v-if="detail.agentSessions?.length" :data="detail.agentSessions" size="small" class="diagnostic-table" stripe>
                  <el-table-column label="角色" width="120">
                    <template #default="{ row }">{{ agentRoleLabel(row.role) }}</template>
                  </el-table-column>
                  <el-table-column label="坐席" width="140">
                    <template #default="{ row }">{{ row.agentExtension || row.agentId || '-' }}</template>
                  </el-table-column>
                  <el-table-column label="坐席腿 UUID" prop="agentLegUuid" min-width="220" show-overflow-tooltip />
                  <el-table-column label="状态" prop="sessionState" width="110" />
                  <el-table-column label="前端可见" width="90">
                    <template #default="{ row }">
                      <el-tag :type="row.visible ? 'success' : 'info'" size="small">{{ row.visible ? '是' : '否' }}</el-tag>
                    </template>
                  </el-table-column>
                  <el-table-column label="加入时间" prop="joinedAt" min-width="160" />
                  <el-table-column label="离开时间" prop="leftAt" min-width="160" />
                </el-table>
                <div v-else class="panel-empty">暂无坐席参与记录</div>
              </el-collapse-item>
              <el-collapse-item name="events">
                <template #title>
                  <span class="diagnostic-title">原始事件 <em>{{ detail.events?.length || 0 }}</em></span>
                </template>
                <el-table v-if="detail.events?.length" :data="detail.events" size="small" class="diagnostic-table" stripe>
                  <el-table-column label="事件" width="140">
                    <template #default="{ row }">{{ eventLabel(row.eventType) }}</template>
                  </el-table-column>
                  <el-table-column label="通道 UUID" prop="channelUuid" min-width="220" show-overflow-tooltip />
                  <el-table-column label="关联 UUID" prop="relatedChannelUuid" min-width="220" show-overflow-tooltip />
                  <el-table-column label="来源" prop="fromTarget" min-width="110" />
                  <el-table-column label="目标" prop="toTarget" min-width="110" />
                  <el-table-column label="说明" prop="description" min-width="200" show-overflow-tooltip />
                  <el-table-column label="时间" prop="occurredAt" min-width="160" />
                </el-table>
                <div v-else class="panel-empty">暂无原始事件</div>
              </el-collapse-item>
            </el-collapse>
          </div>
        </el-tab-pane>
      </el-tabs>
      </div>
    </el-drawer>

    <el-dialog
      v-model="ticketPickVisible"
      title="选择要打开的工单"
      width="640px"
      append-to-body
      destroy-on-close
      class="ticket-pick-dialog"
    >
      <p class="ticket-pick-hint">该通话关联 {{ ticketPickList.length }} 张工单，已按创建时间倒序（最新在上），点一条进入处理。</p>
      <div class="related-ticket-list related-ticket-list--dialog">
        <button
          v-for="(ticket, index) in ticketPickList"
          :key="String(ticket.id)"
          type="button"
          class="related-ticket-item"
          @click="openTicketDetail(ticket.id)"
        >
          <div class="related-ticket-item__main">
            <div class="related-ticket-item__top">
              <strong>{{ ticket.ticketNo || ticket.id }}</strong>
              <span v-if="index === 0" class="ticket-chip ticket-chip--latest">最新</span>
              <span class="ticket-chip">{{ ticketKindLabel(ticket.ticketKind) }}</span>
              <span class="ticket-chip">{{ ticketStatusLabel(ticket.ticketStatus) }}</span>
            </div>
            <div class="related-ticket-item__title">{{ ticketTitleText(ticket) }}</div>
            <div class="related-ticket-item__meta">
              <span v-if="ticket.urgencyName">{{ ticket.urgencyName }}</span>
              <span v-if="ticket.assignDeptName || ticket.suggestedDeptName">
                {{ ticket.assignDeptName || ticket.suggestedDeptName }}
              </span>
              <span>{{ ticket.createTime || '-' }}</span>
            </div>
          </div>
          <el-icon class="related-ticket-item__arrow"><ArrowRight /></el-icon>
        </button>
      </div>
    </el-dialog>
  </div>
</template>

<script setup name="CallRecord" lang="ts">
import { downloadCallRecording, getCallRecord, listCallRecords } from '@/api/callcenter/call-record';
import { hangupCauseLabel } from '@/api/callcenter/call-record/display';
import { getCallTranscript, getCallTranscriptByBusinessCallId, streamCallTranscript, transcribeCallRecording } from '@/api/callcenter/ai-speech';
import { listTickets, type TicketVO } from '@/api/callcenter/ticket';
import { sortTranscriptSegments } from '@/utils/callcenter/transcriptSort';
import { AiCallTranscriptSegmentVO, AiCallTranscriptStreamEvent, AiCallTranscriptVO } from '@/api/callcenter/ai-speech/types';
import { mergeConsecutiveAiSegments } from '@/utils/callcenter/transcript';
import { handleVoiceMailMessage } from '@/api/callcenter/voicemail';
import { CallDirection, CallRecordQuery, CallRecordVO, CallStatus } from '@/api/callcenter/call-record/types';
import { ticketKindLabel, ticketStatusLabel } from '@/utils/callcenter/ticketLabels';
import { useAgentDialBus } from '@/composables/useAgentDial';
import { checkPermi } from '@/utils/permission';
import { ElMessage, ElMessageBox } from 'element-plus';
import { ArrowDown, ArrowRight, Connection, Bell, CircleCheck, SwitchButton, Download, Upload, Warning, CircleClose } from '@element-plus/icons-vue';
import FileSaver from 'file-saver';
import CollapsibleSearchToggle from '@/components/CollapsibleSearchToggle/index.vue';

const queryExpanded = ref(false);

/** 通话详情转写跟随通话记录查询权限，转写操作仍走语音转写权限 */
const canViewTranscript = () => checkPermi(['callcenter:ai-speech:list', 'callcenter:call-record:list', 'callcenter:call-record:query']);
const canRunTranscribe = () => checkPermi(['callcenter:ai-speech:transcribe']);

const props = withDefaults(defineProps<{ missedOnly?: boolean }>(), {
  missedOnly: false
});
const agentDialBus = useAgentDialBus();
const loading = ref(false);
const total = ref(0);
const route = useRoute();
const router = useRouter();
const detailVisible = ref(false);
const detail = ref<CallRecordVO>();
const detailTab = ref('basic');
const diagnosticOpen = ref<string[]>(['legs']);
const relatedTickets = ref<TicketVO[]>([]);
const relatedTicketsLoading = ref(false);
const ticketPickVisible = ref(false);
const ticketPickList = ref<TicketVO[]>([]);
const transcript = ref<AiCallTranscriptVO>();
const transcriptLoading = ref(false);
const transcriptChatRef = ref<HTMLElement>();
const transcriptStreamActive = ref(false);
const transcriptStreamConnected = ref(false);
const normalizeTranscriptResponse = (response: any): AiCallTranscriptVO | undefined => {
  const data = response?.data && response?.status === undefined ? response.data : response;
  if (!data) {
    return undefined;
  }
  return {
    ...data,
    segments: Array.isArray(data.segments) ? data.segments : []
  };
};
const transcriptSegments = computed<AiCallTranscriptSegmentVO[]>(() => {
  const current = transcript.value;
  const segments =
    current?.segments && current.segments.length > 0
      ? current.segments
      : current?.status === 'SUCCESS' && current.fullText
        ? [
            {
              id: `${current.id || current.callSessionId || 'transcript'}-full`,
              speaker: 'UNKNOWN',
              sourceType: 'RECORDING_ASR',
              sentenceIndex: 0,
              textContent: current.fullText,
              finalResult: true
            } as AiCallTranscriptSegmentVO
          ]
        : [];
  return mergeConsecutiveAiSegments(sortTranscriptSegments(segments));
});
const transcriptFullText = computed(() => {
  const segments = transcriptSegments.value;
  if (segments.length > 0) {
    return segments.map((segment) => `${speakerLabel(segment.speaker)}：${segment.textContent || '-'}`).join('\n');
  }
  return transcript.value?.fullText || '';
});
const recordList = ref<CallRecordVO[]>([]);
const queryFormRef = ref<ElFormInstance>();
let recordingPollTimer: ReturnType<typeof setTimeout> | undefined;
let transcriptStreamController: AbortController | undefined;
let transcriptStreamReconnectTimer: ReturnType<typeof setTimeout> | undefined;
let transcriptStreamSessionId: string | number | undefined;
const directionOptions: Array<{ label: string; value: CallDirection }> = [
  { label: '呼入', value: 'INBOUND' },
  { label: '呼出', value: 'OUTBOUND' },
  { label: '未知', value: 'UNKNOWN' }
];
const directionLabels: Record<string, string> = {
  INBOUND: '呼入',
  OUTBOUND: '呼出',
  INTERNAL: '内部通话',
  UNKNOWN: '未知'
};
const statusOptions: Array<{ label: string; value: CallStatus }> = [
  { label: '已创建', value: 'CREATED' },
  { label: '振铃中', value: 'RINGING' },
  { label: '已接听', value: 'ANSWERED' },
  { label: '已桥接', value: 'BRIDGED' },
  { label: '已结束', value: 'ENDED' }
];
const hangupCauseOptions = [
  'NORMAL_CLEARING',
  'ORIGINATOR_CANCEL',
  'USER_BUSY',
  'NO_ANSWER',
  'NO_USER_RESPONSE',
  'CALL_REJECTED',
  'AGENT_NO_ANSWER',
  'ABANDON',
  'QUEUE_TIMEOUT',
  'LOSE_RACE',
  'ALLOTTED_TIMEOUT',
  'MEDIA_TIMEOUT',
  'DESTINATION_OUT_OF_ORDER',
  'NORMAL_TEMPORARY_FAILURE',
  'NETWORK_OUT_OF_ORDER',
  'SWITCH_CONGESTION'
].map((value) => ({ value, label: hangupCauseLabel(value) }));
const queryParams = reactive<CallRecordQuery>({
  pageNum: 1,
  pageSize: 10,
  callerNumber: '',
  calledNumber: '',
  direction: undefined,
  callStatus: undefined,
  answerResult: props.missedOnly ? 'MISSED' : undefined,
  hangupCause: '',
  minRecordingDurationSeconds: undefined,
  maxRecordingDurationSeconds: undefined
});
const startedAtRange = ref<[string, string]>();

const directionLabel = (value: CallDirection) => directionLabels[value] || value;
const statusLabel = (value: CallStatus) => statusOptions.find((item) => item.value === value)?.label || value;
const isMissedCall = (record: Partial<CallRecordVO>) => record.direction === 'INBOUND' && record.callStatus === 'ENDED' && !record.answeredAt;
/** 未接回拨号码：呼入取主叫 */
const callbackNumber = (record: Partial<CallRecordVO>) => {
  const inbound = String(record.direction || '').toUpperCase() === 'INBOUND';
  return String((inbound ? record.callerNumber : record.calledNumber) || record.callerNumber || '').trim();
};
const canCallback = (record: Partial<CallRecordVO>) =>
  Boolean(callbackNumber(record)) && (props.missedOnly || isMissedCall(record) || String(record.answerResult || '').toUpperCase() === 'MISSED');
const callbackMissed = async (record: Partial<CallRecordVO>) => {
  const destination = callbackNumber(record);
  if (!destination) {
    ElMessage.warning('没有可回拨的客户号码');
    return;
  }
  try {
    await ElMessageBox.confirm(`确认回拨客户 ${destination}？`, '未接回拨', {
      type: 'info',
      confirmButtonText: '立即回拨',
      cancelButtonText: '取消'
    });
  } catch {
    return;
  }
  agentDialBus.emit({
    destination,
    customerId: (record as CallRecordVO).customerId,
    source: props.missedOnly || isMissedCall(record) ? 'MISSED_CALL' : 'CALL_RECORD'
  });
};
const formatNumberLocation = (record: Partial<CallRecordVO> | undefined, side: 'caller' | 'called') => {
  if (!record) return '-';
  const prefix = side === 'caller' ? 'caller' : 'called';
  const location = [
    record[`${prefix}Province` as keyof CallRecordVO],
    record[`${prefix}City` as keyof CallRecordVO],
    record[`${prefix}Carrier` as keyof CallRecordVO]
  ]
    .map((value) => String(value || '').trim())
    .filter(Boolean)
    .join(' ');
  return location || '-';
};
const recordingStatusLabel = (value?: CallRecordVO['recordingStatus']) =>
  ({ NONE: '暂无录音', PENDING: '录音正在上传', UPLOADED: '录音已上传', FAILED: '录音上传失败' })[value || 'NONE'];
const voicemailStatusLabel = (value?: string) =>
  ({ UNHANDLED: '未处理', HANDLED: '已处理', INVALID: '无效留言' })[value || 'UNHANDLED'] || value || '-';
const voicemailStatusTag = (value?: string) => ({ UNHANDLED: 'warning', HANDLED: 'success', INVALID: 'info' })[value || 'UNHANDLED'] as any;
const speakerLabel = (value?: string) =>
  ({ CUSTOMER: '客户', AGENT: '坐席', AI: '智能体', SYSTEM: '系统', UNKNOWN: '未知' })[value || 'UNKNOWN'] || value || '-';
const speakerInitial = (value?: string) => ({ CUSTOMER: '客', AGENT: '席', AI: '智', SYSTEM: '系', UNKNOWN: '?' })[value || 'UNKNOWN'] || '?';
const speakerClass = (value?: string) =>
  ({ CUSTOMER: 'is-customer', AGENT: 'is-agent', AI: 'is-ai', SYSTEM: 'is-system', UNKNOWN: 'is-unknown' })[value || 'UNKNOWN'] || 'is-unknown';
const transcriptSegmentKey = (segment: AiCallTranscriptSegmentVO) =>
  String(segment.id || `${segment.speaker || 'UNKNOWN'}-${segment.sentenceIndex ?? ''}-${segment.startMs ?? ''}-${segment.textContent}`);
const transcriptSegmentTime = (segment: AiCallTranscriptSegmentVO) => {
  if (segment.startMs !== undefined || segment.endMs !== undefined) {
    return `${formatMilliseconds(segment.startMs)} - ${formatMilliseconds(segment.endMs)}`;
  }
  return segment.messageTime || '实时';
};
const buildTranscriptFullText = (segments: AiCallTranscriptSegmentVO[]) =>
  sortTranscriptSegments(segments)
    .map((segment) => `${speakerLabel(segment.speaker)}：${segment.textContent || '-'}`)
    .join('\n');
const formatConfidence = (value?: number) => (value === undefined || value === null ? '-' : `${Math.round(value * 100)}%`);
const directionTag = (value: CallDirection) => ({ INBOUND: 'success', OUTBOUND: 'primary', INTERNAL: 'warning', UNKNOWN: 'info' })[value] as any;
const statusTag = (value?: CallStatus) =>
  ({
    CREATED: 'info',
    RINGING: 'warning',
    ANSWERED: 'success',
    BRIDGED: 'primary',
    ENDED: 'info'
  } as Record<string, 'success' | 'warning' | 'info' | 'danger' | 'primary'>)[String(value || '')] || 'info';
const eventLabel = (eventType: string) =>
  ({
    CALL_LEG_CREATED: '创建通话环节',
    RINGING: '开始振铃',
    ANSWERED: '接听通话',
    BRIDGED: '桥接通话',
    TRANSFERRED: '转接通话',
    UNBRIDGED: '解除桥接',
    HELD: '通话保持',
    UNHELD: '恢复通话',
    CALL_LEG_ENDED: '结束通话环节',
    QUEUE_IN: '进入队列',
    QUEUE_WAIT: '排队等待',
    AGENT_RING: '坐席振铃',
    AGENT_ANSWER: '坐席接听',
    AGENT_NO_ANSWER: '坐席未接',
    QUEUE_DTMF: '队列按键采集',
    QUEUE_SATISFACTION: '满意度评价',
    QUEUE_TIMEOUT: '队列超时',
    ABANDON: '主叫放弃',
    VOICEMAIL_RECORDED: '语音留言已录制',
    CALL_NOTE: '通话备注'
  })[eventType] || eventType;
const legRoleLabel = (role?: string) =>
  ({
    CUSTOMER: '客户腿',
    AGENT: '坐席腿',
    CONSULT_AGENT: '咨询腿',
    TRANSFER_AGENT: '转接腿'
  })[role || ''] ||
  role ||
  '-';
const bridgeTypeLabel = (type?: string) =>
  ({
    NORMAL: '普通桥接',
    CONSULT: '咨询桥接',
    TRANSFER: '转接桥接',
    BLIND_TRANSFER: '盲转桥接'
  })[type || ''] ||
  type ||
  '-';
const agentRoleLabel = (role?: string) =>
  ({
    OWNER: '主控坐席',
    CONSULT_TARGET: '咨询目标',
    TRANSFER_TARGET: '转接目标'
  })[role || ''] ||
  role ||
  '-';
const formatDuration = (seconds?: number) => {
  const value = Math.max(0, seconds || 0);
  const minutes = Math.floor(value / 60);
  const remainSeconds = value % 60;
  return minutes > 0 ? `${minutes}分${remainSeconds}秒` : `${remainSeconds}秒`;
};
const formatMilliseconds = (milliseconds?: number) => formatDuration(Math.ceil((milliseconds || 0) / 1000));
const secondsBetween = (start?: string, end?: string) => {
  if (!start || !end) return 0;
  return Math.max(0, Math.round((new Date(end).getTime() - new Date(start).getTime()) / 1000));
};
const queueWaitSeconds = computed(() => {
  const events = detail.value?.events || [];
  const queueIn = events.find((event) => event.eventType === 'QUEUE_IN');
  const agentAnswer = events.find((event) => event.eventType === 'AGENT_ANSWER');
  if (!queueIn || !agentAnswer) return 0;
  return secondsBetween(queueIn.occurredAt, agentAnswer.occurredAt);
});
const summaryMetrics = computed(() => [
  { label: '通话总时长', value: formatDuration(detail.value?.durationSeconds) },
  { label: '振铃时长', value: formatDuration(secondsBetween(detail.value?.ringingAt, detail.value?.answeredAt || detail.value?.endedAt)) },
  { label: '接通时长', value: formatDuration(detail.value?.billableSeconds) },
  { label: '等待时长', value: formatDuration(secondsBetween(detail.value?.startedAt, detail.value?.answeredAt || detail.value?.endedAt)) },
  { label: '队列等待', value: queueWaitSeconds.value > 0 ? formatDuration(queueWaitSeconds.value) : '-' },
  { label: '挂断原因', value: hangupCauseLabel(detail.value?.hangupCause) },
  {
    label: '满意度评价',
    value: detail.value?.satisfaction ? (detail.value.satisfaction.status === 'SUBMITTED' ? `${detail.value.satisfaction.score} 分` : '未评价') : '-',
    rating: detail.value?.satisfaction?.status === 'SUBMITTED' && detail.value.satisfaction.score ? detail.value.satisfaction.score : undefined
  }
]);
const timelineEvents = computed(() => {
  const businessTimeline = detail.value?.businessTimeline || [];
  if (businessTimeline.length) {
    return businessTimeline.map((event) => ({
      ...event,
      eventType: event.type,
      fromTarget: event.actor,
      toTarget: event.target
    }));
  }
  return detail.value?.events || [];
});
// 流程图节点定义：主链路事件类型 → 节点图标、色调、文案映射。
// 顺序即展示顺序，多个 AGENT_RING 在组装阶段合并为一个节点。
const FLOW_NODE_META: Record<string, { icon: any; tone: string; label: string }> = {
  CALL_LEG_CREATED: { icon: Connection, tone: 'primary', label: '呼入开始' },
  QUEUE_IN: { icon: Download, tone: 'warning', label: '进入队列' },
  AGENT_RING: { icon: Bell, tone: 'warning', label: '坐席振铃' },
  AGENT_ANSWER: { icon: CircleCheck, tone: 'success', label: '坐席接听' },
  ANSWERED: { icon: CircleCheck, tone: 'success', label: '接听通话' },
  BRIDGED: { icon: CircleCheck, tone: 'success', label: '桥接通话' },
  TRANSFERRED: { icon: Upload, tone: 'primary', label: '转接通话' },
  QUEUE_TIMEOUT: { icon: Warning, tone: 'danger', label: '队列超时' },
  ABANDON: { icon: CircleClose, tone: 'danger', label: '主叫放弃' },
  VOICEMAIL_RECORDED: { icon: Upload, tone: 'primary', label: '语音留言' },
  QUEUE_SATISFACTION: { icon: CircleCheck, tone: 'success', label: '满意度评价' },
  CALL_LEG_ENDED: { icon: SwitchButton, tone: 'danger', label: '通话结束' }
};
// 耗时药丸文案：相邻两种事件类型之间的耗时展示文案。
const GAP_LABELS: Array<{ from: string; to: string; label: string; tone: string }> = [
  { from: 'CALL_LEG_CREATED', to: 'QUEUE_IN', label: '进队前', tone: 'muted' },
  { from: 'QUEUE_IN', to: 'AGENT_RING', label: '排队等待', tone: 'warning' },
  { from: 'QUEUE_IN', to: 'AGENT_ANSWER', label: '队列总等待', tone: 'warning' },
  { from: 'AGENT_RING', to: 'AGENT_ANSWER', label: '振铃', tone: 'warning' },
  { from: 'AGENT_ANSWER', to: 'CALL_LEG_ENDED', label: '通话', tone: 'success' },
  { from: 'ANSWERED', to: 'CALL_LEG_ENDED', label: '通话', tone: 'success' },
  { from: 'BRIDGED', to: 'CALL_LEG_ENDED', label: '通话', tone: 'success' }
];
const flowNodes = computed(() => {
  const events = timelineEvents.value;
  if (!events.length) return [] as Array<{ label: string; detail?: string; tone: string; icon: any; gapLabel?: string; gapTone?: string }>;
  // 选取主链路事件（带节点元数据的），保留原始顺序
  const mainEvents = events.filter((event) => FLOW_NODE_META[event.eventType]);
  if (!mainEvents.length) return [];
  // 合并连续的相同主链路事件：
  // - AGENT_RING：多次振铃不同坐席，汇总坐席列表
  // - 其他类型（CALL_LEG_ENDED/ANSWERED/BRIDGED 等）：多腿会产生重复，只保留首个
  const merged: Array<{ eventType: string; occurredAt: string; details: string[] }> = [];
  for (const event of mainEvents) {
    const last = merged[merged.length - 1];
    if (event.eventType === 'AGENT_RING' && last && last.eventType === 'AGENT_RING') {
      if (event.toTarget) last.details.push(event.toTarget);
    } else if (last && last.eventType === event.eventType) {
      // 同类型连续重复（多腿挂断/接听等），跳过，避免流程图出现重复节点
      continue;
    } else {
      merged.push({
        eventType: event.eventType,
        occurredAt: event.occurredAt,
        details: event.eventType === 'AGENT_RING' ? (event.toTarget ? [event.toTarget] : []) : []
      });
    }
  }
  // 组装节点和耗时药丸
  const nodes: Array<{ label: string; detail?: string; tone: string; icon: any; gapLabel?: string; gapTone?: string }> = [];
  for (let i = 0; i < merged.length; i++) {
    const current = merged[i];
    const meta = FLOW_NODE_META[current.eventType];
    if (!meta) continue;
    // 计算与前一节点之间的耗时药丸
    if (i > 0) {
      const prev = merged[i - 1];
      const gap = GAP_LABELS.find((item) => item.from === prev.eventType && item.to === current.eventType);
      if (gap) {
        const seconds = secondsBetween(prev.occurredAt, current.occurredAt);
        nodes.push({ label: '', icon: Connection, tone: '', gapLabel: `${gap.label} ${formatDuration(seconds)}`, gapTone: gap.tone });
      }
    }
    // 节点详情：振铃节点展示合并后的坐席列表，其它节点展示 from→to
    let detail: string | undefined;
    if (current.eventType === 'AGENT_RING') {
      detail = current.details.length ? current.details.join('、') : undefined;
    } else {
      const sourceEvent = mainEvents.find((event) => event.eventType === current.eventType && event.occurredAt === current.occurredAt);
      if (sourceEvent) {
        const parts: string[] = [];
        if (sourceEvent.fromTarget) parts.push(sourceEvent.fromTarget);
        if (sourceEvent.toTarget) parts.push(sourceEvent.toTarget);
        detail = parts.length ? parts.join(' → ') : undefined;
      }
    }
    nodes.push({ label: meta.label, detail, tone: meta.tone, icon: meta.icon });
  }
  return nodes;
});
const formatClock = (value?: string) => value?.split(' ')[1] || value || '-';
const eventTone = (eventType: string) => {
  if (['ANSWERED', 'BRIDGED', 'AGENT_ANSWER'].includes(eventType)) return 'success';
  if (['CALL_LEG_ENDED', 'QUEUE_TIMEOUT', 'ABANDON', 'AGENT_NO_ANSWER'].includes(eventType)) return 'danger';
  if (['RINGING', 'AGENT_RING', 'QUEUE_IN'].includes(eventType)) return 'warning';
  if (eventType === 'QUEUE_DTMF') return 'primary';
  if (eventType === 'QUEUE_SATISFACTION') return 'success';
  return 'primary';
};
const getList = async () => {
  loading.value = true;
  try {
    const rangeQuery = {
      ...queryParams,
      startedAtFrom: startedAtRange.value?.[0],
      startedAtTo: startedAtRange.value?.[1]
    };
    const res = await listCallRecords(props.missedOnly ? { ...rangeQuery, answerResult: 'MISSED' } : rangeQuery);
    recordList.value = res.rows;
    total.value = res.total;
  } finally {
    loading.value = false;
  }
};
const handleQuery = () => {
  queryParams.pageNum = 1;
  getList();
};
const resetQuery = () => {
  queryFormRef.value?.resetFields();
  startedAtRange.value = undefined;
  queryParams.minRecordingDurationSeconds = undefined;
  queryParams.maxRecordingDurationSeconds = undefined;
  handleQuery();
};
const handleDownloadRecording = async (record: CallRecordVO) => {
  const blob = await downloadCallRecording(record.id);
  FileSaver.saveAs(blob, record.recordingFileName || `通话录音_${record.businessCallId || record.id}.wav`);
};
const stopRecordingPoll = () => {
  if (recordingPollTimer) clearTimeout(recordingPollTimer);
  recordingPollTimer = undefined;
};
const extractTicketRows = (res: any): TicketVO[] => {
  const rows = res?.rows ?? res?.data?.rows ?? res?.data ?? [];
  return Array.isArray(rows) ? rows : [];
};

const ticketTitleText = (ticket: TicketVO) =>
  ticket.title
  || [ticket.bizCategoryLabel || ticket.bizCategory, ticket.bizTopicLabel || ticket.bizTopic].filter(Boolean).join(' / ')
  || ticket.callReason
  || '进入处理';

const sortTicketsNewestFirst = (tickets: TicketVO[]) =>
  [...tickets].sort((a, b) => {
    const ta = a.createTime ? Date.parse(a.createTime) : 0;
    const tb = b.createTime ? Date.parse(b.createTime) : 0;
    if (tb !== ta) return tb - ta;
    return String(b.id).localeCompare(String(a.id));
  });

/** 按业务通话号查全部关联工单；并兜底并入会话上的单个 ticketId；最新在前 */
const fetchTicketsForCall = async (row: Partial<CallRecordVO>): Promise<TicketVO[]> => {
  const byId = new Map<string, TicketVO>();
  const businessCallId = String(row.businessCallId || '').trim();
  if (businessCallId && checkPermi(['callcenter:ticket:query', 'callcenter:ticket:list', 'callcenter:ticket:create'])) {
    try {
      const res = await listTickets({ sourceCallId: businessCallId, pageNum: 1, pageSize: 50 });
      for (const ticket of extractTicketRows(res)) {
        if (ticket?.id != null) byId.set(String(ticket.id), ticket);
      }
    } catch {
      // 无工单权限或接口失败时，仍可走会话 ticketId 兜底
    }
  }
  if (row.ticketId != null && !byId.has(String(row.ticketId))) {
    byId.set(String(row.ticketId), {
      id: row.ticketId,
      ticketNo: String(row.ticketId),
      ticketStatus: 'OPEN'
    } as TicketVO);
  }
  return sortTicketsNewestFirst([...byId.values()]);
};

const loadRelatedTickets = async (record?: CallRecordVO) => {
  relatedTicketsLoading.value = true;
  try {
    relatedTickets.value = record ? await fetchTicketsForCall(record) : [];
  } finally {
    relatedTicketsLoading.value = false;
  }
};

const loadDetail = async (id: string | number) => {
  const res = await getCallRecord(id);
  detail.value = res.data;
  await loadRelatedTickets(detail.value);
  if (canViewTranscript()) {
    await loadTranscript(id);
  } else {
    transcript.value = undefined;
  }
  stopRecordingPoll();
  if (detailVisible.value && detail.value.recordingStatus === 'PENDING') {
    recordingPollTimer = setTimeout(() => loadDetail(id), 3000);
  }
};
const loadTranscript = async (id: string | number) => {
  try {
    const businessCallId = String(detail.value?.businessCallId || '').trim();
    let loaded = businessCallId
      ? normalizeTranscriptResponse(await getCallTranscriptByBusinessCallId(businessCallId).catch(() => null as any))
      : undefined;
    if (!loaded?.segments?.length) {
      loaded = normalizeTranscriptResponse(await getCallTranscript(id));
    }
    if (!loaded) return;
    const current = transcript.value;
    const sorted = sortTranscriptSegments(loaded.segments || []);
    if (!current || String(current.callSessionId) !== String(id)) {
      transcript.value = {
        ...loaded,
        segments: sorted,
        fullText: buildTranscriptFullText(sorted) || loaded.fullText
      };
      return;
    }
    const segments = new Map<string, AiCallTranscriptSegmentVO>();
    for (const segment of sorted) segments.set(transcriptSegmentKey(segment), segment);
    for (const segment of current.segments || []) segments.set(transcriptSegmentKey(segment), segment);
    const mergedSegments = sortTranscriptSegments([...segments.values()]);
    transcript.value = { ...loaded, fullText: buildTranscriptFullText(mergedSegments) || loaded.fullText, segments: mergedSegments };
  } catch {
    if (!transcript.value || String(transcript.value.callSessionId) !== String(id)) transcript.value = undefined;
  }
};
const mergeTranscriptSegment = (event: AiCallTranscriptStreamEvent) => {
  if (!event.segment || String(event.callSessionId) !== String(detail.value?.id)) return;
  const segment = event.segment;
  const current = transcript.value;
  const segments = current?.segments ? [...current.segments] : [];
  if (segments.some((item) => transcriptSegmentKey(item) === transcriptSegmentKey(segment))) return;
  segments.push(segment);
  const mergedSegments = sortTranscriptSegments(segments);
  transcript.value = {
    ...(current || {
      id: event.transcriptId || `realtime-${event.callSessionId}`,
      callSessionId: event.callSessionId,
      businessCallId: detail.value?.businessCallId || '',
      status: 'SUCCESS'
    }),
    status: 'SUCCESS',
    fullText: buildTranscriptFullText(mergedSegments),
    segments: mergedSegments
  };
};
const stopTranscriptStream = () => {
  if (transcriptStreamReconnectTimer) clearTimeout(transcriptStreamReconnectTimer);
  transcriptStreamReconnectTimer = undefined;
  transcriptStreamController?.abort();
  transcriptStreamController = undefined;
  transcriptStreamSessionId = undefined;
  transcriptStreamActive.value = false;
  transcriptStreamConnected.value = false;
};
const startTranscriptStream = (callSessionId: string | number) => {
  stopTranscriptStream();
  transcriptStreamSessionId = callSessionId;
  transcriptStreamActive.value = true;
  const connect = () => {
    if (!detailVisible.value || String(transcriptStreamSessionId) !== String(callSessionId)) return;
    const controller = new AbortController();
    transcriptStreamController = controller;
    transcriptStreamConnected.value = false;
    streamCallTranscript(
      callSessionId,
      (event, data) => {
        if (event === 'connected') {
          transcriptStreamConnected.value = true;
          void loadTranscript(callSessionId);
        }
        if (event === 'segment') mergeTranscriptSegment(data);
      },
      controller.signal
    )
      .catch((error) => {
        if (error?.name !== 'AbortError') console.warn('Transcript stream disconnected', error);
      })
      .finally(() => {
        transcriptStreamConnected.value = false;
        if (controller.signal.aborted || !detailVisible.value || String(transcriptStreamSessionId) !== String(callSessionId)) return;
        transcriptStreamReconnectTimer = setTimeout(connect, 1500);
      });
  };
  connect();
};
const scrollTranscriptToBottom = () => {
  void nextTick(() => {
    const el = transcriptChatRef.value;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  });
};
const handleDetail = async (row: CallRecordVO) => {
  detailTab.value = 'basic';
  diagnosticOpen.value = ['legs'];
  transcript.value = undefined;
  relatedTickets.value = [];
  detailVisible.value = true;
  await loadDetail(row.id);
  if (canViewTranscript()) {
    startTranscriptStream(row.id);
  }
};
const handleTranscribe = async () => {
  if (!detail.value?.id) return;
  if (!canRunTranscribe()) {
    ElMessage.warning('当前账号没有语音转写权限（callcenter:ai-speech:transcribe）');
    return;
  }
  transcriptLoading.value = true;
  try {
    const res = await transcribeCallRecording(detail.value.id);
    transcript.value = normalizeTranscriptResponse(res);
    ElMessage.success('语音转写完成');
  } finally {
    transcriptLoading.value = false;
  }
};
const handleVoiceMail = async (id: string | number) => {
  const { value } = await ElMessageBox.prompt('填写本次留言处理备注', '标记语音留言已处理', {
    confirmButtonText: '确定',
    cancelButtonText: '取消',
    inputType: 'textarea',
    inputPlaceholder: '例如：已回拨客户，已创建工单',
    inputValidator: (text) => (text && text.length > 500 ? '处理备注不能超过 500 个字符' : true)
  });
  await handleVoiceMailMessage(id, { status: 'HANDLED', handleRemark: value });
  ElMessage.success('语音留言已标记处理');
  if (detail.value?.id) {
    await loadDetail(detail.value.id);
  }
};
const openCustomerDetail = (id: string | number) => {
  void router.push({ name: 'CustomerDetailWorkspace', params: { customerId: String(id) } });
};
/** 从通话记录跳到对应工单处理页 */
const openTicketDetail = (id: string | number) => {
  if (!id) {
    ElMessage.warning('当前通话未关联工单');
    return;
  }
  detailVisible.value = false;
  ticketPickVisible.value = false;
  void router.push(`/callcenter/ticket/process/${id}`);
};

/** 一通通话可能有多张工单：1 张直达，多张弹出选择 */
const openTicketsForCall = async (row: CallRecordVO) => {
  const tickets = await fetchTicketsForCall(row);
  if (!tickets.length) {
    ElMessage.warning('当前通话未关联工单');
    return;
  }
  if (tickets.length === 1) {
    openTicketDetail(tickets[0].id);
    return;
  }
  ticketPickList.value = tickets;
  ticketPickVisible.value = true;
};
watch(detailVisible, (visible) => {
  if (!visible) {
    stopRecordingPoll();
    stopTranscriptStream();
  }
});
watch(
  () => transcriptSegments.value.length,
  () => {
    if (detailTab.value === 'transcript') scrollTranscriptToBottom();
  }
);
watch(detailTab, (tab) => {
  if (tab === 'transcript') scrollTranscriptToBottom();
});
onMounted(() => {
  const q = route.query || {};
  if (q.beginDate && q.endDate) {
    startedAtRange.value = [`${q.beginDate} 00:00:00`, `${q.endDate} 23:59:59`];
  }
  if (q.direction) {
    const direction = String(q.direction).toUpperCase();
    if (['INBOUND', 'OUTBOUND', 'INTERNAL', 'UNKNOWN'].includes(direction)) {
      queryParams.direction = direction as CallDirection;
    }
  }
  if (q.answerResult) {
    queryParams.answerResult = String(q.answerResult).toUpperCase() as any;
  }
  if (q.callStatus) {
    const callStatus = String(q.callStatus).toUpperCase();
    if (['CREATED', 'RINGING', 'ANSWERED', 'BRIDGED', 'ENDED'].includes(callStatus)) {
      queryParams.callStatus = callStatus as CallStatus;
    }
  }
  getList();
});
onBeforeUnmount(() => {
  stopRecordingPoll();
  stopTranscriptStream();
});
</script>

<style scoped lang="scss">
.call-record-page {
  --cr-ink: #303133;
  --cr-muted: #909399;
  --cr-line: #ebeef5;
  display: flex;
  flex-direction: column;
  gap: 8px;
  box-sizing: border-box;
  height: 100%;
  padding: 10px 14px 12px;
  overflow: hidden;
  background: #ffffff;
}

.filter-card,
.table-card {
  margin-bottom: 0;
  border: 1px solid var(--cr-line);
  border-radius: 6px;
  background: #ffffff;
  box-shadow: none;
}

.filter-card {
  flex: none;

  :deep(.el-card__body) {
    padding: 8px 14px 6px;
  }
}

.filter-form {
  :deep(.el-form-item) {
    margin: 0;
    width: 100%;
    min-width: 0;
  }

  :deep(.el-form-item__content) {
    flex: 1;
    min-width: 0;
  }

  :deep(.el-form-item__label) {
    height: 30px;
    color: #606266;
    font-size: 12px;
    font-weight: 600;
    line-height: 30px;
  }

  :deep(.el-input),
  :deep(.el-select),
  :deep(.el-date-editor) {
    width: 100%;
  }

  /* 不写死圆角/边框/字号，跟工单列表一样走 Element 默认 */
  :deep(.el-input__wrapper),
  :deep(.el-select__wrapper),
  :deep(.el-date-editor.el-input__wrapper),
  :deep(.el-input-number .el-input__wrapper) {
    min-height: 30px;
  }

  :deep(.el-button) {
    height: 30px;
    padding: 0 12px;
  }
}

.filter-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  column-gap: 12px;
  row-gap: 6px;
  align-items: center;
}

.filter-form.is-missed-only .filter-grid {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}

.filter-item--time,
.filter-item--duration {
  min-width: 0;

  :deep(.el-date-editor) {
    width: 100%;
    min-width: 0;
  }
}

.filter-actions {
  grid-column: 1 / -1;
  display: inline-flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  box-sizing: border-box;
  width: 100%;
  min-height: 30px;
  white-space: nowrap;
}

.duration-range {
  display: flex;
  align-items: center;
  width: 100%;
  gap: 4px;
  white-space: nowrap;
  color: var(--cr-muted);
  font-size: 12px;

  :deep(.el-input-number) {
    flex: 1;
    width: auto;
    min-width: 0;
  }
}

.w-full {
  width: 100%;
}

@media (max-width: 1200px) {
  .filter-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 768px) {
  .filter-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .filter-actions {
    padding-left: 0;
  }
}

.recording-toolbar {
  display: flex;
  justify-content: flex-end;
  margin-bottom: 10px;
}

.table-card {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
  overflow: hidden;

  :deep(.el-card__body) {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
    padding: 16px 20px 12px;
    overflow: hidden;
  }
}

.table-toolbar {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}

.table-toolbar__title {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  color: var(--cr-ink);
}

.table-toolbar__badge {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: linear-gradient(135deg, #0ea5e9, #2563eb);
  box-shadow: 0 0 0 4px rgba(37, 99, 235, 0.12);
}

.table-toolbar__title strong {
  font-size: 15px;
  font-weight: 700;
}

.table-toolbar__count {
  padding: 2px 8px;
  border-radius: 999px;
  background: #e0f2fe;
  color: #0369a1;
  font-size: 12px;
  font-weight: 600;
}

.table-wrap {
  flex: 1 1 auto;
  min-height: 0;
  height: 0;
  overflow: hidden;
  border: 1px solid #eef2f6;
  border-radius: 10px;
}

.record-table {
  width: 100%;

  :deep(.el-table) {
    --el-table-border-color: #eef2f6;
    --el-table-header-bg-color: #f8fafc;
    --el-table-row-hover-bg-color: #f0f9ff;
  }

  :deep(th.el-table__cell) {
    color: #475569;
    font-weight: 600;
    background: #f8fafc;
  }

  :deep(.el-table__cell) {
    padding: 11px 0;
    color: var(--cr-ink);
  }

  :deep(.el-table__cell .cell) {
    padding-right: 14px;
    padding-left: 14px;
  }
}

.phone-text {
  color: #0f172a;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0.01em;
}

.loc-text,
.hangup-text {
  color: var(--cr-muted);
}

.ext-chip {
  display: inline-block;
  padding: 2px 8px;
  border: 1px solid #c7d2fe;
  border-radius: 999px;
  background: #eef2ff;
  color: #4338ca;
  font-size: 12px;
  font-weight: 600;
}

.time-text,
.duration-text {
  color: #475569;
  font-variant-numeric: tabular-nums;
}

.duration-text {
  color: #0f766e;
  font-weight: 600;
}

.text-muted {
  color: #94a3b8;
}

.row-actions {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 2px;
}

.record-pagination {
  flex: none;
  margin-top: 10px !important;
  padding: 0 4px !important;
}

.detail-shell {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-height: 100%;
}

.detail-shell__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding: 14px 16px;
  border-radius: 8px;
  background: #f5f7fa;
}

.detail-shell__title {
  display: grid;
  gap: 8px;
  min-width: 0;
}

.detail-shell__actions {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 8px;
}

.detail-tabs {
  flex: 1;
  min-height: 0;

  :deep(.el-tabs__header) {
    margin: 0 0 14px;
  }

  :deep(.el-tabs__item) {
    height: 40px;
    color: #606266;
    font-weight: 500;
  }

  :deep(.el-tabs__item.is-active) {
    color: var(--el-color-primary);
    font-weight: 600;
  }

  :deep(.el-tabs__active-bar) {
    background: var(--el-color-primary);
  }

  :deep(.el-tabs__content) {
    overflow: visible;
  }
}

:global(.call-record-detail-drawer.el-drawer) {
  --el-drawer-bg-color: #fff;
}

:global(.call-record-detail-drawer .el-drawer__body) {
  display: flex;
  flex-direction: column;
  padding: 16px 20px 20px;
  background: #fff;
  overflow: auto;
}

.basic-panel {
  display: grid;
  gap: 16px;
}

.detail-hero {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding: 14px 16px;
  border-radius: 8px;
  background: #f5f7fa;
}

.detail-hero-copy {
  display: grid;
  gap: 6px;
  min-width: 0;
}

.detail-eyebrow {
  color: #909399;
  font-size: 12px;
  font-weight: 500;
}

.detail-call-id {
  overflow: hidden;
  color: #303133;
  font-size: 16px;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  text-overflow: ellipsis;
  white-space: nowrap;

  &--plain {
    font-family: inherit;
    font-size: 18px;
    font-weight: 600;
  }
}

.detail-hero-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.detail-hero-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0;
  margin-top: 2px;
  color: #909399;
  font-size: 12px;

  span {
    display: inline-flex;
    align-items: center;
  }

  span + span::before {
    content: '·';
    margin: 0 8px;
    color: #c0c4cc;
  }
}

.detail-hero-side {
  display: grid;
  gap: 4px;
  flex: none;
  min-width: 120px;
  text-align: right;

  span {
    color: #909399;
    font-size: 12px;
  }

  strong {
    color: #303133;
    font-size: 14px;
    font-weight: 600;
  }
}

.detail-section {
  padding: 0;
  border: none;
  border-radius: 0;
  background: transparent;
}

.detail-section-title {
  margin-bottom: 12px;
  color: #303133;
  font-size: 14px;
  font-weight: 600;
}

.info-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}

.time-grid {
  grid-template-columns: repeat(4, minmax(0, 1fr));
}

.info-cell {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  min-width: 0;
  padding: 12px;
  border: 1px solid #ebeef5;
  border-radius: 6px;
  background: #fff;

  > span {
    color: #909399;
    font-size: 12px;
    font-weight: 400;
    line-height: 1.2;
  }

  > strong {
    overflow: hidden;
    max-width: 100%;
    color: #303133;
    font-size: 14px;
    font-weight: 600;
    line-height: 1.35;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.metric-section {
  padding-bottom: 0;
}

.metric-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(132px, 1fr));
  gap: 12px;
}

.metric-item {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  min-height: 72px;
  padding: 12px;
  color: #909399;
  border: 1px solid #ebeef5;
  border-radius: 6px;
  background: #fff;
  font-size: 12px;
  font-weight: 400;
}

.metric-item strong {
  color: #303133;
  font-size: 16px;
  font-weight: 600;
  line-height: 1.3;
}

.satisfaction-rating {
  display: flex;
  align-items: center;
  min-height: 24px;
}

.satisfaction-rating :deep(.el-rate__icon) {
  margin-right: 2px;
  font-size: 18px;
}

.timeline-layout {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(280px, 1fr);
  gap: 14px;
}

.timeline-list,
.flow-panel {
  overflow: hidden;
  border: 1px solid #e4ecf6;
  border-radius: 14px;
  background: #fff;
}

.timeline-row {
  display: grid;
  grid-template-columns: 105px 20px 1fr;
  gap: 14px;
  align-items: center;
  min-height: 72px;
  padding: 0 18px;
  border-bottom: 1px solid #eef3f8;
}

.timeline-row:last-child {
  border-bottom: 0;
}

.timeline-row time {
  color: #909399;
  font-variant-numeric: tabular-nums;
}

.timeline-marker {
  width: 14px;
  height: 14px;
  border: 4px solid var(--el-color-primary-light-8);
  border-radius: 50%;
  background: var(--el-color-primary);
}

.timeline-marker.success {
  border-color: #d9f3e7;
  background: #20b26b;
}

.timeline-marker.warning {
  border-color: #fdf0d5;
  background: #e6a23c;
}

.timeline-marker.danger {
  border-color: #fde2e2;
  background: #f56c6c;
}

.timeline-content {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.timeline-content span {
  color: #909399;
  font-size: 13px;
}

.flow-panel {
  padding: 16px;
}

.flow-panel h4 {
  margin: 0 0 14px;
  color: #303133;
}

.flow-track {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 4px;
}

.flow-node {
  position: relative;
  display: flex;
  align-items: flex-start;
  gap: 14px;
  margin-top: 18px;
  padding: 14px 16px;
  border: 1px solid #d9ecff;
  border-radius: 12px;
  background: #ecf5ff;
}

.flow-node:first-child {
  margin-top: 0;
}

.flow-node-marker {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 38px;
  height: 38px;
  color: #fff;
  border-radius: 50%;
  background: var(--el-color-primary);
}

.flow-node-body {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
  padding-top: 6px;
}

.flow-node-body strong {
  color: #303133;
  font-size: 14px;
}

.flow-node-body span {
  color: #909399;
  font-size: 12px;
  line-height: 1.5;
  word-break: break-all;
}

.flow-node.success {
  border-color: #a8e5c8;
  background: #f0fbf6;
}

.flow-node.success .flow-node-marker {
  background: #20b26b;
}

.flow-node.warning {
  border-color: #f5d49b;
  background: #fffaf0;
}

.flow-node.warning .flow-node-marker {
  background: #e6a23c;
}

.flow-node.danger {
  border-color: #f7b2b2;
  background: #fff5f5;
}

.flow-node.danger .flow-node-marker {
  background: #f56c6c;
}

.flow-node.primary .flow-node-marker {
  background: var(--el-color-primary);
}

.flow-node:not(:first-child)::before {
  position: absolute;
  top: -18px;
  left: 30px;
  width: 2px;
  height: 18px;
  content: '';
  background: #d9ecff;
}

.flow-gap {
  position: relative;
  display: flex;
  align-items: center;
  align-self: flex-start;
  justify-content: center;
  margin: 14px 0 0 49px;
  padding: 4px 14px;
  color: #909399;
  font-size: 12px;
  border-radius: 12px;
  background: #f5f7fa;
}

.flow-gap::before {
  position: absolute;
  top: -14px;
  left: 50%;
  width: 2px;
  height: 14px;
  content: '';
  background: #d9ecff;
  transform: translateX(-50%);
}

.flow-gap.warning {
  color: #e6a23c;
  background: #fdf6ec;
}

.flow-gap.success {
  color: #20b26b;
  background: #f0fbf6;
}

.flow-gap.danger {
  color: #f56c6c;
  background: #fef0f0;
}

.flow-gap.muted {
  color: #909399;
  background: #f5f7fa;
}

.timeline-metrics {
  margin-top: 14px;
  padding: 14px;
  border: 1px solid #e4ecf6;
  border-radius: 14px;
  background: #fff;
}

.recording-player {
  padding: 18px;
  border: 1px solid #e4ecf6;
  border-radius: 14px;
  background: #fff;
}

.transcript-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 14px;
  padding: 14px 16px;
  border: 1px solid #ebeef5;
  border-radius: 14px;
  background: linear-gradient(135deg, #f5f7fa, #ecf5ff);
}

.transcript-toolbar > div {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.transcript-title-line {
  display: flex;
  align-items: center;
  gap: 8px;
}

.transcript-toolbar span {
  color: #909399;
  font-size: 13px;
}

.transcript-content {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.transcript-chat {
  display: flex;
  flex-direction: column;
  gap: 11px;
  max-height: 520px;
  padding: 14px;
  overflow-y: auto;
  border: 1px solid #ebeef5;
  border-radius: 8px;
  background: #f5f7fa;
}

.transcript-message {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  max-width: 78%;
}

.transcript-message.is-agent,
.transcript-message.is-ai {
  align-self: flex-end;
  flex-direction: row-reverse;
}

.transcript-message.is-customer,
.transcript-message.is-system,
.transcript-message.is-unknown {
  align-self: flex-start;
}

.transcript-avatar {
  display: flex;
  flex: 0 0 30px;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  color: #fff;
  font-size: 12px;
  font-weight: 600;
  border-radius: 50%;
  background: #909399;
}

.transcript-message.is-customer .transcript-avatar {
  background: var(--el-color-primary);
}

.transcript-message.is-agent .transcript-avatar {
  background: #1f9d55;
}

.transcript-message.is-ai .transcript-avatar {
  background: #23856d;
}

.transcript-message.is-system .transcript-avatar {
  background: #e6a23c;
}

.transcript-bubble-wrap {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.transcript-message.is-agent .transcript-bubble-wrap,
.transcript-message.is-ai .transcript-bubble-wrap {
  align-items: flex-end;
}

.transcript-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
  color: #909399;
  font-size: 11px;
}

.transcript-message.is-agent .transcript-meta,
.transcript-message.is-ai .transcript-meta {
  justify-content: flex-end;
}

.transcript-meta span:first-child {
  color: #909399;
  font-weight: 600;
}

.transcript-bubble {
  padding: 8px 12px;
  color: #303133;
  font-size: 13px;
  line-height: 1.6;
  white-space: pre-wrap;
  border: 1px solid #e4ecf6;
  border-radius: 12px;
  background: #fff;
  box-shadow: 0 4px 10px rgba(28, 48, 78, 0.04);
}

.transcript-message.is-agent .transcript-bubble {
  color: #25364a;
  border-color: #d6e7f7;
  background: #eaf4fc;
}

.transcript-message.is-ai .transcript-bubble {
  color: #245247;
  border-color: #d4ebe3;
  background: #eaf7f2;
}

.transcript-message.is-system .transcript-bubble,
.transcript-message.is-unknown .transcript-bubble {
  background: #f5f7fa;
}

.transcript-raw {
  overflow: hidden;
  border-radius: 12px;
}

.transcript-full-text {
  padding: 4px 0;
  color: #303133;
  line-height: 1.8;
  white-space: pre-wrap;
}

.voicemail-list {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.voicemail-card {
  overflow: hidden;
  border: 1px solid #e4ecf6;
  border-radius: 14px;
}

.voicemail-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.voicemail-header > div {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.voicemail-header span {
  color: #909399;
  font-size: 12px;
}

.voicemail-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}

.voicemail-player {
  padding-top: 14px;
}

.recording-file {
  margin-top: 12px;
  color: #909399;
  font-size: 13px;
}

.diagnostic-panel {
  display: grid;
  gap: 12px;
}

.diagnostic-note {
  margin: 0;
  padding: 10px 12px;
  border-radius: 6px;
  background: #f5f7fa;
  color: #606266;
  font-size: 13px;
  line-height: 1.5;
}

.diagnostic-collapse {
  overflow: hidden;
  border: 1px solid #ebeef5;
  border-radius: 6px;
  background: #fff;

  :deep(.el-collapse-item__header) {
    height: 48px;
    padding: 0 16px;
    color: #303133;
    font-weight: 600;
    line-height: 48px;
    border-bottom-color: #ebeef5;
  }

  :deep(.el-collapse-item__wrap) {
    border-bottom-color: #ebeef5;
  }

  :deep(.el-collapse-item__content) {
    padding: 4px 12px 16px;
  }
}

.diagnostic-title {
  display: inline-flex;
  align-items: center;
  gap: 8px;

  em {
    min-width: 22px;
    padding: 0 7px;
    border-radius: 10px;
    background: var(--el-color-primary-light-9);
    color: var(--el-color-primary);
    font-style: normal;
    font-size: 12px;
    font-weight: 600;
    line-height: 20px;
    text-align: center;
  }
}

.diagnostic-table {
  width: 100%;

  :deep(.el-table__empty-block) {
    min-height: 72px;
  }
}

.panel-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 72px;
  margin: 4px 0 2px;
  border: 1px dashed #dcdfe6;
  border-radius: 6px;
  background: #f5f7fa;
  color: #909399;
  font-size: 13px;
}

.id-link {
  height: auto !important;
  padding: 0 !important;
  margin: 0;
  justify-content: flex-start;
  font-size: 14px;
  font-weight: 600;
  line-height: 1.35;
}

.related-biz {
  display: grid;
  gap: 14px;
}

.related-biz__row {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 40px;
  padding: 12px;
  border: 1px solid #ebeef5;
  border-radius: 6px;
  background: #fff;
}

.related-biz__label {
  flex: none;
  color: #909399;
  font-size: 12px;
}

.related-biz__tickets-head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;

  em {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 20px;
    height: 20px;
    padding: 0 6px;
    border-radius: 10px;
    background: var(--el-color-primary-light-9);
    color: var(--el-color-primary);
    font-size: 12px;
    font-style: normal;
    font-weight: 600;
  }
}

.related-biz__empty {
  color: #909399;
  font-size: 13px;
}

.related-ticket-list {
  display: grid;
  gap: 8px;
}

.related-ticket-list--dialog {
  max-height: 420px;
  overflow: auto;
}

.related-ticket-item {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 12px;
  border: 1px solid #ebeef5;
  border-radius: 6px;
  background: #fff;
  color: inherit;
  text-align: left;
  cursor: pointer;
  transition: border-color 0.15s ease, background-color 0.15s ease;

  &:hover {
    border-color: var(--el-color-primary-light-5);
    background: #f5f7fa;
  }

  &:hover .related-ticket-item__arrow {
    color: var(--el-color-primary);
  }
}

.related-ticket-item__main {
  display: grid;
  gap: 4px;
  flex: 1;
  min-width: 0;
}

.related-ticket-item__top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 8px;

  strong {
    color: var(--el-color-primary);
    font-size: 13px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }
}

.ticket-chip {
  display: inline-flex;
  align-items: center;
  height: 20px;
  padding: 0 7px;
  border-radius: 4px;
  background: #f4f4f5;
  color: #909399;
  font-size: 11px;
  font-weight: 500;
  line-height: 1;

  &--latest {
    background: var(--el-color-primary-light-9);
    color: var(--el-color-primary);
  }
}

.related-ticket-item__title {
  overflow: hidden;
  color: #303133;
  font-size: 13px;
  font-weight: 600;
  line-height: 1.4;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.related-ticket-item__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0;
  color: #909399;
  font-size: 12px;
  line-height: 1.4;

  span {
    display: inline-flex;
    align-items: center;
  }

  span + span::before {
    content: '·';
    margin: 0 8px;
    color: #c0c4cc;
  }
}

.related-ticket-item__arrow {
  flex: none;
  color: #c0c4cc;
  font-size: 14px;
  transition: color 0.15s ease;
}

.ticket-pick-hint {
  margin: 0 0 12px;
  color: #6b7c93;
  font-size: 13px;
}

.text-muted {
  color: #909399;
}

@media (max-width: 1100px) {
  .filter-basic-grid {
    grid-template-columns: repeat(3, minmax(150px, 1fr));
  }

  .filter-range-row {
    align-items: stretch;
    flex-direction: column;
  }

  .filter-range-fields {
    grid-template-columns: minmax(320px, 1fr) minmax(260px, 1fr);
  }

  .filter-actions {
    justify-content: flex-end;
  }

  .info-grid,
  .time-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .timeline-layout {
    grid-template-columns: 1fr;
  }

  .detail-hero {
    flex-direction: column;
  }
}

@media (max-width: 720px) {
  .filter-basic-grid,
  .filter-range-fields {
    grid-template-columns: 1fr;
  }

  .filter-actions {
    justify-content: flex-start;
  }
}
</style>

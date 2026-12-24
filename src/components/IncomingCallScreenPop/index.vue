<template>
  <div
    class="incoming-screen-pop incoming-call-workspace operator-flow page-fill"
    :class="{ 'customer-view-mode': props.customerView }"
  >
    <div v-loading="booting" class="pop-body without-assist">
      <section class="pop-main">
        <!-- 单一客户条：通话状态 + 客户操作 -->
        <section class="customer-bar">
          <div class="bar-row bar-row-customer">
            <div class="bar-identity">
              <span class="pop-badge" :class="callTone">{{ callStatusText }}</span>
              <button v-if="!editingName" type="button" class="hero-name-display" @click="startEditName">
                <strong :class="{ placeholder: !customerName.trim() }">{{ customerName.trim() || '未命名客户' }}</strong>
                <el-icon><EditPen /></el-icon>
              </button>
              <el-input
                v-else
                ref="nameInputRef"
                v-model="customerName"
                class="name-input"
                size="small"
                placeholder="客户姓名"
                maxlength="64"
                @blur="editingName = false"
                @keyup.enter="editingName = false"
              />
              <el-tag size="small" :type="assignmentTone" effect="plain">{{ assignmentLabel }}</el-tag>
              <span class="bar-phone">{{ phone || (props.callId ? '未知号码' : '待输入号码') }}</span>
              <RecentCallerTags :phone="phone" />
              <span v-if="numberLocationText" class="bar-meta">{{ numberLocationText }}</span>
              <span v-if="durationText" class="bar-meta">{{ durationText }}</span>
              <span v-if="callSourceDisplay" class="bar-meta">{{ callSourceDisplay }}</span>
              <span v-if="handoff?.forceHuman" class="force-tag">强制人工</span>
              <span class="bar-stats">
                <button type="button" class="meta-jump" @click="jumpHistory('calls')">通{{ callTotal }}</button>
                <button type="button" class="meta-jump" @click="jumpHistory('tickets')">单{{ ticketTotal }}</button>
              </span>
            </div>
            <div class="bar-actions">
              <template v-if="!props.customerView && isIdlePreview">
                <el-input
                  v-model="previewPhone"
                  clearable
                  maxlength="20"
                  size="small"
                  class="header-preview-phone"
                  placeholder="预览手机号"
                  @keyup.enter="applyPreviewPhone"
                />
                <el-button size="small" type="primary" :disabled="!previewPhone.trim()" @click="applyPreviewPhone">预览</el-button>
              </template>
              <button type="button" class="soft-toggle" @click="jumpHistory('users')">查用户</button>
              <button type="button" class="soft-toggle" @click="jumpHistory('water')">缴费/停水</button>
              <el-button size="small" :disabled="!phone" @click="copyPhone">复制</el-button>
              <el-button size="small" type="primary" :loading="savingCustomer" @click="saveCustomerInfo">保存</el-button>
              <el-button v-if="!props.customerView" size="small" plain @click="handleClosed">返回</el-button>
            </div>
          </div>
          <div v-if="outageHint" class="bar-handoff">
            <span class="warn">{{ outageHint }}</span>
          </div>
        </section>

        <!-- 左：坐席辅助  右：业务受理 + 查阅记录 -->
        <div class="work-dual">
        <section class="dual-pane pane-dialogue">
          <AgentAssistPanel
            v-if="canShowAssistPanel && effectiveCallId"
            class="dual-assist"
            variant="full"
            title="通话对话 · 坐席辅助"
            :business-call-id="effectiveCallId"
            :realtime="true"
            @apply-account="onApplyAccountFromDialogue"
            @ticket-draft="onTicketDraft"
          />
          <div v-else class="dual-empty">
            <div class="dual-empty-mark" aria-hidden="true" />
            <strong>通话对话 · 坐席辅助</strong>
          </div>
        </section>

        <div class="work-right">
        <section class="dual-pane pane-ticket intake-panel">
          <div class="section-head">
            <div class="section-title">
              <strong>业务受理</strong>
              <span v-if="autoFillHint" class="auto-fill-hint">{{ autoFillHint }}</span>
            </div>
            <div class="ticket-section-actions">
              <el-button
                v-if="showAssist"
                size="small"
                type="primary"
                plain
                :loading="generatingTicketDraft"
                :disabled="!props.callId"
                @click="generateTicketDraft"
              >
               智能体填单
              </el-button>
              <span
                class="intake-template-label"
                :title="selectedTicketTemplate?.templateName || '请在回访分流中配置来电受理模板'"
              >
                {{ selectedTicketTemplate?.templateName || '未配置受理模板' }}
              </span>
            </div>
          </div>

          <div class="ticket-account">
            <WaterAccountPanel
              ref="waterPanelRef"
              class="water-panel-embed compact-embed"
              compact
              :phone="phone"
              @linked="onWaterLinked"
            />
          </div>

          <div class="ticket-body">
          <el-form label-position="right" label-width="80px" size="small" class="section-form dense-form intake-form">
            <el-row :gutter="12">
              <el-col :xs="24" :sm="12">
                <el-form-item label="联系人">
                  <el-input v-model="customerName" clearable placeholder="联系人" />
                </el-form-item>
              </el-col>
              <el-col :xs="24" :sm="12">
                <el-form-item label="联系电话" required>
                  <el-input v-model="phone" clearable placeholder="联系电话" />
                </el-form-item>
              </el-col>
              <el-col :xs="24" :sm="12">
                <el-form-item label="工单来源" required>
                  <el-select v-model="intake.callSource" style="width: 100%" placeholder="请选择" @change="applySourceUrgency">
                    <el-option
                      v-for="item in callSourceOptions"
                      :key="item.value"
                      :label="item.label"
                      :value="item.value"
                    />
                  </el-select>
                </el-form-item>
              </el-col>

              <el-col :xs="24" :sm="12">
                <el-form-item label="所属区域" required>
                  <el-select v-model="intake.region" filterable clearable allow-create style="width: 100%" placeholder="所属区域">
                    <el-option v-for="item in regionOptions" :key="item" :label="item" :value="item" />
                  </el-select>
                </el-form-item>
              </el-col>
              <el-col :xs="24" :sm="12">
                <el-form-item label="联系地址" required>
                  <el-input v-model="intake.address" clearable placeholder="联系地址" />
                </el-form-item>
              </el-col>
              <el-col :xs="24" :sm="12">
                <el-form-item label="小区名称">
                  <el-input v-model="intake.communityName" clearable placeholder="小区名称（选填）" />
                </el-form-item>
              </el-col>

              <el-col :xs="24" :sm="12">
                <el-form-item label="工单类型" required>
                  <el-select v-model="intake.bizCategory" filterable style="width: 100%" @change="onBizCategoryChange">
                    <el-option v-for="item in bizCategoryOptions" :key="item" :label="item" :value="item" />
                  </el-select>
                </el-form-item>
              </el-col>
              <el-col :xs="24" :sm="12">
                <el-form-item label="业务主题" required>
                  <el-select v-model="intake.bizTopic" filterable clearable style="width: 100%" @change="onBizTopicChange">
                    <el-option v-for="item in bizTopicOptions" :key="item" :label="item" :value="item" />
                  </el-select>
                </el-form-item>
              </el-col>
              <el-col :span="24">
                <el-form-item label="问题描述" required>
                  <el-input
                    v-model="intake.callReason"
                    type="textarea"
                    :rows="2"
                    maxlength="500"
                    show-word-limit
                    placeholder="简述客户诉求"
                  />
                </el-form-item>
              </el-col>

              <el-col :span="24">
                <div class="create-switch-row">
                  <el-checkbox v-model="willCreateTicket" class="create-ticket-check">是否创建工单</el-checkbox>
                </div>
              </el-col>

              <template v-if="willCreateTicket">
                <el-col :xs="24" :sm="12">
                  <el-form-item label="转办部门" required>
                    <el-tree-select
                      v-model="suggestedDeptCode"
                      class="dept-select"
                      :data="departmentTree"
                      filterable
                      clearable
                      check-strictly
                      :render-after-expand="false"
                      size="small"
                      placeholder="转办部门"
                      @change="onDeptChange"
                    />
                  </el-form-item>
                </el-col>
                <el-col :xs="24" :sm="12">
                  <el-form-item class="dept-ai-item">
                    <template #label>
                      <span aria-hidden="true">紧急程度</span>
                    </template>
                    <div class="dept-ai-actions">
                      <el-button size="small" plain :loading="suggestingDept" @click="() => applyAiDeptSuggestion()">
                        智能体转办
                      </el-button>
                      <el-button
                        v-if="deptReviewState === 'pending' && aiDeptSuggestion"
                        size="small"
                        type="primary"
                        link
                        @click="acceptAiDeptSuggestion"
                      >
                        采用 {{ aiDeptSuggestion.deptName }}
                      </el-button>
                      <span v-if="deptReviewState !== 'none'" class="dept-hint" :class="deptReviewClass">{{ deptReviewHint }}</span>
                    </div>
                  </el-form-item>
                </el-col>
                <el-col :xs="24" :sm="12">
                  <el-form-item label="发单时间" required>
                    <el-date-picker
                      v-model="ticketDispatchAt"
                      type="datetime"
                      value-format="YYYY-MM-DD HH:mm:ss"
                      format="YYYY-MM-DD HH:mm:ss"
                      placeholder="发单时间"
                      style="width: 100%"
                    />
                  </el-form-item>
                </el-col>
                <el-col :xs="24" :sm="12">
                  <el-form-item label="紧急程度" required :class="{ 'urgency-critical': isCriticalUrgency }">
                    <el-radio-group v-model="intake.urgencyLevelId" size="small" class="urgency-radio">
                      <el-radio-button v-for="level in waterUrgencyLevels" :key="String(level.id)" :value="level.id">
                        {{ level.levelName }}
                      </el-radio-button>
                    </el-radio-group>
                  </el-form-item>
                </el-col>
              </template>
            </el-row>
          </el-form>
          </div>

          <div class="ticket-submit-actions ticket-footer">
            <el-button
              v-if="willCreateTicket"
              type="primary"
              :loading="savingTicket"
              :disabled="!suggestedDeptCode"
              @click="submitWorkOrder('formal')"
            >
              {{ suggestedDeptName ? `提交 · ${suggestedDeptName}` : '保存' }}
            </el-button>
            <el-button type="success" :loading="savingTicket" @click="submitWorkOrder('simple')">简易办结</el-button>
          </div>
        </section>

        <section class="work-bottom workspace-history history-block" :class="{ 'is-open': historyOpen }">
          <button type="button" class="history-head-btn" @click="historyOpen = !historyOpen">
            <div class="history-head-inline">
              <strong>查阅记录</strong>
            </div>
            <span class="history-caret">{{ historyOpen ? '收起' : '展开' }}</span>
          </button>
          <div v-show="historyOpen" class="history-body">
          <el-tabs v-model="historyTab" class="history-tabs" @tab-change="onHistoryTabChange">
            <el-tab-pane name="users">
              <template #label>
                <span class="tab-label">用户信息 <em>{{ userSearchRows.length }}</em></span>
              </template>
              <div class="history-pane">
                <div class="history-search">
                  <el-input v-model="userSearchQuery.phone" clearable size="small" placeholder="电话号码" @keyup.enter="searchWaterUsers" />
                  <el-input v-model="userSearchQuery.accountName" clearable size="small" placeholder="户名" @keyup.enter="searchWaterUsers" />
                  <el-input v-model="userSearchQuery.accountNo" clearable size="small" placeholder="户号" @keyup.enter="searchWaterUsers" />
                  <el-input v-model="userSearchQuery.address" clearable size="small" placeholder="客户地址" @keyup.enter="searchWaterUsers" />
                  <el-button type="primary" size="small" :loading="userSearchLoading" @click="searchWaterUsers">查询</el-button>
                  <el-button size="small" @click="resetUserSearch">重置</el-button>
                </div>
                <div v-loading="userSearchLoading" :class="{ 'is-empty': !userSearchRows.length && !userSearchLoading }">
                  <template v-if="!userSearchRows.length && !userSearchLoading">
                    <div class="history-empty">
                      <strong>暂无用户信息</strong>
                    </div>
                  </template>
                  <el-table v-else :data="userSearchRows" class="compact-history-table" size="small" @row-click="onUserSearchRowClick">
                    <el-table-column type="index" label="序号" width="56" />
                    <el-table-column prop="accountName" label="姓名" min-width="100" show-overflow-tooltip />
                    <el-table-column prop="accountNo" label="户号" min-width="120" show-overflow-tooltip />
                    <el-table-column prop="balance" label="余额(元)" width="96" />
                    <el-table-column prop="arrearsTotal" label="欠费金额(元)" width="110" />
                    <el-table-column prop="reservedPhone" label="联系电话" min-width="120" show-overflow-tooltip />
                    <el-table-column prop="address" label="客户地址" min-width="180" show-overflow-tooltip />
                    <el-table-column label="操作" width="88" fixed="right">
                      <template #default="{ row }">
                        <el-button link type="primary" size="small" @click.stop="bindSearchedAccount(row)">关联</el-button>
                      </template>
                    </el-table-column>
                  </el-table>
                </div>
              </div>
            </el-tab-pane>
            <el-tab-pane name="tickets">
              <template #label>
                <span class="tab-label">工单 <em>{{ ticketTotal }}</em></span>
              </template>
              <div v-loading="ticketHistoryLoading" class="history-pane" :class="{ 'is-empty': !tickets.length }">
                <template v-if="!tickets.length && !ticketHistoryLoading">
                  <div class="history-empty">
                    <strong>暂无历史工单</strong>
                  </div>
                </template>
                <template v-else>
                  <el-table :data="tickets" class="compact-history-table" size="small">
                    <el-table-column prop="ticketNo" label="工单编号" min-width="150" show-overflow-tooltip />
                    <el-table-column label="状态" width="100">
                      <template #default="{ row }">{{ ticketStatusLabel(row.ticketStatus) }}</template>
                    </el-table-column>
                    <el-table-column label="节点" min-width="140" show-overflow-tooltip>
                      <template #default="{ row }">
                        {{ ticketNodeLabel(row.currentNodeName || row.processStatus || row.dispatchStatus) }}
                      </template>
                    </el-table-column>
                    <el-table-column prop="createTime" label="创建时间" width="160" show-overflow-tooltip />
                  </el-table>
                  <el-pagination
                    v-if="ticketTotal > 0"
                    v-model:current-page="ticketPageNum"
                    v-model:page-size="ticketPageSize"
                    class="history-pagination"
                    small
                    background
                    layout="total, prev, pager, next"
                    :total="ticketTotal"
                    @current-change="loadTicketHistory"
                    @size-change="handleTicketPageSizeChange"
                  />
                </template>
              </div>
            </el-tab-pane>
            <el-tab-pane name="calls">
              <template #label>
                <span class="tab-label">通话 <em>{{ callTotal }}</em></span>
              </template>
              <div v-loading="callHistoryLoading" class="history-pane" :class="{ 'is-empty': !callRecords.length }">
                <template v-if="!callRecords.length && !callHistoryLoading">
                  <div class="history-empty">
                    <strong>暂无通话记录</strong>
                  </div>
                </template>
                <template v-else>
                  <el-table
                    :data="callRecords"
                    class="compact-history-table"
                    size="small"
                    highlight-current-row
                    @row-click="openCallRecordDetail"
                  >
                    <el-table-column label="方向" width="88">
                      <template #default="{ row }">
                        <el-tag size="small" :type="row.direction === 'INBOUND' ? 'success' : 'primary'">
                          {{ row.direction === 'INBOUND' ? '呼入' : row.direction === 'OUTBOUND' ? '呼出' : row.direction }}
                        </el-tag>
                      </template>
                    </el-table-column>
                    <el-table-column prop="callerNumber" label="主叫" min-width="120" show-overflow-tooltip />
                    <el-table-column prop="calledNumber" label="被叫" min-width="120" show-overflow-tooltip />
                    <el-table-column label="时长" width="88">
                      <template #default="{ row }">{{ formatDuration(row.billableSeconds) }}</template>
                    </el-table-column>
                    <el-table-column prop="startedAt" label="时间" width="160" show-overflow-tooltip />
                    <el-table-column label="对话" width="72">
                      <template #default>
                        <el-button link type="primary" size="small">查看</el-button>
                      </template>
                    </el-table-column>
                  </el-table>
                  <el-pagination
                    v-if="callTotal > 0"
                    v-model:current-page="callPageNum"
                    v-model:page-size="callPageSize"
                    class="history-pagination"
                    small
                    background
                    layout="total, prev, pager, next"
                    :total="callTotal"
                    @current-change="loadCallHistory"
                    @size-change="handleCallPageSizeChange"
                  />
                </template>
              </div>
            </el-tab-pane>
            <el-tab-pane name="water">
              <template #label>
                <span class="tab-label">缴费/停水</span>
              </template>
              <div class="history-pane">
                <WaterAccountPanel
                  class="water-panel-embed"
                  :phone="phone"
                  show-detail-tabs
                  @linked="onWaterLinked"
                />
              </div>
            </el-tab-pane>
          </el-tabs>
          </div>
        </section>
        </div>
        </div>
      </section>
    </div>

    <CallRecordDetailDrawer
      v-model="callDetailVisible"
      :session-id="callDetailSessionId"
      :business-call-id="callDetailBusinessCallId"
    />
  </div>
</template>

<script setup lang="ts">
import { EditPen } from '@element-plus/icons-vue';
import { ElMessage, ElMessageBox, type InputInstance } from 'element-plus';
import AgentAssistPanel from '@/components/AgentAssistPanel/index.vue';
import WaterAccountPanel from '@/components/WaterAccountPanel/index.vue';
import CallRecordDetailDrawer from '@/components/CallRecordDetailDrawer/index.vue';
import { generateAgentAssistTicketDraft, getAgentAssist, summarizeAgentAssistCustomer, updateAgentAssistTicketDraft } from '@/api/callcenter/agent-assist';
import type { AiTicketDraftVO } from '@/api/callcenter/ai-ticket-draft';
import {
  claimCustomerForCurrentAgent,
  createCustomer,
  CustomerVO,
  getCustomer,
  getCustomerByPhone,
  updateCustomer
} from '@/api/callcenter/customer';
import { listCallRecords } from '@/api/callcenter/call-record';
import RecentCallerTags from './RecentCallerTags.vue';
import type { CallRecordVO } from '@/api/callcenter/call-record/types';
import { listFormTemplates } from '@/api/callcenter/form-template';
import type { FormTemplate } from '@/api/callcenter/form-template/types';
import {
  createTicket,
  getTicket,
  listTicketUrgencyLevels,
  listTickets,
  resolveTicketDirectly,
  type TicketUrgencyLevelVO,
  TicketVO
} from '@/api/callcenter/ticket';
import { getWaterVisitPolicy } from '@/api/callcenter/water-visit-policy';
import {
  getWaterCallHandoff,
  pushWaterSecondaryTicket,
  secondaryPushFriendlyMessage,
  searchWaterAccounts,
  suggestWaterDepartmentRemote,
  type WaterAccountProfile,
  type WaterAccountSearchRow,
  type WaterCallHandoffContext,
  type WaterDeptSuggestion,
  type WaterOutageResult
} from '@/api/callcenter/water-integration';
import { previewTicketRouting } from '@/api/callcenter/ticket/routing';
import { listDept } from '@/api/system/dept';
import type { DeptVO } from '@/api/system/dept/types';
import { handleTree } from '@/utils/callnexus';
import { resolveHandlePath, TICKET_HANDLE_INTERNAL } from '@/utils/callcenter/ticketHandlePath';
import {
  WATER_BIZ_CATEGORY_OPTIONS,
  WATER_BIZ_CATEGORY_TOPIC_MAP,
  defaultTicketKindByCategory,
  resolveWaterBizCategory,
  resolveWaterBizTopic,
  specialRuleTip
} from '@/utils/callcenter/water-taxonomy';
import { getCollectSchema, missingCollectFields } from '@/utils/callcenter/water-collect-schema';
import {
  callSourceLabel as formatCallSource,
  ticketNodeLabel,
  ticketStatusLabel
} from '@/utils/callcenter/ticketLabels';
import { useDict } from '@/utils/dict';

type TicketKindAction = 'formal' | 'simple';

const bizCategoryTopicMap = WATER_BIZ_CATEGORY_TOPIC_MAP;
const bizCategoryOptions = WATER_BIZ_CATEGORY_OPTIONS;

const props = withDefaults(
  defineProps<{
    phoneNumber?: string;
    callId?: string;
    numberLocation?: string;
    callStatusText?: string;
    durationText?: string;
    incoming?: boolean;
    active?: boolean;
    customerId?: string | number;
    customerView?: boolean;
  }>(),
  {
    phoneNumber: '',
    callId: '',
    numberLocation: '',
    callStatusText: '来电中',
    durationText: '',
    incoming: false,
    active: false,
    customerId: '',
    customerView: false
  }
);

const emit = defineEmits<{ saved: []; closed: [] }>();

const booting = ref(false);
const phone = ref('');
const previewPhone = ref('');
const customerName = ref('');
const customer = ref<CustomerVO>();
const callDetailVisible = ref(false);
const callDetailSessionId = ref<string | number>();
const callDetailBusinessCallId = ref('');
const customerTemplates = ref<FormTemplate[]>([]);
const ticketTemplates = ref<FormTemplate[]>([]);
const customerTemplateId = ref<string | number>();
const ticketTemplateId = ref<string | number>();
const customerFormData = reactive<Record<string, any>>({});
const ticketFormData = reactive<Record<string, any>>({});
const savingCustomer = ref(false);
const savingTicket = ref(false);
const generatingTicketDraft = ref(false);
const summarizingCustomer = ref(false);
const waterPanelRef = ref<InstanceType<typeof WaterAccountPanel>>();
const linkedAccountNo = ref('');
const linkedProfile = ref<WaterAccountProfile>();
const linkedOutage = ref<WaterOutageResult | null>();
const bindingTicketAccount = ref(false);
const willCreateTicket = ref(false);
/** 咨询/简易：统一策略是否自动回访（供水热线 → 业务配置） */
const simpleAutoCallbackEnabled = ref(false);
/** 发单时间 */
const ticketDispatchAt = ref('');
const formatDispatchNow = () => {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
};
const ensureDispatchAt = () => {
  if (!ticketDispatchAt.value) ticketDispatchAt.value = formatDispatchNow();
};
const suggestedDeptCode = ref<string>();
const suggestedDeptName = ref('');
const aiDeptSuggestion = ref<WaterDeptSuggestion | null>(null);
/** draft=草稿 / suggest=现场建议 */
const aiDeptSource = ref<'draft' | 'suggest' | null>(null);
/** none=未建议, pending=已建议待确认, accepted=已采纳, modified=坐席改选 */
const deptReviewState = ref<'none' | 'pending' | 'accepted' | 'modified'>('none');
/** 系统部门扁平列表（转办下拉用系统树；管网管理部提交时推二级） */
const systemDepartments = ref<DeptVO[]>([]);
const suggestingDept = ref(false);
const deptReviewHint = computed(() => {
  if (deptReviewState.value === 'pending') return '请确认或改选';
  if (deptReviewState.value === 'accepted') return '已确认';
  if (deptReviewState.value === 'modified') return '已改选';
  return '';
});
const deptReviewClass = computed(() => ({
  'is-pending': deptReviewState.value === 'pending',
  'is-accepted': deptReviewState.value === 'accepted',
  'is-modified': deptReviewState.value === 'modified'
}));
const handoff = ref<WaterCallHandoffContext | null>(null);
const urgencyLevels = ref<TicketUrgencyLevelVO[]>([]);
const intake = reactive({
  callSource: 'USER',
  sourceRefNo: '',
  callReason: '',
  bizCategory: '',
  bizTopic: '',
  region: '',
  address: '',
  communityName: '',
  urgencyLevelId: undefined as string | number | undefined
});
const DISTRICT_FALLBACK = ['城东区', '城西区', '城北区', '城南新区', '经开区', '海湖新区', '生物园区', '装备园区', '多巴', '其他'];
const { water_district } = toRefs(useDict('water_district'));
const regionOptions = computed(() => {
  const list = water_district.value || [];
  if (!list.length) return DISTRICT_FALLBACK;
  return list.map((d: DictDataOption) => d.label);
});
const collectNodes = reactive<Record<string, string>>({});
const bizTopicOptions = computed(() => bizCategoryTopicMap[intake.bizCategory as keyof typeof bizCategoryTopicMap] || []);
const collectSchema = computed(() => getCollectSchema(intake.bizCategory, intake.bizTopic));
/** 主表单已有：问题描述/联系人/电话/地址，采集区不再重复渲染 */
const isMainFormCollectField = (label: string) =>
  /^(问题描述|来电原因|联系人|联系方式|联系电话)$/.test(label) || /^地址$/.test(label);
const visibleCollectFields = computed(() => collectSchema.value.fields.filter((label) => !isMainFormCollectField(label)));
const missingCollectLabels = computed(() =>
  missingCollectFields(intake.bizCategory, intake.bizTopic, collectNodes, intake.callReason)
);
const syncCollectNodeKeys = () => {
  const next = new Set(collectSchema.value.fields);
  Object.keys(collectNodes).forEach((key) => {
    if (!next.has(key)) delete collectNodes[key];
  });
  next.forEach((label) => {
    if (collectNodes[label] == null) collectNodes[label] = '';
  });
  collectSchema.value.fields.forEach((label) => {
    if (/联系人/.test(label) && customerName.value) collectNodes[label] = customerName.value;
    if (/联系方式|联系电话/.test(label) && phone.value) collectNodes[label] = phone.value;
    if (/^地址/.test(label) && intake.address) collectNodes[label] = intake.address;
    if (/问题描述|来电原因/.test(label) && intake.callReason) collectNodes[label] = intake.callReason;
    // 窗口业务等主题必采「办理内容/咨询内容」时，有问题描述则自动带入，避免无表单项却拦办结
    if (/^(办理内容|咨询内容|查询内容)$/.test(label) && !String(collectNodes[label] || '').trim() && intake.callReason) {
      collectNodes[label] = intake.callReason;
    }
  });
};
const displayAccountNo = computed(() => linkedAccountNo.value || handoff.value?.accountNo || '');
const specialRuleText = computed(() =>
  specialRuleTip({
    category: intake.bizCategory,
    topic: intake.bizTopic,
    hasOutage: linkedOutage.value?.hasOutage === true
  })
);
const suggestedKind = computed(() => defaultTicketKindByCategory(intake.bizCategory));
const suggestedKindLabel = computed(() => {
  if (!willCreateTicket.value) return '仅登记 / 可不建单';
  if (suggestedKind.value === 'simple') return '建议简易办结';
  return '建议创建工单并推二级';
});
const outageHint = computed(() =>
  linkedOutage.value?.hasOutage
    ? '当前户号存在停水通知：若属“有通知无水”咨询，可直接办结，不必推二级工单。'
    : ''
);
const waterUrgencyLevels = computed(() => {
  const preferred = ['紧急', '非常紧急'];
  const matched = preferred
    .map((name) => urgencyLevels.value.find((item) => item.levelName === name || item.levelName.includes(name)))
    .filter(Boolean) as TicketUrgencyLevelVO[];
  if (matched.length) {
    const seen = new Set<string>();
    return matched.filter((item) => {
      const key = String(item.id);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }
  return urgencyLevels.value.filter((item) => ['URGENT', 'CRITICAL'].includes(String(item.levelCode || '').toUpperCase()));
});
const findUrgencyByName = (...names: string[]) =>
  waterUrgencyLevels.value.find((item) => names.some((name) => item.levelName.includes(name))) ||
  urgencyLevels.value.find((item) => names.some((name) => item.levelName.includes(name)));
const applySourceUrgency = () => {
  // 12345 / 媒体 / 市政府等：默认非常紧急；普通来源默认紧急
  if (isPriorityCallSource(intake.callSource)) {
    const level = findUrgencyByName('非常紧急', '特急') || findUrgencyByName('紧急');
    if (level) intake.urgencyLevelId = level.id;
    return;
  }
  if (!intake.urgencyLevelId) {
    const level = findUrgencyByName('紧急') || waterUrgencyLevels.value[0];
    if (level) intake.urgencyLevelId = level.id;
  }
};
watch(
  () => [suggestedKind.value, linkedOutage.value?.hasOutage] as const,
  ([kind, hasOutage]) => {
    // 默认不创建工单；简易/停水场景保持关闭，正式工单也不自动勾选
    if (kind === 'simple' || hasOutage) {
      willCreateTicket.value = false;
    }
  }
);
watch(willCreateTicket, (on) => {
  if (on) ensureDispatchAt();
});

const resetIntake = () => {
  willCreateTicket.value = false;
  ticketDispatchAt.value = formatDispatchNow();
  intake.callSource = defaultCallSourceValue();
  intake.sourceRefNo = '';
  intake.callReason = '';
  intake.bizCategory = '';
  intake.bizTopic = '';
  intake.region = '';
  intake.address = '';
  intake.communityName = '';
  intake.urgencyLevelId = undefined;
  Object.keys(collectNodes).forEach((key) => delete collectNodes[key]);
};

/** 提交成功后清空工单表单，防止同通电话误再次提交；保留来电人/户号/地址等身份信息 */
const clearTicketFormAfterSubmit = () => {
  willCreateTicket.value = false;
  ticketDispatchAt.value = formatDispatchNow();
  intake.sourceRefNo = '';
  intake.callReason = '';
  intake.bizCategory = '';
  intake.bizTopic = '';
  intake.urgencyLevelId = undefined;
  suggestedDeptCode.value = undefined;
  suggestedDeptName.value = '';
  aiDeptSuggestion.value = null;
  deptReviewState.value = 'none';
  Object.keys(collectNodes).forEach((key) => delete collectNodes[key]);
  delete ticketFormData.issueDescription;
  delete ticketFormData['问题描述'];
  delete ticketFormData.description;
  delete ticketFormData['受理内容'];
  delete ticketFormData.suggestedDeptCode;
  delete ticketFormData.suggestedDeptName;
};
const onBizCategoryChange = () => {
  if (intake.bizTopic && !bizTopicOptions.value.includes(intake.bizTopic)) {
    intake.bizTopic = '';
  }
  syncCollectNodeKeys();
  void maybeRefreshDeptSuggestion();
};
const onBizTopicChange = () => {
  syncCollectNodeKeys();
  void maybeRefreshDeptSuggestion();
};
const loadUrgencyLevels = async () => {
  try {
    const response = await listTicketUrgencyLevels();
    urgencyLevels.value = response.data || [];
  } catch {
    urgencyLevels.value = [];
  }
};

let deptSuggestTimer: ReturnType<typeof setTimeout> | undefined;
const maybeRefreshDeptSuggestion = () => {
  // 已有智能体草稿转办建议时，不自动覆盖，避免和草稿表结果打架；需改再手动点「智能体建议」
  if (aiDeptSource.value === 'draft' && aiDeptSuggestion.value) return;
  if (!intake.bizCategory && !intake.callReason) return;
  if (deptSuggestTimer) clearTimeout(deptSuggestTimer);
  deptSuggestTimer = setTimeout(() => {
    void applyAiDeptSuggestion();
  }, 450);
};
const applyIntakeBizFields = (category?: string, topic?: string) => {
  if (category) {
    intake.bizCategory = resolveWaterBizCategory(category);
  }
  if (topic) {
    intake.bizTopic = resolveWaterBizTopic(topic);
  }
  // 二级不属于当前一级时清空，避免下拉仍挂着编码
  if (intake.bizTopic && !bizTopicOptions.value.includes(intake.bizTopic)) {
    const resolved = resolveWaterBizTopic(intake.bizTopic);
    intake.bizTopic = bizTopicOptions.value.includes(resolved) ? resolved : '';
  }
  syncCollectNodeKeys();
};
const applyHandoffToIntake = (ctx: WaterCallHandoffContext) => {
  if (ctx.callSource) intake.callSource = resolveCallSourceValue(ctx.callSource);
  if (ctx.sourceRefNo) intake.sourceRefNo = ctx.sourceRefNo;
  applyIntakeBizFields(ctx.suggestedBizCategory, ctx.suggestedBizTopic);
  if (ctx.summary && !intake.callReason) intake.callReason = ctx.summary;
  applySourceUrgency();
  if (ctx.suggestedUrgency) {
    const level = findUrgencyByName(ctx.suggestedUrgency);
    if (level) intake.urgencyLevelId = level.id;
  }
  if (ctx.accountNo && !linkedAccountNo.value) linkedAccountNo.value = ctx.accountNo;
  if (ctx.suggestedDeptCode) {
    applyDeptSelection(ctx.suggestedDeptCode, ctx.suggestedDeptName);
    aiDeptSuggestion.value = {
      deptCode: ctx.suggestedDeptCode,
      deptName: ctx.suggestedDeptName || ctx.suggestedDeptCode,
      reason: ctx.draftId ? '来自智能体工单草稿（转人工已生成）' : '来自转人工交接建议'
    };
    aiDeptSource.value = 'draft';
    deptReviewState.value = 'pending';
  }
};
const loadHandoff = async () => {
  if (!props.callId || props.customerView) {
    handoff.value = null;
    return;
  }
  try {
    const ctx = await getWaterCallHandoff(props.callId, phone.value || props.phoneNumber);
    handoff.value = ctx;
    applyHandoffToIntake(ctx);
  } catch {
    handoff.value = null;
  }
};
type DeptSelectNode = { value: string; label: string; children?: DeptSelectNode[] };
const mapDeptSelectTree = (nodes: DeptVO[]): DeptSelectNode[] =>
  (nodes || [])
    .filter((node) => String(node.status ?? '0') === '0')
    .map((node) => {
      const children = mapDeptSelectTree(node.children || []);
      return {
        value: String(node.deptId),
        label: node.deptName,
        children: children.length ? children : undefined
      };
    });
const departmentTree = computed(() => mapDeptSelectTree(handleTree<DeptVO>(systemDepartments.value, 'deptId')));
/** 认户后立刻把户号落到客户主表，避免只写内存表单、列表仍空 */
const persistLinkedAccountNo = async (accountNo: string) => {
  const normalized = String(accountNo || '').trim();
  if (!normalized) return;
  try {
    if (customer.value?.id) {
      await updateCustomer(customer.value.id, {
        customerName: customerName.value || undefined,
        accountNo: normalized,
        sourceCallId: props.callId || customer.value.sourceCallId,
        templateId: customerTemplateId.value,
        formData: { ...customerFormData }
      });
      customer.value = {
        ...customer.value,
        accountNo: normalized,
        formData: { ...customerFormData }
      };
      return;
    }
    if (phone.value.trim()) {
      await ensureCustomerSaved();
    }
  } catch {
    // 认户 UI 已成功；落库失败不打断受理，保存/建单时还会再写一次
  }
};

const onWaterLinked = (payload: { accountNo: string; profile?: WaterAccountProfile; outage?: WaterOutageResult | null }) => {
  linkedAccountNo.value = payload.accountNo || '';
  linkedProfile.value = payload.profile;
  linkedOutage.value = payload.outage || null;
  if (payload.profile?.accountName && !customerName.value.trim()) {
    customerName.value = payload.profile.accountName;
  }
  if (payload.accountNo) {
    ticketFormData['accountNo'] = payload.accountNo;
    ticketFormData['户号'] = payload.accountNo;
    customerFormData['accountNo'] = payload.accountNo;
    customerFormData['户号'] = payload.accountNo;
    void persistLinkedAccountNo(payload.accountNo);
  }
  if (payload.profile?.address) {
    ticketFormData['address'] = payload.profile.address;
    ticketFormData['地址'] = payload.profile.address;
    if (!intake.address) intake.address = payload.profile.address;
  }
  if (payload.profile?.region && !intake.region) {
    intake.region = payload.profile.region;
  }
};
/** 工单侧补录户号：同步认户条并拉取档案 */
const bindTicketAccount = async (accountNoInput?: string) => {
  const accountNo = String(accountNoInput || linkedAccountNo.value || '').trim();
  if (!accountNo) {
    ElMessage.warning('请先填写户号');
    return;
  }
  linkedAccountNo.value = accountNo;
  bindingTicketAccount.value = true;
  try {
    if (waterPanelRef.value?.bindByAccount) {
      await waterPanelRef.value.bindByAccount(accountNo);
    } else {
      ticketFormData['accountNo'] = accountNo;
      ticketFormData['户号'] = accountNo;
      ElMessage.success(`已记下户号 ${accountNo}`);
    }
  } catch (error: any) {
    ElMessage.error(error?.message || '关联户号失败');
  } finally {
    bindingTicketAccount.value = false;
  }
};

/** 对话里点「带入户号」 */
const onApplyAccountFromDialogue = (accountNo: string) => {
  void bindTicketAccount(accountNo);
};
const findSystemDept = (code?: string, name?: string) => {
  if (code) {
    const byId = systemDepartments.value.find((item) => String(item.deptId) === String(code));
    if (byId) return byId;
  }
  const label = String(name || '').trim();
  if (!label) return undefined;
  return systemDepartments.value.find((item) => String(item.deptName || '').trim() === label);
};
const applyDeptSelection = (code?: string, name?: string) => {
  if (!code && !name) {
    suggestedDeptCode.value = undefined;
    suggestedDeptName.value = '';
    return;
  }
  const hit = findSystemDept(code, name);
  const resolvedCode = hit ? String(hit.deptId) : code ? String(code) : undefined;
  if (!resolvedCode) {
    suggestedDeptCode.value = undefined;
    suggestedDeptName.value = '';
    return;
  }
  suggestedDeptCode.value = resolvedCode;
  suggestedDeptName.value = hit?.deptName || name || '';
  ticketFormData['suggestedDeptCode'] = resolvedCode;
  ticketFormData['suggestedDeptName'] = suggestedDeptName.value;
  ticketFormData['转办部门'] = suggestedDeptName.value;
};

const onDeptChange = (code: string) => {
  markAgentEdited('dept');
  applyDeptSelection(code);
  if (!code) {
    deptReviewState.value = aiDeptSuggestion.value ? 'pending' : 'none';
    return;
  }
  if (aiDeptSuggestion.value && code === aiDeptSuggestion.value.deptCode) {
    deptReviewState.value = 'accepted';
    return;
  }
  deptReviewState.value = aiDeptSuggestion.value ? 'modified' : 'accepted';
};

const acceptAiDeptSuggestion = () => {
  if (!aiDeptSuggestion.value) return;
  markAgentEdited('dept');
  applyDeptSelection(aiDeptSuggestion.value.deptCode, aiDeptSuggestion.value.deptName);
  deptReviewState.value = 'accepted';
};

const applyAiDeptSuggestion = async (formData?: Record<string, unknown>, options?: { autoAccept?: boolean }) => {
  suggestingDept.value = true;
  try {
    if (!systemDepartments.value.length) {
      await loadSystemDepartments();
    }
    const payload = {
      ...(formData || { ...ticketFormData }),
      bizCategory: intake.bizCategory,
      bizTopic: intake.bizTopic,
      summary: intake.callReason || handoff.value?.summary,
      issueDescription: intake.callReason,
      callReason: intake.callReason,
      accountNo: linkedAccountNo.value || handoff.value?.accountNo,
      address: intake.address || linkedProfile.value?.address,
      district: intake.region || linkedProfile.value?.region
    };
    // 重新建议时，不把当前坐席已选部门当作“已有建议”，避免推荐被锁死
    delete (payload as Record<string, unknown>).suggestedDeptCode;
    delete (payload as Record<string, unknown>).suggestedDeptName;
    delete (payload as Record<string, unknown>).assignDeptCode;
    delete (payload as Record<string, unknown>).assignDeptName;
    delete (payload as Record<string, unknown>)['转办部门'];

    // 优先用工单转派同一套样本推荐，避免和「改部门」结果不一致
    if (ticketTemplateId.value && (intake.bizTopic || intake.callReason)) {
      try {
        const preview = (
          await previewTicketRouting({
            templateId: ticketTemplateId.value,
            category: intake.bizCategory,
            topic: intake.bizTopic,
            region: intake.region || linkedProfile.value?.region,
            text: intake.callReason || handoff.value?.summary
          })
        ).data;
        if (preview?.systemDeptId && preview?.deptName) {
          aiDeptSuggestion.value = {
            deptCode: String(preview.systemDeptId),
            deptName: preview.deptName,
            reason: preview.reason || '与工单转派推荐一致'
          };
          applyDeptSelection(String(preview.systemDeptId), preview.deptName);
          aiDeptSource.value = 'suggest';
          deptReviewState.value = options?.autoAccept ? 'accepted' : 'pending';
          return;
        }
      } catch {
        // 推荐服务不可用时再走本地/水务规则兜底
      }
    }

    // 兜底：水务接口或本地主题规则
    const suggestion = await suggestWaterDepartmentRemote(payload, []);
    if (!suggestion) {
      aiDeptSuggestion.value = null;
      deptReviewState.value = suggestedDeptCode.value ? 'modified' : 'none';
      return;
    }
    const mapped = findSystemDept(undefined, suggestion.deptName);
    if (!mapped) {
      aiDeptSuggestion.value = {
        ...suggestion,
        reason: `${suggestion.reason || '建议部门'}（系统树未找到「${suggestion.deptName}」，请手动选择）`
      };
      deptReviewState.value = suggestedDeptCode.value ? 'modified' : 'none';
      return;
    }
    aiDeptSuggestion.value = {
      deptCode: String(mapped.deptId),
      deptName: mapped.deptName,
      reason: suggestion.reason || '智能体转办建议'
    };
    applyDeptSelection(String(mapped.deptId), mapped.deptName);
    aiDeptSource.value = 'suggest';
    deptReviewState.value = options?.autoAccept ? 'accepted' : 'pending';
  } finally {
    suggestingDept.value = false;
  }
};

const loadSystemDepartments = async () => {
  try {
    const res = await listDept();
    systemDepartments.value = Array.isArray(res.data) ? res.data : [];
  } catch {
    systemDepartments.value = [];
  }
};
const assistEnabled = ref(false);
const ticketSectionExpanded = ref(true);
/** 默认收起查阅记录，把高度留给上方业务受理 */
const historyOpen = ref(false);
const historyTab = ref('calls');
const callRecords = ref<CallRecordVO[]>([]);
const tickets = ref<TicketVO[]>([]);
const userSearchQuery = reactive({
  phone: '',
  accountName: '',
  accountNo: '',
  address: ''
});
const userSearchRows = ref<WaterAccountSearchRow[]>([]);
const userSearchLoading = ref(false);
const callHistoryLoading = ref(false);
const ticketHistoryLoading = ref(false);
const callPageNum = ref(1);
const callPageSize = ref(5);
const callTotal = ref(0);
const ticketPageNum = ref(1);
const ticketPageSize = ref(5);
const ticketTotal = ref(0);
const editingName = ref(false);
const nameInputRef = ref<InputInstance>();

const selectedCustomerTemplate = computed(() => customerTemplates.value.find((item) => String(item.id) === String(customerTemplateId.value)));
const selectedTicketTemplate = computed(() => ticketTemplates.value.find((item) => String(item.id) === String(ticketTemplateId.value)));
/** 弹屏「工单来源」只展示受理模板自定义字段里的选项，不另起一套 */
const findCallSourceField = () => {
  const fields = selectedTicketTemplate.value?.fields || [];
  return fields.find((field) => {
    if (field.enabled === false) return false;
    const code = String(field.fieldCode || '').trim();
    const name = String(field.fieldName || '').trim();
    return code === 'callSource' || code === 'sourceChannel' || name === '工单来源' || name.endsWith('来源');
  });
};
const callSourceOptions = computed(() => {
  const field = findCallSourceField();
  return (field?.options || [])
    .map((item: any) => ({
      label: String(item?.label ?? item?.optionLabel ?? '').trim(),
      value: String(item?.value ?? item?.optionValue ?? '').trim()
    }))
    .filter((item) => item.value);
});
const defaultCallSourceValue = () => callSourceOptions.value[0]?.value || '';
/** 智能体/系统码（USER）对齐模板选项（user / 用户），避免下拉露出英文 */
const resolveCallSourceValue = (raw?: string) => {
  const text = String(raw || '').trim();
  if (!text) return defaultCallSourceValue();
  const opts = callSourceOptions.value;
  const exact = opts.find((o) => o.value === text || o.label === text);
  if (exact) return exact.value;
  const lower = text.toLowerCase();
  const ci = opts.find((o) => o.value.toLowerCase() === lower || o.label.toLowerCase() === lower);
  if (ci) return ci.value;
  if (/^(USER|用户|用户来电)$/i.test(text)) {
    const user = opts.find(
      (o) => /^(user|用户)$/i.test(o.value) || /用户/.test(o.label)
    );
    if (user) return user.value;
  }
  return text;
};
const isDefaultUserCallSource = (value?: string) => {
  const raw = String(value || '').trim();
  if (!raw) return true;
  return /^(USER|user|用户)$/i.test(raw);
};
/** 客户条只展示中文：优先模板选项 label，避免露出 internalStaff 等英文码 */
const callSourceDisplay = computed(() => {
  const raw = String(intake.callSource || '').trim();
  if (!raw || isDefaultUserCallSource(raw)) return '';
  const opt = callSourceOptions.value.find(
    (item) => item.value === raw || item.value.toLowerCase() === raw.toLowerCase() || item.label === raw
  );
  if (opt?.label) return opt.label;
  const labeled = formatCallSource(raw);
  return labeled === raw && /^[A-Za-z][A-Za-z0-9_]*$/.test(raw) ? '' : labeled;
});
const isPriorityCallSource = (value?: string) =>
  /GOV_12345|MEDIA|12345|媒体|市政|政府|MUNICIPAL|GOVERNMENT/i.test(String(value || '').trim());
/** 写入主表/列表筛选用：优先来源尽量带中文可检索文案 */
const resolvePersistCallSource = (raw?: string) => {
  const text = String(raw || '').trim();
  if (!text) return '';
  const opt = callSourceOptions.value.find(
    (item) => item.value === text || item.value.toLowerCase() === text.toLowerCase() || item.label === text
  );
  if (opt && isPriorityCallSource(opt.label) && !isPriorityCallSource(opt.value)) {
    return opt.label;
  }
  if (opt && isPriorityCallSource(opt.label)) return opt.label;
  return text;
};
const avatarText = computed(() => (customerName.value || customer.value?.customerName || phone.value || '客').slice(0, 1));
const effectiveCallId = computed(() => props.callId || '');
const canShowAssistPanel = computed(() => Boolean(effectiveCallId.value) && !props.customerView);
const showAssist = computed(() => canShowAssistPanel.value && assistEnabled.value);
const isIdlePreview = computed(() => !props.customerView && !props.callId && !props.phoneNumber?.trim() && !phone.value);
const callStatusText = computed(() => {
  if (props.callId || props.active || props.incoming) return props.callStatusText;
  if (phone.value) return '号码预览';
  return props.callStatusText || '待接听 / 预览';
});
const numberLocationText = computed(() => props.numberLocation || '');
const durationText = computed(() => props.durationText || '');
const callTone = computed(() => (props.incoming ? 'incoming' : props.active ? 'active' : 'idle'));

const applyPreviewPhone = () => {
  const next = previewPhone.value.trim();
  if (!next) {
    ElMessage.warning('请输入要预览的号码');
    return;
  }
  phone.value = next;
  previewPhone.value = next;
  void bootstrapFromPhone(next);
};

const selectedUrgency = computed(() =>
  urgencyLevels.value.find((item) => String(item.id) === String(intake.urgencyLevelId))
);
const isCriticalUrgency = computed(() => {
  const name = selectedUrgency.value?.levelName || '';
  const weight = Number(selectedUrgency.value?.priorityWeight || 0);
  return name.includes('非常紧急') || name.includes('特急') || weight >= 80;
});
watch(
  waterUrgencyLevels,
  (levels) => {
    if (!levels.length) return;
    const stillValid = levels.some((item) => String(item.id) === String(intake.urgencyLevelId));
    if (!stillValid) {
      const preferred = isPriorityCallSource(intake.callSource)
        ? findUrgencyByName('非常紧急') || levels[levels.length - 1]
        : findUrgencyByName('紧急') || levels[0];
      if (preferred) intake.urgencyLevelId = preferred.id;
    }
  },
  { immediate: true }
);
const assignmentLabel = computed(() => {
  if (customer.value?.agentName) return `坐席 ${customer.value.agentName}`;
  if (customer.value?.agentId) return `坐席 #${customer.value.agentId}`;
  if (customer.value?.assignmentId || customer.value?.skillGroupId) return '已分配';
  return customer.value?.id ? '未分配' : '未建档';
});
const assignmentTone = computed(() => {
  if (customer.value?.agentId || customer.value?.assignmentId || customer.value?.skillGroupId) return 'success';
  return customer.value?.id ? 'warning' : 'info';
});
const heroChips = computed(() => {
  const chips: string[] = [];
  if (customer.value?.sourceChannel) chips.push(`来源 ${customer.value.sourceChannel}`);
  if (customer.value?.assignmentSource) chips.push(`分配 ${customer.value.assignmentSource}`);
  const tags = String(customer.value?.tags || '')
    .split(/[,，;；\s]+/)
    .map((item) => item.trim())
    .filter(Boolean);
  chips.push(...tags.slice(0, 4));
  if (!customer.value?.id) chips.unshift('新客户');
  return chips;
});

const startEditName = async () => {
  editingName.value = true;
  await nextTick();
  nameInputRef.value?.focus();
};

const formatShortTime = (time?: string) => {
  if (!time) return '';
  return time.replace('T', ' ').slice(0, 16);
};

const copyPhone = async () => {
  const value = phone.value.trim();
  if (!value) return;
  try {
    await navigator.clipboard.writeText(value);
    ElMessage.success('号码已复制');
  } catch {
    ElMessage.warning('复制失败，请手动选择号码');
  }
};

const jumpHistory = async (tab: 'calls' | 'tickets' | 'water' | 'users') => {
  historyTab.value = tab === 'water' ? 'water' : tab;
  historyOpen.value = true;
  if (tab === 'users' || tab === 'water') {
    seedUserSearchFromContext();
    if (tab === 'users') await searchWaterUsers();
  }
  await nextTick();
};

const seedUserSearchFromContext = () => {
  if (!userSearchQuery.phone && phone.value) userSearchQuery.phone = phone.value;
  if (!userSearchQuery.accountNo && linkedAccountNo.value) userSearchQuery.accountNo = linkedAccountNo.value;
  if (!userSearchQuery.accountName && customerName.value) userSearchQuery.accountName = customerName.value;
};

const searchWaterUsers = async () => {
  userSearchLoading.value = true;
  try {
    userSearchRows.value = await searchWaterAccounts({ ...userSearchQuery });
  } catch (error: any) {
    userSearchRows.value = [];
    ElMessage.error(error?.message || '用户信息查询失败');
  } finally {
    userSearchLoading.value = false;
  }
};

const resetUserSearch = () => {
  userSearchQuery.phone = '';
  userSearchQuery.accountName = '';
  userSearchQuery.accountNo = '';
  userSearchQuery.address = '';
  userSearchRows.value = [];
};

const bindSearchedAccount = async (row: WaterAccountSearchRow) => {
  if (!row?.accountNo) return;
  linkedAccountNo.value = row.accountNo;
  if (row.accountName && !customerName.value.trim()) customerName.value = row.accountName;
  if (row.address && !intake.address) intake.address = row.address;
  if (row.region && !intake.region) intake.region = row.region;
  bindingTicketAccount.value = true;
  try {
    if (waterPanelRef.value?.bindByAccount) {
      await waterPanelRef.value.bindByAccount(row.accountNo);
    } else {
      ticketFormData['accountNo'] = row.accountNo;
      ticketFormData['户号'] = row.accountNo;
      if (row.address) {
        ticketFormData['address'] = row.address;
        ticketFormData['地址'] = row.address;
      }
      ElMessage.success(`已关联户号 ${row.accountNo}`);
    }
  } catch (error: any) {
    ElMessage.error(error?.message || '关联失败');
  } finally {
    bindingTicketAccount.value = false;
  }
};

const onUserSearchRowClick = (row: WaterAccountSearchRow) => {
  void bindSearchedAccount(row);
};

const onHistoryTabChange = (name: string | number) => {
  if (String(name) === 'users') {
    seedUserSearchFromContext();
    if (!userSearchRows.value.length) void searchWaterUsers();
  }
};

/** 把受理区取值映射到当前工单模板 fieldCode，仅保留模板内字段 */
const buildTicketTemplateFormData = (values: {
  accountNo?: string;
  contactName?: string;
  contactPhone?: string;
  callSource?: string;
  bizCategory?: string;
  bizTopic?: string;
  district?: string;
  address?: string;
  communityName?: string;
  issueDescription?: string;
}) => {
  const template = selectedTicketTemplate.value;
  const data: Record<string, any> = {};
  const fields = (template?.fields || []).filter((f) => f.enabled !== false);
  const byName = new Map(fields.map((f) => [String(f.fieldName || '').trim(), f]));
  const byCode = new Map(fields.map((f) => [f.fieldCode, f]));
  // 模板字段选项在前端是 label/value；兼容后端 optionLabel/optionValue
  const optLabel = (o: any) => String(o?.label ?? o?.optionLabel ?? '').trim();
  const optValue = (o: any) => String(o?.value ?? o?.optionValue ?? '').trim();
  const categoryFallback: Record<string, string> = {
    业务咨询: 'consult',
    业务投诉: 'complaint',
    业务报修: 'repair',
    信息反馈: 'feedback'
  };
  const topicFallback: Record<string, string> = {
    供水政策法规咨询: 'waterSupplyPolicyRegulationConsultation',
    停水信息查询: 'waterOutageInfoConsultation',
    停水信息咨询: 'waterOutageInfoConsultation',
    号码查询: 'numberInquiry',
    窗口业务咨询: 'serviceCounterConsultation',
    缴费信息查询: 'paymentInfoInquiry',
    水质咨询: 'waterQualityConsultation',
    其他咨询: 'otherConsultation'
  };
  const districtFallback: Record<string, string> = {
    城东区: 'eastDistrict',
    东区: 'eastDistrict',
    城西区: 'westDistrict',
    西区: 'westDistrict',
    城北区: 'northDistrict',
    北区: 'northDistrict',
    城南新区: 'southNewDistrict',
    海湖新区: 'haihuNewDistrict',
    经开区: 'economicDevelopmentZone',
    生物园区: 'biotechPark',
    多巴: 'duoba',
    其他: 'other'
  };
  const resolveSelectValue = (field: (typeof fields)[number], text: string) => {
    const raw = String(text || '').trim();
    if (!raw) return undefined;
    const name = String(field.fieldName || '');
    const opts = field.options || [];
    if (opts.length) {
      const exact = opts.find((o) => optValue(o) === raw || optLabel(o) === raw);
      if (exact) return optValue(exact);
      const compact = raw.replace(/^城/, '');
      const fuzzy = opts.find((o) => {
        const label = optLabel(o);
        return (label && raw.includes(label)) || (label && label.includes(compact));
      });
      if (fuzzy) return optValue(fuzzy);
    }
    if (name === '工单类别' || name === '工单类型') return categoryFallback[raw];
    if (name === '工单主题' || name === '业务主题') return topicFallback[raw];
    if (name === '所属区域') return districtFallback[raw];
    return opts.length ? undefined : raw;
  };
  // 先带上模板已有合法值
  for (const field of fields) {
    const existing = ticketFormData[field.fieldCode];
    if (existing === undefined || existing === null || String(existing).trim() === '') continue;
    if (['SELECT', 'RADIO', 'CHECKBOX', 'MULTI_SELECT'].includes(String(field.fieldType || ''))) {
      const resolved = resolveSelectValue(field, String(existing));
      if (resolved != null) data[field.fieldCode] = resolved;
    } else {
      data[field.fieldCode] = existing;
    }
  }
  const put = (names: string[], value?: string) => {
    let text = String(value || '').trim();
    if (!text) return;
    for (const name of names) {
      const field = byName.get(name) || byCode.get(name);
      if (!field) continue;
      if (['SELECT', 'RADIO'].includes(String(field.fieldType || ''))) {
        const resolved = resolveSelectValue(field, text);
        if (resolved != null) data[field.fieldCode] = resolved;
      } else {
        data[field.fieldCode] = text;
      }
      return;
    }
  };
  put(['户号', 'accountNo'], values.accountNo);
  put(['联系人', 'contactName'], values.contactName);
  put(['联系电话', '联系方式', 'callerNumber', 'contactPhone'], values.contactPhone);
  put(['工单来源', 'callSource'], values.callSource);
  put(['工单类别', '工单类型', 'bizCategory'], values.bizCategory);
  put(['工单主题', '业务主题', 'bizTopic'], values.bizTopic);
  put(['所属区域', 'district', 'region'], values.district);
  put(['联系地址', '地址', 'address'], values.address);
  put(['小区名称', 'communityName'], values.communityName);
  put(['问题描述', '来电原因', 'issueDescription', 'callReason'], values.issueDescription);
  return data;
};

const populateFormData = (target: Record<string, any>, template?: FormTemplate, source?: Record<string, unknown>) => {
  Object.keys(target).forEach((key) => delete target[key]);
  template?.fields.forEach((field) => {
    const existingValue = source?.[field.fieldCode];
    target[field.fieldCode] = existingValue ?? (field.fieldType === 'CHECKBOX' || field.fieldType === 'MULTI_SELECT' ? [] : field.defaultValue || '');
  });
};

/** AI 推荐问题描述：summary（图2总结）> formData 问题描述类字段 */
const pickAiIssueDescription = (draft?: {
  summary?: string;
  formData?: Record<string, unknown>;
}) => {
  const summary = String(draft?.summary || '').trim();
  if (summary) return summary;
  const data = draft?.formData || {};
  const keys = [
    'issueDescription',
    'callReason',
    'description',
    '问题描述',
    '来电原因',
    '受理内容'
  ];
  for (const key of keys) {
    const text = String(data[key] ?? '').trim();
    if (text) return text;
  }
  const template = selectedTicketTemplate.value;
  for (const field of template?.fields || []) {
    const name = String(field.fieldName || '');
    if (!/问题描述|来电原因|受理内容/.test(name)) continue;
    const text = String(data[field.fieldCode] ?? '').trim();
    if (text) return text;
  }
  return '';
};

const syncIssueDescriptionToTicketForm = (issue: string) => {
  const text = String(issue || '').trim();
  if (!text) return;
  const codes = ['issueDescription', 'callReason', 'description', '问题描述', '来电原因', '受理内容'];
  for (const code of codes) {
    if (code in ticketFormData && !String(ticketFormData[code] ?? '').trim()) {
      ticketFormData[code] = text;
    }
  }
  for (const field of selectedTicketTemplate.value?.fields || []) {
    const name = String(field.fieldName || '');
    if (!/问题描述|来电原因|受理内容/.test(name)) continue;
    if (!String(ticketFormData[field.fieldCode] ?? '').trim()) {
      ticketFormData[field.fieldCode] = text;
    }
  }
};

const formatDuration = (seconds?: number) => {
  const total = Math.max(0, Number(seconds || 0));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
};

const loadCallHistory = async () => {
  const number = phone.value.trim();
  if (!number) {
    callRecords.value = [];
    callTotal.value = 0;
    return;
  }
  callHistoryLoading.value = true;
  try {
    const response = await listCallRecords({ pageNum: callPageNum.value, pageSize: callPageSize.value, participantNumber: number });
    callRecords.value = response.rows || [];
    callTotal.value = Number(response.total || 0);
  } finally {
    callHistoryLoading.value = false;
  }
};

const openCallRecordDetail = (row: CallRecordVO) => {
  if (!row?.id) return;
  callDetailSessionId.value = row.id;
  callDetailBusinessCallId.value = String(row.businessCallId || '').trim();
  callDetailVisible.value = true;
};

const loadTicketHistory = async () => {
  const number = phone.value.trim();
  if (!number) {
    tickets.value = [];
    ticketTotal.value = 0;
    return;
  }
  ticketHistoryLoading.value = true;
  try {
    const response = await listTickets({ pageNum: ticketPageNum.value, pageSize: ticketPageSize.value, callerNumber: number });
    tickets.value = response.rows || [];
    ticketTotal.value = Number(response.total || 0);
  } finally {
    ticketHistoryLoading.value = false;
  }
};

const loadHistory = async () => {
  await Promise.all([loadCallHistory(), loadTicketHistory()]);
};

const handleCallPageSizeChange = () => {
  callPageNum.value = 1;
  void loadCallHistory();
};

const handleTicketPageSizeChange = () => {
  ticketPageNum.value = 1;
  void loadTicketHistory();
};

const bootstrapFromPhone = async (overridePhone?: string) => {
  booting.value = true;
  try {
    if (overridePhone != null) {
      phone.value = overridePhone.trim();
    } else if (props.phoneNumber?.trim()) {
      phone.value = props.phoneNumber.trim();
    }
    customerName.value = '';
    assistEnabled.value = false;
    customer.value = undefined;
    ticketSectionExpanded.value = true;
    historyTab.value = 'calls';
    callPageNum.value = 1;
    ticketPageNum.value = 1;
    const [customerTplRes, ticketTplRes, assistRes, visitPolicyRes] = await Promise.all([
      listFormTemplates('CUSTOMER'),
      listFormTemplates('TICKET'),
      props.callId && !props.customerView ? getAgentAssist(props.callId) : Promise.resolve(undefined),
      getWaterVisitPolicy().catch(() => undefined),
      loadSystemDepartments()
    ]);
    assistEnabled.value = Boolean(assistRes?.data?.assistEnabled);
    agentEditedFields.clear();
    autoFilled.value = false;
    autoFillClosed = false;
    appliedDraftKey = '';
    currentDraft.value = undefined;
    autoFillHint.value = props.callId ? '通话内容会自动补充到表单，请核对后提交' : '';
    simpleAutoCallbackEnabled.value = visitPolicyRes?.data?.simpleDefaultCallback === true;
    linkedAccountNo.value = '';
    linkedProfile.value = undefined;
    linkedOutage.value = null;
    suggestedDeptCode.value = undefined;
    suggestedDeptName.value = '';
    aiDeptSuggestion.value = null;
    deptReviewState.value = 'none';
    resetIntake();
    customerTemplates.value = customerTplRes.data || [];
    ticketTemplates.value = ticketTplRes.data || [];
    const enabledCustomer = customerTemplates.value.filter((item) => item.enabled);
    const enabledTicket = ticketTemplates.value.filter((item) => item.enabled);
    customerTemplateId.value = enabledCustomer.length === 1 ? enabledCustomer[0].id : undefined;
    const configuredIntakeId = visitPolicyRes?.data?.intakeTemplateId;
    const configuredIntake = enabledTicket.find((item) => String(item.id) === String(configuredIntakeId));
    ticketTemplateId.value = configuredIntake?.id ?? (enabledTicket.length === 1 ? enabledTicket[0].id : undefined);
    await Promise.all([loadHandoff(), loadUrgencyLevels()]);
    applySourceUrgency();

    if (props.customerId) {
      const matched = (await getCustomer(props.customerId)).data || undefined;
      customer.value = matched;
      if (matched) {
        phone.value = matched.primaryPhone || phone.value;
        customerName.value = matched.customerName || '';
        customerTemplateId.value = matched.templateId || customerTemplateId.value;
      }
    } else if (phone.value) {
      const matched = (await getCustomerByPhone(phone.value)).data || undefined;
      customer.value = matched;
      if (matched) {
        customerName.value = matched.customerName || '';
        customerTemplateId.value = matched.templateId || customerTemplateId.value;
      }
    }
    populateFormData(customerFormData, selectedCustomerTemplate.value, customer.value?.formData);
    populateFormData(ticketFormData, selectedTicketTemplate.value);
    await applyAutoDraft(assistRes?.data?.ticketDraft);
    await loadHistory();
  } finally {
    booting.value = false;
  }
};

const bootstrap = () => bootstrapFromPhone();

watch(selectedCustomerTemplate, (template) => {
  populateFormData(customerFormData, template, customer.value?.formData);
});

watch(
  callSourceOptions,
  (opts) => {
    if (!opts.length) return;
    if (!opts.some((item) => item.value === intake.callSource)) {
      intake.callSource = defaultCallSourceValue();
      applySourceUrgency();
    }
  },
  { immediate: true }
);
watch(selectedTicketTemplate, (template) => {
  populateFormData(ticketFormData, template);
});

watch(
  () => [intake.bizTopic, intake.callReason] as const,
  () => {
    if (intake.bizCategory || intake.bizTopic || intake.callReason) {
      maybeRefreshDeptSuggestion();
    }
  }
);

watch([() => props.customerId, () => props.phoneNumber, () => props.callId], () => void bootstrap());

onMounted(() => void bootstrap());

const ensureCustomerSaved = async () => {
  if (!phone.value.trim()) {
    ElMessage.warning('来电号码为空，无法保存客户');
    return undefined;
  }
  const accountNo =
    linkedAccountNo.value ||
    String(customerFormData.accountNo || customerFormData['户号'] || customerFormData.account_no || '').trim() ||
    undefined;
  if (customer.value?.id) {
    await updateCustomer(customer.value.id, {
      customerName: customerName.value || undefined,
      accountNo,
      sourceCallId: props.callId || customer.value.sourceCallId,
      templateId: customerTemplateId.value,
      formData: customerFormData
    });
    customer.value = {
      ...customer.value,
      customerName: customerName.value,
      accountNo,
      templateId: customerTemplateId.value,
      formData: { ...customerFormData }
    };
    return customer.value;
  }
  const created = await createCustomer({
    primaryPhone: phone.value,
    customerName: customerName.value || undefined,
    accountNo,
    templateId: customerTemplateId.value,
    sourceCallId: props.callId || undefined,
    formData: customerFormData
  });
  const matched = (await getCustomerByPhone(phone.value)).data || undefined;
  customer.value = matched || ({ id: created.data, primaryPhone: phone.value, customerName: customerName.value, createTime: '' } as CustomerVO);
  return customer.value;
};

const claimSavedCustomer = async (savedCustomer?: CustomerVO) => {
  if (!props.active || !props.callId || !savedCustomer?.id) return;
  await claimCustomerForCurrentAgent(savedCustomer.id, props.callId);
  customer.value = (await getCustomer(savedCustomer.id)).data;
};

const saveCustomerInfo = async () => {
  savingCustomer.value = true;
  try {
    const savedCustomer = await ensureCustomerSaved();
    await claimSavedCustomer(savedCustomer);
    ElMessage.success(customer.value?.id ? '客户信息已保存' : '客户已创建');
    await loadHistory();
    emit('saved');
  } finally {
    savingCustomer.value = false;
  }
};

const summarizeCustomerToField = async () => {
  if (!props.callId) return;
  summarizingCustomer.value = true;
  try {
    const savedCustomer = await ensureCustomerSaved();
    if (!savedCustomer?.id) return;
    const response = await summarizeAgentAssistCustomer(props.callId, savedCustomer.id);
    const result = response.data;
    customerTemplateId.value = result.templateId;
    await nextTick();
    customerFormData[result.fieldCode] = result.summary;
    customer.value = (await getCustomer(savedCustomer.id)).data;
    ElMessage.success('通话总结已写入客户资料');
    emit('saved');
  } finally {
    summarizingCustomer.value = false;
  }
};

const autoFillHint = ref('');
const autoFilled = ref(false);
const agentEditedFields = new Set<string>();
let applyingAutoFill = false;
let autoFillClosed = false;
let draftWriteTimer: ReturnType<typeof setTimeout> | undefined;
let appliedDraftKey = '';
const currentDraft = ref<AiTicketDraftVO>();

const draftFieldText = (draft: AiTicketDraftVO, names: string[]) => {
  const data = draft.formData || {};
  for (const name of names) {
    const direct = data[name];
    if (direct != null && String(direct).trim()) return String(direct).trim();
  }
  for (const field of selectedTicketTemplate.value?.fields || []) {
    if (!names.includes(String(field.fieldName || '')) && !names.includes(field.fieldCode)) continue;
    const value = data[field.fieldCode];
    if (value == null || String(value).trim() === '') continue;
    const raw = String(value).trim();
    const option = (field.options || []).find((item: any) => String(item?.value ?? item?.optionValue ?? '') === raw);
    return String(option?.label ?? option?.optionLabel ?? raw).trim();
  }
  return '';
};

const fillIfUntouched = (key: string, value: string, current: string, write: (next: string) => void) => {
  const text = String(value || '').trim();
  if (!text || agentEditedFields.has(key) || String(current || '').trim() === text) return false;
  applyingAutoFill = true;
  write(text);
  applyingAutoFill = false;
  return true;
};

const markAgentEdited = (key: string) => {
  if (applyingAutoFill || booting.value || autoFillClosed) return;
  agentEditedFields.add(key);
  scheduleDraftWriteback();
};

const scheduleDraftWriteback = () => {
  if (!currentDraft.value || autoFillClosed) return;
  if (draftWriteTimer) clearTimeout(draftWriteTimer);
  draftWriteTimer = setTimeout(() => void writeAgentEditsToDraft(), 800);
};

const writeAgentEditsToDraft = async () => {
  const draft = currentDraft.value;
  if (!draft?.id || !props.callId || autoFillClosed) return;
  if (!['PENDING_REVIEW', 'LOW_CONFIDENCE'].includes(String(draft.status || ''))) return;
  try {
    const formData = buildTicketTemplateFormData({
      accountNo: linkedAccountNo.value,
      contactName: customerName.value,
      contactPhone: phone.value,
      callSource: resolvePersistCallSource(intake.callSource) || intake.callSource,
      bizCategory: intake.bizCategory,
      bizTopic: intake.bizTopic,
      district: intake.region,
      address: intake.address,
      communityName: intake.communityName,
      issueDescription: intake.callReason
    });
    const saved = await updateAgentAssistTicketDraft(props.callId, draft.id, {
      version: draft.version,
      title: draft.title,
      summary: intake.callReason || draft.summary,
      formData
    });
    if (saved.data) currentDraft.value = saved.data;
  } catch {
    // 回写失败不影响坐席继续填写，下一次草稿更新仍按页面上的人工修改保留。
  }
};

const applyAutoDraft = async (draft?: AiTicketDraftVO | null) => {
  if (!draft || autoFillClosed || props.customerView) return;
  if (draft.status && !['PENDING_REVIEW', 'LOW_CONFIDENCE'].includes(draft.status)) return;
  if (currentDraft.value && Number(draft.version || 0) < Number(currentDraft.value.version || 0)) return;
  const draftKey = `${draft.id || ''}:${draft.version ?? ''}`;
  currentDraft.value = draft;
  if (draftKey === appliedDraftKey) return;
  appliedDraftKey = draftKey;
  if (draft.ticketTemplateId && String(draft.ticketTemplateId) !== String(ticketTemplateId.value || '')) {
    ticketTemplateId.value = draft.ticketTemplateId;
    await nextTick();
  }
  let filled = false;
  filled = fillIfUntouched('contactName', draftFieldText(draft, ['联系人', 'contactName']), customerName.value, (value) => {
    customerName.value = value;
  }) || filled;
  filled = fillIfUntouched('contactPhone', draftFieldText(draft, ['联系电话', '联系方式', 'contactPhone', 'callerNumber']), phone.value, (value) => {
    phone.value = value;
  }) || filled;
  filled = fillIfUntouched('region', draftFieldText(draft, ['所属区域', 'district', 'region']), intake.region, (value) => {
    intake.region = value;
  }) || filled;
  filled = fillIfUntouched('address', draftFieldText(draft, ['联系地址', '地址', 'address']), intake.address, (value) => {
    intake.address = value;
  }) || filled;
  filled = fillIfUntouched('communityName', draftFieldText(draft, ['小区名称', 'communityName']), intake.communityName, (value) => {
    intake.communityName = value;
  }) || filled;
  const category = draftFieldText(draft, ['工单类别', '工单类型', 'bizCategory']) || String(draft.formData?.bizCategory || '');
  const topic = draftFieldText(draft, ['工单主题', '业务主题', 'bizTopic']) || String(draft.formData?.bizTopic || '');
  if (!agentEditedFields.has('bizCategory') && category && category !== intake.bizCategory) {
    applyingAutoFill = true;
    applyIntakeBizFields(category, agentEditedFields.has('bizTopic') ? undefined : topic);
    applyingAutoFill = false;
    filled = true;
  } else if (!agentEditedFields.has('bizTopic') && topic && topic !== intake.bizTopic) {
    applyingAutoFill = true;
    applyIntakeBizFields(undefined, topic);
    applyingAutoFill = false;
    filled = true;
  }
  const issue = pickAiIssueDescription(draft);
  filled = fillIfUntouched('callReason', issue, intake.callReason, (value) => {
    intake.callReason = value;
    syncIssueDescriptionToTicketForm(value);
  }) || filled;
  const draftSource = draft.formData?.callSource ?? draft.formData?.sourceChannel;
  if (!agentEditedFields.has('callSource') && draftSource != null && String(draftSource).trim()) {
    const nextSource = resolveCallSourceValue(String(draftSource));
    if (nextSource && nextSource !== intake.callSource) {
      applyingAutoFill = true;
      intake.callSource = nextSource;
      applySourceUrgency();
      applyingAutoFill = false;
      filled = true;
    }
  }
  if (!agentEditedFields.has('dept') && deptReviewState.value !== 'accepted' && deptReviewState.value !== 'modified') {
    await applyAiDeptSuggestion({
      ...draft.formData,
      summary: draft.summary,
      title: draft.title
    });
  }
  if (filled) {
    autoFilled.value = true;
    autoFillHint.value = '已根据通话内容自动补充，请核对后提交';
    ticketSectionExpanded.value = true;
  } else if (props.callId && !autoFilled.value) {
    autoFillHint.value = '通话内容会自动补充到表单，请核对后提交';
  }
};

const onTicketDraft = (draft: AiTicketDraftVO) => {
  void applyAutoDraft(draft);
};

const generateTicketDraft = async () => {
  if (!props.callId) return;
  generatingTicketDraft.value = true;
  try {
    if (!systemDepartments.value.length) {
      await loadSystemDepartments();
    }
    if (agentEditedFields.size) await writeAgentEditsToDraft();
    const response = await generateAgentAssistTicketDraft(props.callId);
    await applyAutoDraft(response.data);
  } finally {
    generatingTicketDraft.value = false;
  }
};

watch(customerName, () => markAgentEdited('contactName'), { flush: 'sync' });
watch(phone, () => markAgentEdited('contactPhone'), { flush: 'sync' });
watch(() => intake.region, () => markAgentEdited('region'), { flush: 'sync' });
watch(() => intake.address, () => markAgentEdited('address'), { flush: 'sync' });
watch(() => intake.communityName, () => markAgentEdited('communityName'), { flush: 'sync' });
watch(() => intake.bizCategory, () => markAgentEdited('bizCategory'), { flush: 'sync' });
watch(() => intake.bizTopic, () => markAgentEdited('bizTopic'), { flush: 'sync' });
watch(() => intake.callReason, () => markAgentEdited('callReason'), { flush: 'sync' });
watch(() => intake.callSource, () => markAgentEdited('callSource'), { flush: 'sync' });

const submitWorkOrder = async (kind: TicketKindAction) => {
  const accountNoForCreate = String(
    linkedAccountNo.value ||
      waterPanelRef.value?.getAccountNo?.() ||
      ticketFormData['accountNo'] ||
      ticketFormData['户号'] ||
      ''
  ).trim();
  // 主表单必填：对齐模板 required_flag（联系地址必填；小区名称选填；户号选填）
  if (!String(phone.value || '').trim()) {
    ElMessage.warning('请填写联系电话');
    ticketSectionExpanded.value = true;
    return;
  }
  if (!String(intake.callSource || '').trim()) {
    ElMessage.warning('请选择工单来源');
    ticketSectionExpanded.value = true;
    return;
  }
  if (!String(intake.region || '').trim()) {
    ElMessage.warning('请选择所属区域');
    ticketSectionExpanded.value = true;
    return;
  }
  if (!String(intake.address || '').trim()) {
    ElMessage.warning('请填写联系地址');
    ticketSectionExpanded.value = true;
    return;
  }
  if (!intake.callReason.trim()) {
    ElMessage.warning('请填写问题描述');
    ticketSectionExpanded.value = true;
    return;
  }
  if (!intake.bizCategory.trim()) {
    ElMessage.warning('请选择工单类型');
    ticketSectionExpanded.value = true;
    return;
  }
  if (!intake.bizTopic.trim()) {
    ElMessage.warning('请选择业务主题');
    ticketSectionExpanded.value = true;
    return;
  }
  // 必采清单暂屏蔽：不校验、不展示，仅主表单必填
  syncCollectNodeKeys();
  if (kind === 'formal' && linkedOutage.value?.hasOutage && (intake.bizTopic.includes('无水') || intake.bizTopic.includes('水压'))) {
    try {
      await ElMessageBox.confirm(
        '当前户号已有停水通知。按业务规则通常不建正式工单，可改走简易办结。仍要创建正式工单吗？',
        '停水通知提示',
        { type: 'warning', confirmButtonText: '仍建正式工单', cancelButtonText: '取消' }
      );
    } catch {
      return;
    }
  }
  if (!ticketTemplateId.value) {
    ElMessage.warning('请先在「回访分流」配置来电业务受理工单模板');
    return;
  }
  if (kind === 'formal' && !willCreateTicket.value) {
    ElMessage.warning('未勾选「是否创建工单」，请改走简易办结，或勾选后再提交正式工单');
    return;
  }
  if (kind === 'formal' && !suggestedDeptCode.value) {
    ElMessage.warning('正式工单请先确认或选择转办部门');
    return;
  }
  if (kind === 'formal' && !intake.urgencyLevelId) {
    ElMessage.warning('请选择紧急程度');
    return;
  }
  if (kind === 'formal') {
    ensureDispatchAt();
    if (!ticketDispatchAt.value) {
      ElMessage.warning('请填写发单时间');
      return;
    }
  }
  if (kind === 'formal' && deptReviewState.value === 'pending') {
    try {
      await ElMessageBox.confirm(
        `当前转办部门为智能体建议「${suggestedDeptName.value}」，尚未点确认。是否按该部门提交？`,
        '确认转办部门',
        { type: 'warning', confirmButtonText: '确认并提交', cancelButtonText: '再改一下' }
      );
      deptReviewState.value = 'accepted';
    } catch {
      return;
    }
  }
  if (autoFilled.value) {
    try {
      await ElMessageBox.confirm('表单已根据通话内容自动补充，请核对后提交。', '确认提交', {
        type: 'warning',
        confirmButtonText: '确认提交',
        cancelButtonText: '返回修改'
      });
    } catch {
      return;
    }
  }
  autoFillClosed = true;
  savingTicket.value = true;
  try {
    if (agentEditedFields.size) await writeAgentEditsToDraft();
    const savedCustomer = await ensureCustomerSaved();
    const accountNo = accountNoForCreate || handoff.value?.accountNo || '';
    if (accountNo) linkedAccountNo.value = accountNo;
    const issueDescription =
      intake.callReason ||
      String(
        ticketFormData.issueDescription ||
          ticketFormData['问题描述'] ||
          ticketFormData.description ||
          ticketFormData['受理内容'] ||
          ''
      );
    const visitMode = kind === 'simple' && simpleAutoCallbackEnabled.value ? 'AI' : 'NONE';
    // 只提交模板字段编码，避免「表单提交包含未知字段」
    const formData = buildTicketTemplateFormData({
      accountNo,
      contactName: customerName.value,
      contactPhone: phone.value,
      callSource: resolvePersistCallSource(intake.callSource) || intake.callSource,
      bizCategory: intake.bizCategory,
      bizTopic: intake.bizTopic,
      district: intake.region || linkedProfile.value?.region,
      address: intake.address || linkedProfile.value?.address,
      communityName: intake.communityName,
      issueDescription
    });
    const created = await createTicket({
      customerId: savedCustomer?.id,
      callerNumber: phone.value,
      templateId: ticketTemplateId.value,
      sourceCallId: props.callId || undefined,
      urgencyLevelId: intake.urgencyLevelId,
      ticketKind: kind,
      visitMode,
      bizCategory: intake.bizCategory || undefined,
      bizTopic: intake.bizTopic || undefined,
      accountNo: accountNo || undefined,
      assignDeptCode: kind === 'formal' ? suggestedDeptCode.value || undefined : undefined,
      assignDeptName: kind === 'formal' ? suggestedDeptName.value || undefined : undefined,
      handlePath:
        kind === 'formal' ? resolveHandlePath(suggestedDeptName.value) : undefined,
      district: intake.region || linkedProfile.value?.region || undefined,
      outageHit: linkedOutage.value?.hasOutage === true,
      // 政府/媒体等：优先落可检索中文（市政府），避免选项 value 英文码导致政府工单列表查不到
      callSource: resolvePersistCallSource(intake.callSource) || undefined,
      sourceRefNo: intake.sourceRefNo || undefined,
      callReason: intake.callReason || undefined,
      formData
    });
    const ticketId = created.data;
    if (kind === 'simple' && ticketId) {
      await resolveTicketDirectly(ticketId);
      // 简易自动回访：办结时只登记号码，由调度按「等待/有效期」扫单入队，前端不再即时入队
      if (visitMode === 'AI') {
        ElMessage.success('简易工单已办结，将按策略等待后自动回访');
      } else {
        ElMessage.success('简易工单已创建并直接办结');
      }
    } else if (kind === 'formal' && ticketId) {
      const handlePath = resolveHandlePath(suggestedDeptName.value);
      if (handlePath === TICKET_HANDLE_INTERNAL) {
        ElMessage.success(
          `内部工单已创建并交办「${suggestedDeptName.value || '目标部门'}」，请在「内部工单」菜单办理`
        );
      } else {
        const detail = (await getTicket(ticketId)).data;
        try {
          const pushResult = await pushWaterSecondaryTicket({
            ticketNo: detail.ticketNo,
            callerNumber: phone.value,
            accountNo: accountNo || undefined,
            address: intake.address || linkedProfile.value?.address,
            district: intake.region || linkedProfile.value?.region || detail.district || undefined,
            contactName: customerName.value || undefined,
            bizCategory: intake.bizCategory || detail.bizCategory || undefined,
            bizTopic: intake.bizTopic || detail.bizTopic || undefined,
            callSource: resolvePersistCallSource(intake.callSource) || intake.callSource || undefined,
            issueDescription: issueDescription || '坐席提交正式工单',
            urgency: detail.urgencyName || selectedUrgency.value?.levelName || handoff.value?.suggestedUrgency || '普通',
            suggestedDeptCode: String(suggestedDeptCode.value),
            suggestedDeptName: suggestedDeptName.value,
            pushedAt: ticketDispatchAt.value || new Date().toISOString()
          });
          ElMessage.success(`正式工单已创建并推送二级：${pushResult.externalTicketNo}`);
        } catch (error: any) {
          ElMessage.success(`正式工单已创建。${secondaryPushFriendlyMessage(error)}`);
        }
      }
    } else {
      ElMessage.success('工单已创建');
    }
    clearTicketFormAfterSubmit();
    await loadHistory();
    historyTab.value = 'tickets';
    emit('saved');
  } catch (error) {
    autoFillClosed = false;
    throw error;
  } finally {
    savingTicket.value = false;
  }
};

const handleClosed = () => emit('closed');

onBeforeUnmount(() => {
  if (draftWriteTimer) clearTimeout(draftWriteTimer);
});
</script>

<style scoped lang="scss">
.incoming-call-workspace.operator-flow {
  --accent: var(--el-color-primary);
  --accent-deep: var(--el-color-primary);
  --muted: #64748b;
  --line: #e2e8f0;
  --panel: #ffffff;
  --ink: #0f172a;
  --soft: #f8fafc;
  --soft-2: #f1f5f9;
  --ok: #059669;
  display: flex;
  flex-direction: column;
  /* 铺满 app-main 内容区，禁止整页外层滚动 */
  height: 100%;
  max-height: 100%;
  min-height: 0;
  padding: 12px 16px;
  overflow: hidden;
  background:
    radial-gradient(1200px 420px at 8% -10%, color-mix(in srgb, var(--accent) 10%, transparent), transparent 55%),
    linear-gradient(180deg, #f8fafc 0%, #ffffff 42%, #f8fafc 100%);
  color: var(--ink);
  box-sizing: border-box;
}

.pop-body {
  flex: 1;
  min-height: 0;
  min-width: 0;
  overflow: hidden;
}
.pop-body :deep(.el-loading-mask) {
  border-radius: 12px;
}

.force-tag { color: #dc2626; font-weight: 700; font-size: 12px; }
.header-preview-phone { width: 140px; }

.pop-badge {
  display: inline-flex;
  align-items: center;
  padding: 3px 10px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 700;
  flex-shrink: 0;
  letter-spacing: 0.02em;
}
.pop-badge.incoming { background: #fef2f2; color: #dc2626; box-shadow: inset 0 0 0 1px #fecaca; }
.pop-badge.active { background: color-mix(in srgb, var(--accent) 12%, #fff); color: var(--accent-deep); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--accent) 28%, #fff); }
.pop-badge.idle { background: var(--soft-2); color: #475569; box-shadow: inset 0 0 0 1px var(--line); }

.pop-main {
  display: flex;
  flex-direction: column;
  gap: 10px;
  height: 100%;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
}

/* —— 紧凑客户条：两行分组 —— */
.customer-bar {
  position: relative;
  flex-shrink: 0;
  min-width: 0;
  padding: 10px 14px 10px 16px;
  border: 1px solid var(--line);
  border-radius: 14px;
  background: linear-gradient(180deg, #ffffff 0%, #fcfdff 100%);
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
  overflow: hidden;
}
.customer-bar::before {
  content: '';
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: 3px;
  background: linear-gradient(180deg, var(--accent), color-mix(in srgb, var(--accent) 40%, #38bdf8));
}
.bar-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
  min-width: 0;
  min-height: 32px;
}
.bar-row-customer {
  padding-bottom: 0;
  border-bottom: 0;
}
.bar-identity {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 10px;
  min-width: 0;
  flex: 1 1 240px;
}
.bar-phone {
  color: var(--ink);
  font-size: 13px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  padding: 2px 8px;
  border-radius: 6px;
  background: var(--soft);
}
.bar-meta {
  color: var(--muted);
  font-size: 12px;
}
.bar-stats {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px;
  border-radius: 8px;
  background: var(--soft);
  border: 1px solid transparent;
}
.bar-handoff .muted { color: var(--muted); font-weight: 500; }
.bar-actions {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
  margin-left: auto;
}
.bar-actions :deep(.el-button) {
  height: 28px;
  margin: 0;
  padding: 0 10px;
  line-height: 26px;
  border-radius: 7px;
}
.bar-actions :deep(.el-button--primary) {
  font-weight: 650;
}
.bar-handoff {
  display: flex;
  flex-wrap: nowrap;
  align-items: baseline;
  gap: 8px;
  margin-top: 6px;
  padding-top: 6px;
  border-top: 1px dashed var(--line);
  font-size: 12px;
  color: #334155;
  line-height: 1.4;
  overflow: hidden;
}
.bar-handoff > span {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.bar-handoff strong { flex-shrink: 0; color: var(--ink); }
.bar-handoff.critical { color: #9f1239; }
.bar-handoff .warn { color: #b45309; }

.hero-name-display {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  border: 0;
  background: transparent;
  padding: 0;
  cursor: pointer;
}
.hero-name-display strong { font-size: 15px; font-weight: 800; letter-spacing: 0.01em; }
.hero-name-display strong.placeholder { color: #94a3b8; }
.hero-name-display .el-icon { color: #94a3b8; font-size: 13px; }
.hero-name-display:hover strong { color: var(--accent); }
.hero-name-display:hover .el-icon { color: var(--accent); }
.name-input { width: 120px; }
.meta-jump {
  border: 0;
  padding: 3px 8px;
  border-radius: 6px;
  background: transparent;
  color: var(--accent);
  font-size: 12px;
  font-weight: 650;
  cursor: pointer;
}
.meta-jump:hover { background: color-mix(in srgb, var(--accent) 10%, #fff); }
.soft-toggle {
  border: 1px solid color-mix(in srgb, var(--accent) 22%, #fff);
  padding: 4px 10px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--accent) 8%, #fff);
  color: var(--accent);
  font-size: 12px;
  font-weight: 650;
  cursor: pointer;
  white-space: nowrap;
  transition: background 0.15s ease, border-color 0.15s ease;
}
.soft-toggle:hover {
  background: color-mix(in srgb, var(--accent) 14%, #fff);
  border-color: color-mix(in srgb, var(--accent) 36%, #fff);
}
.soft-toggle.on { color: #334155; background: var(--soft-2); border-color: var(--line); }

/* —— 左坐席辅助 | 右：业务受理 + 查阅记录（同列对齐） —— */
.work-dual {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 2fr);
  grid-template-rows: minmax(0, 1fr);
  gap: 12px;
  align-items: stretch;
  flex: 1 1 0;
  min-height: 0;
  overflow: hidden;
}
.work-right {
  min-width: 0;
  min-height: 0;
  max-height: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  gap: 10px;
  box-sizing: border-box;
  /* 右侧整列不滚，避免双边滚动条 */
  overflow: hidden;
}
.dual-pane {
  min-width: 0;
  min-height: 0;
  align-self: stretch;
  overflow: hidden;
  padding: 14px;
  border: 1px solid var(--line);
  border-radius: 14px;
  background: var(--panel);
  display: flex;
  flex-direction: column;
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04), 0 8px 24px rgba(15, 23, 42, 0.03);
}
.pane-ticket {
  flex: 1 1 0;
  min-height: 0;
  overflow: hidden;
  padding: 14px 16px 0;
}
.pane-dialogue {
  padding: 14px;
  background:
    linear-gradient(165deg, color-mix(in srgb, var(--accent) 5%, #fff) 0%, #fff 38%),
    var(--panel);
}
.ticket-account {
  flex-shrink: 0;
  margin-bottom: 12px;
  padding: 10px 12px;
  border: 1px solid color-mix(in srgb, var(--accent) 14%, var(--line));
  border-radius: 10px;
  background: linear-gradient(180deg, #f8fbff 0%, var(--soft) 100%);
}
.create-switch-row {
  display: flex;
  align-items: center;
  margin: 2px 0 8px;
}
.collect-tip {
  margin: 0 0 8px;
  padding: 6px 10px;
  color: #606266;
  font-size: 12px;
  line-height: 1.45;
  background: #f4f4f5;
  border-radius: 6px;
}
.ticket-body {
  flex: 1;
  min-width: 0;
  min-height: 0;
  overflow-x: hidden;
  overflow-y: auto;
  padding-right: 2px;
}

/* 表单略压缩行距，拉高区域后尽量少出内部滚动条 */
.pane-ticket .dense-form :deep(.el-form-item) {
  margin-bottom: 8px;
}
.ticket-body :deep(.el-row) {
  margin-left: 0 !important;
  margin-right: 0 !important;
}
.ticket-body :deep(.el-col) {
  max-width: 100%;
  padding-left: 6px !important;
  padding-right: 6px !important;
}
.dual-assist {
  flex: 1;
  min-height: 0;
  height: 100%;
  display: flex !important;
  flex-direction: column;
  border: 0 !important;
  padding: 0 !important;
  background: transparent !important;
  overflow: hidden;
}
.pane-dialogue .dual-empty {
  flex: 1 1 auto;
  min-height: 0;
  overflow: hidden;
}
.dual-assist :deep(.assist-header) {
  flex-shrink: 0;
}
.dual-assist :deep(.assist-transcript) {
  flex: 1;
  min-height: 0;
  max-height: none !important;
  height: auto !important;
  overflow-x: hidden;
  overflow-y: auto;
}
.dual-empty {
  display: grid;
  place-content: center;
  justify-items: center;
  gap: 10px;
  width: 100%;
  flex: 1;
  min-height: 0;
  text-align: center;
  color: var(--muted);
  font-size: 13px;
  padding: 28px 20px;
  border-radius: 12px;
  border: 1px dashed color-mix(in srgb, var(--accent) 22%, var(--line));
  background:
    radial-gradient(circle at 50% 28%, color-mix(in srgb, var(--accent) 10%, transparent), transparent 58%),
    var(--soft);
}
.dual-empty-mark {
  width: 42px;
  height: 42px;
  border-radius: 14px;
  background:
    linear-gradient(145deg, color-mix(in srgb, var(--accent) 18%, #fff), #fff),
    var(--soft-2);
  border: 1px solid color-mix(in srgb, var(--accent) 20%, var(--line));
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.8);
  position: relative;
}
.dual-empty-mark::after {
  content: '';
  position: absolute;
  inset: 12px 10px 12px 10px;
  border-radius: 8px;
  border: 1.5px solid color-mix(in srgb, var(--accent) 45%, #94a3b8);
  border-bottom-width: 5px;
  opacity: 0.7;
}
.dual-empty strong {
  color: var(--ink);
  font-size: 15px;
  font-weight: 750;
}
.dual-empty p {
  margin: 0;
  max-width: 260px;
  line-height: 1.55;
  color: #64748b;
}

.section-head {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 8px;
  flex-shrink: 0;
  margin-bottom: 12px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--line);
}
.section-title {
  display: flex;
  align-items: baseline;
  gap: 8px;
  min-width: 0;
}
.auto-fill-hint {
  color: var(--muted);
  font-size: 12px;
  font-weight: 500;
}
.section-title strong {
  position: relative;
  font-size: 16px;
  font-weight: 800;
  letter-spacing: 0.01em;
  padding-left: 10px;
}
.section-title strong::before {
  content: '';
  position: absolute;
  left: 0;
  top: 0.2em;
  bottom: 0.15em;
  width: 3px;
  border-radius: 999px;
  background: var(--accent);
}
.section-sub {
  color: var(--muted);
  font-size: 12px;
  font-weight: 500;
}
.create-ticket-check {
  height: 32px;
  flex-shrink: 0;
  margin: 0;
}
.create-ticket-check :deep(.el-checkbox__label) {
  font-size: 13px;
  font-weight: 600;
  color: #334155;
  padding-left: 6px;
}
.ticket-section-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}
.intake-template-label {
  max-width: 200px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: #475569;
  font-size: 12px;
  font-weight: 600;
  padding: 4px 10px;
  border-radius: 999px;
  background: var(--soft-2);
  border: 1px solid var(--line);
}

.intake-section { margin-bottom: 12px; }
.intake-section + .intake-section {
  padding-top: 4px;
  border-top: 1px dashed var(--line);
}
.intake-step {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0 0 10px;
  font-size: 12px;
  font-weight: 800;
}
.intake-step .el-tag {
  font-weight: 600;
}
.intake-step::before {
  content: '';
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--accent);
}
.intake-step.soft { margin-top: 8px; color: #334155; }
.intake-step.soft::before { background: #909399; }

.dense-form :deep(.el-form-item) {
  margin-bottom: 10px;
  max-width: 100%;
  align-items: center;
}
.dense-form :deep(.el-form-item__label) {
  color: #475569;
  font-size: 12px;
  font-weight: 650;
  height: 32px;
  line-height: 32px;
  padding: 0 8px 0 0;
  display: inline-flex;
  align-items: center;
  justify-content: flex-end;
}
.dense-form :deep(.el-input__wrapper),
.dense-form :deep(.el-select__wrapper),
.dense-form :deep(.el-textarea__inner) {
  border-radius: 8px;
  box-shadow: 0 0 0 1px #e2e8f0 inset;
  background: #fff;
  transition: box-shadow 0.15s ease, background 0.15s ease;
}
.dense-form :deep(.el-input__wrapper:hover),
.dense-form :deep(.el-select__wrapper:hover),
.dense-form :deep(.el-textarea__inner:hover) {
  box-shadow: 0 0 0 1px #cbd5e1 inset;
}
.dense-form :deep(.el-input__wrapper.is-focus),
.dense-form :deep(.el-select__wrapper.is-focused),
.dense-form :deep(.el-textarea__inner:focus) {
  box-shadow: 0 0 0 1px color-mix(in srgb, var(--accent) 55%, #94a3b8) inset !important;
  background: #fff;
}
.dense-form :deep(.el-form-item__content) {
  min-width: 0;
  flex: 1;
  line-height: 32px;
  align-items: center;
}
.dense-form :deep(.el-input),
.dense-form :deep(.el-select),
.dense-form :deep(.el-date-editor),
.dense-form :deep(.el-tree-select) {
  width: 100%;
}
.dense-form :deep(.el-textarea) {
  vertical-align: top;
}
.dense-form :deep(.el-form-item:has(.el-textarea)) {
  align-items: flex-start;
}
.dense-form :deep(.el-form-item:has(.el-textarea) .el-form-item__label) {
  height: auto;
  line-height: 22px;
  padding-top: 6px;
}
.urgency-radio {
  display: inline-flex !important;
  flex-wrap: nowrap;
  width: auto !important;
  vertical-align: middle;
}
.urgency-radio :deep(.el-radio-button__inner) {
  padding: 5px 12px;
}
.urgency-critical :deep(.el-radio-button__original-radio:checked + .el-radio-button__inner) {
  background: #dc2626;
  border-color: #dc2626;
  box-shadow: -1px 0 0 0 #dc2626;
}
.dept-select {
  width: 100%;
}
.dept-ai-item :deep(.el-form-item__label) {
  visibility: hidden;
  pointer-events: none;
  user-select: none;
}
.dept-ai-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  min-width: 0;
  width: 100%;
}
.dept-ai-actions .el-button {
  flex-shrink: 0;
}
.dept-hint {
  margin: 0;
  color: var(--muted);
  font-size: 12px;
  line-height: 1.4;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  min-width: 0;
}
.dept-hint.is-pending { color: #b45309; }
.dept-hint.is-accepted { color: #15803d; }
.dept-hint.is-modified { color: var(--el-color-primary); }
.ticket-submit-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-top: 4px;
}
.simple-callback-hint {
  margin-left: 4px;
  font-size: 12px;
  color: #64748b;
  white-space: nowrap;
  padding: 4px 8px;
  border-radius: 6px;
  background: #ecfdf5;
}
.ticket-footer {
  flex-shrink: 0;
  margin: 0 -16px 0;
  padding: 12px 16px 14px;
  border-top: 1px solid var(--line);
  background: linear-gradient(180deg, #fbfdff 0%, #ffffff 100%);
}
.ticket-footer :deep(.el-button) {
  height: 34px;
  margin: 0 !important;
  padding: 0 14px;
  line-height: 32px;
  white-space: nowrap;
  border-radius: 8px;
  font-weight: 650;
}
.ticket-footer :deep(.el-button--success) {
  background: linear-gradient(180deg, #10b981 0%, var(--ok) 100%);
  border-color: var(--ok);
  box-shadow: 0 1px 2px rgba(5, 150, 105, 0.25);
}
.ticket-footer :deep(.el-button--success:hover) {
  filter: brightness(1.03);
}

.work-bottom.history-block {
  flex: 0 0 42px;
  height: 42px;
  overflow: hidden;
  padding: 0 14px;
  border: 1px solid var(--line);
  border-radius: 14px;
  background: linear-gradient(180deg, #ffffff 0%, #fbfcfe 100%);
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.03);
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}
.work-bottom.history-block:hover {
  border-color: color-mix(in srgb, var(--accent) 28%, var(--line));
}
.work-bottom.history-block.is-open {
  /* 固定矮面板，只在查阅框内滚动；业务受理仍占剩余高度 */
  flex: 0 0 260px;
  height: 260px;
  overflow: hidden;
  border-color: color-mix(in srgb, var(--accent) 24%, var(--line));
}
.history-head-btn {
  flex: 0 0 42px;
  height: 42px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  width: 100%;
  margin: 0;
  padding: 0;
  border: 0;
  background: transparent;
  cursor: pointer;
  text-align: left;
}
.history-head-inline {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}
.history-head-inline strong {
  color: var(--ink);
  font-size: 14px;
  font-weight: 750;
}
.history-head-inline span {
  color: var(--muted);
  font-size: 12px;
  font-weight: 400;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.history-caret {
  flex-shrink: 0;
  color: var(--accent);
  font-size: 12px;
  font-weight: 650;
  padding: 3px 10px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--accent) 10%, #fff);
  border: 1px solid color-mix(in srgb, var(--accent) 20%, #fff);
}
.history-body {
  flex: 1 1 0;
  min-height: 0;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  padding-bottom: 6px;
  box-sizing: border-box;
}
.history-tabs {
  height: 100%;
  min-height: 0;
  display: flex;
  flex-direction: column;
}
.history-tabs :deep(.el-tabs__header) {
  flex-shrink: 0;
  margin-bottom: 8px;
}
.history-tabs :deep(.el-tabs__content) {
  flex: 1 1 0;
  min-height: 0;
  overflow: hidden;
}
.history-tabs :deep(.el-tab-pane) {
  height: 100%;
  min-height: 0;
  overflow: hidden;
}
.history-search {
  display: grid;
  grid-template-columns: repeat(4, minmax(100px, 1fr)) auto auto;
  gap: 8px;
  margin-bottom: 10px;
  padding: 8px 10px;
  border-radius: 8px;
  background: var(--soft);
  align-items: center;
}
@media (max-width: 1100px) {
  .history-search {
    grid-template-columns: repeat(2, minmax(120px, 1fr));
  }
}
.tab-label em {
  font-style: normal;
  font-weight: 700;
  color: var(--accent);
}
.history-pane {
  height: 100%;
  min-height: 0;
  overflow: auto;
  box-sizing: border-box;
  overscroll-behavior: contain;
}
.history-pane.is-empty { display: grid; place-items: center; }
.history-empty {
  text-align: center;
  color: var(--muted);
  padding: 18px 8px;
}
.history-empty strong {
  display: block;
  margin-bottom: 4px;
  color: #334155;
}
.history-pagination {
  justify-content: flex-end;
  margin-top: 10px;
}
.follow-editor.flat {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 8px;
  margin-bottom: 10px;
}
.follow-list { display: flex; flex-direction: column; gap: 8px; }
.follow-item {
  padding: 10px 12px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: var(--soft);
}
.follow-item-head {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 4px;
  color: var(--muted);
  font-size: 12px;
}
.follow-item p {
  margin: 0;
  color: #334155;
  font-size: 13px;
  line-height: 1.5;
}

.compact-embed { margin: 0; }
.mb-2 { margin-bottom: 8px; }
.wrap-options { display: flex; flex-wrap: wrap; gap: 6px 12px; }

@media (max-width: 1100px) {
  .incoming-call-workspace.operator-flow {
    height: 100%;
    max-height: 100%;
    overflow: hidden;
  }
  .pop-body,
  .pop-main {
    overflow: hidden;
    min-height: 0;
  }
  .work-dual {
    grid-template-columns: 1fr;
    grid-template-rows: minmax(0, 0.42fr) minmax(0, 1fr);
    overflow: hidden;
  }
  .work-right {
    min-height: 0;
    max-height: 100%;
  }
  .dual-pane {
    min-height: 0;
    overflow: hidden;
  }
}
@media (max-width: 900px) {
  .follow-editor.flat { grid-template-columns: 1fr; }
  .header-preview-phone { width: 120px; }
  .ticket-footer { margin: 0; }
  .ticket-footer :deep(.el-button) { flex: 1 1 auto; }
}
</style>

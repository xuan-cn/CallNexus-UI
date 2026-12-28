<template>
  <div class="water-account-panel section-block" :class="{ compact: compact }">
    <div v-if="!compact" class="section-head">
      <div class="section-title">
        <strong>供水业务</strong>
        <span>{{ modeLabel }}</span>
      </div>
      <div class="head-actions">
        <el-button link type="primary" :loading="loading" @click="refreshAll">刷新</el-button>
      </div>
    </div>

    <el-alert
      v-if="outage?.hasOutage"
      class="mb-3"
      type="warning"
      :closable="false"
      show-icon
      :title="outageAlertTitle"
    />
    <el-alert
      v-else-if="outage?.upcoming"
      class="mb-3"
      type="info"
      :closable="false"
      show-icon
      :title="outageAlertTitle"
    />
    <el-alert
      v-else-if="outage?.restored && outage.restoreAnnounceBody"
      class="mb-3"
      type="success"
      :closable="false"
      show-icon
      :title="outage.restoreAnnounceBody"
    />

    <el-form :label-position="compact ? 'left' : 'top'" :label-width="compact ? '48px' : undefined" class="bind-form" @submit.prevent>
      <div class="bind-row" :class="{ compact }">
        <el-form-item label="户号" class="account-item">
          <el-input
            v-model="accountNoInput"
            :placeholder="profile ? '已关联，可改号重绑' : '户号选填，有则关联'"
            clearable
            @keyup.enter="bindAccount"
          />
        </el-form-item>
        <div class="bind-actions" :class="{ compact }">
          <el-button size="small" type="primary" :loading="binding" @click="bindAccount">{{ profile ? '换绑' : '关联' }}</el-button>
          <el-button size="small" :loading="lookingUp" @click="lookupByPhone">来电认户</el-button>
          <el-button v-if="compact" size="small" plain :loading="loading" @click="refreshAll">刷新</el-button>
        </div>
      </div>
    </el-form>

    <div v-if="compact && profile" class="compact-summary">
      <span>{{ profile.accountName || '-' }}</span>
      <span class="dot">·</span>
      <span>{{ profile.region || '-' }}</span>
      <span class="dot">·</span>
      <span class="addr">{{ profile.address || '-' }}</span>
    </div>

    <el-tabs v-if="!compact || showDetailTabs" v-model="tab" class="water-tabs">
      <el-tab-pane label="用户视图" name="profile">
        <p v-if="!profile" class="quiet-empty">尚未关联户号，先按户号或来电认户</p>
        <el-descriptions v-else :column="compact ? 2 : 1" border size="small">
          <el-descriptions-item label="户号">{{ profile.accountNo }}</el-descriptions-item>
          <el-descriptions-item label="户名">{{ profile.accountName }}</el-descriptions-item>
          <el-descriptions-item label="地址">{{ profile.address }}</el-descriptions-item>
          <el-descriptions-item label="所属区域">{{ profile.region }}</el-descriptions-item>
          <el-descriptions-item label="预留电话">{{ profile.reservedPhone }}</el-descriptions-item>
        </el-descriptions>
      </el-tab-pane>
      <el-tab-pane label="水费" name="billing">
        <p v-if="!billing" class="quiet-empty">认户后显示账单</p>
        <template v-else>
          <el-tag class="mb-2" :type="billing.responseCode === '成功' ? 'success' : 'info'">{{ billing.responseCode }}</el-tag>
          <el-descriptions :column="compact ? 2 : 1" border size="small">
            <el-descriptions-item label="户名">{{ billing.accountName || '-' }}</el-descriptions-item>
            <el-descriptions-item label="地址">{{ billing.address || '-' }}</el-descriptions-item>
            <el-descriptions-item label="营业所">{{ billing.businessOffice || '-' }}</el-descriptions-item>
            <el-descriptions-item label="账户状态">{{ billing.accountStatus || '-' }}</el-descriptions-item>
            <el-descriptions-item label="余额">{{ billing.balance || '-' }}</el-descriptions-item>
            <el-descriptions-item label="本期应缴">{{ billing.currentAmountDue || '-' }}</el-descriptions-item>
            <el-descriptions-item label="账单周期">{{ billing.billingPeriod || '-' }}</el-descriptions-item>
            <el-descriptions-item label="缴费截止日">{{ billing.paymentDueDate || '-' }}</el-descriptions-item>
            <el-descriptions-item label="欠费期数">{{ billing.arrearsPeriods ?? '-' }}</el-descriptions-item>
            <el-descriptions-item label="欠费总额">{{ billing.arrearsTotal || '-' }}</el-descriptions-item>
          </el-descriptions>
          <el-table v-if="billing.recentPayments?.length" :data="billing.recentPayments" size="small" class="mt-2" border>
            <el-table-column prop="period" label="周期" width="100" />
            <el-table-column prop="amount" label="金额" width="90" />
            <el-table-column prop="status" label="状态" width="90" />
            <el-table-column prop="paidAt" label="缴费时间" min-width="150" />
          </el-table>
        </template>
      </el-tab-pane>
      <el-tab-pane label="停水" name="outage">
        <p v-if="!outage" class="quiet-empty">认户后显示停水信息</p>
        <template v-else>
          <el-descriptions :column="compact ? 2 : 1" border size="small">
            <el-descriptions-item label="是否停水">{{ outage.hasOutage ? (restoreOverdue ? '是，待确认复水' : '是') : outage.upcoming ? '尚未开始' : outage.restored ? '已复水' : '否' }}</el-descriptions-item>
            <el-descriptions-item v-if="outage.restored" label="复水通知">{{ outage.restoreAnnounceBody || '-' }}</el-descriptions-item>
            <el-descriptions-item label="类型">{{ outage.outageType || '-' }}</el-descriptions-item>
            <el-descriptions-item label="原因">{{ outage.reason || '-' }}</el-descriptions-item>
            <el-descriptions-item label="开始时间">{{ outage.startTime || '-' }}</el-descriptions-item>
            <el-descriptions-item label="预计恢复">{{ outage.expectedRestoreTime || '-' }}</el-descriptions-item>
            <el-descriptions-item label="影响范围">{{ outage.impactScope || '-' }}</el-descriptions-item>
            <el-descriptions-item label="应急取水点">{{ outage.emergencyWaterPoints || '-' }}</el-descriptions-item>
            <el-descriptions-item label="来源单位">{{ outage.sourceUnit || '-' }}</el-descriptions-item>
          </el-descriptions>
        </template>
      </el-tab-pane>
    </el-tabs>
  </div>
</template>

<script setup lang="ts">
import {
  getWaterAccountProfile,
  getWaterBilling,
  getWaterOutage,
  getWaterRuntimeMode,
  lookupAccountByPhone,
  type WaterAccountProfile,
  type WaterBillingResult,
  type WaterOutageResult
} from '@/api/callcenter/water-integration';

const props = withDefaults(
  defineProps<{ phone?: string; compact?: boolean; showDetailTabs?: boolean }>(),
  { compact: false, showDetailTabs: false }
);
const emit = defineEmits<{
  (e: 'linked', payload: { accountNo: string; profile?: WaterAccountProfile; outage?: WaterOutageResult | null }): void;
}>();

const tab = ref('profile');
const accountNoInput = ref('');
const profile = ref<WaterAccountProfile>();
const billing = ref<WaterBillingResult>();
const outage = ref<WaterOutageResult>();
const lookingUp = ref(false);
const binding = ref(false);
const loading = ref(false);

const outageAlertTitle = computed(() => {
  const o = outage.value;
  if (!o?.hasOutage && !o?.upcoming) return '';
  const type = o.outageType || '停水';
  const reason = o.reason ? ` ${o.reason}` : '';
  const restore = o.expectedRestoreTime || '-';
  if (o.upcoming) {
    return `停水预告：${type}${reason}，将于 ${o.startTime || '-'} 开始`;
  }
  if (restoreOverdue.value) {
    return `停水通知：${type}${reason}，预计恢复时间已过，待确认复水`;
  }
  return `停水通知：${type}${reason}，预计 ${restore} 恢复`;
});

const restoreOverdue = computed(() => {
  const o = outage.value;
  if (!o?.hasOutage || !o.expectedRestoreTime) return false;
  const end = new Date(o.expectedRestoreTime).getTime();
  return Number.isFinite(end) && end < Date.now();
});

const modeLabel = ref('正式对接');
getWaterRuntimeMode()
  .then((mode) => {
    modeLabel.value = mode === 'MOCK' ? '模拟对接' : '正式对接';
  })
  .catch(() => {
    modeLabel.value = '正式对接';
  });

const isCustomerApiNoise = (msg?: string) =>
  /customer api failed|ConnectException|Connection refused|timed out/i.test(String(msg || ''));

const loadByAccount = async (accountNo: string) => {
  loading.value = true;
  try {
    try {
      profile.value = await getWaterAccountProfile(accountNo);
    } catch {
      // 营收不可用：仍记下户号，允许继续手填
      profile.value = undefined;
    }
    accountNoInput.value = accountNo;
    const [billingRes, outageRes] = await Promise.allSettled([getWaterBilling(accountNo), getWaterOutage(accountNo)]);
    billing.value = billingRes.status === 'fulfilled' ? billingRes.value : undefined;
    outage.value = outageRes.status === 'fulfilled' ? outageRes.value : undefined;
    emit('linked', { accountNo, profile: profile.value, outage: outage.value });
  } finally {
    loading.value = false;
  }
};

const lookupByPhone = async () => {
  if (!props.phone) {
    ElMessage.warning('当前没有来电号码');
    return;
  }
  lookingUp.value = true;
  try {
    const result = await lookupAccountByPhone(props.phone);
    const matched = (result.accountNos || []).map((item) => String(item || '').trim()).filter(Boolean);
    const accountNo = String(result.accountNo || matched[0] || '').trim();
    if (!accountNo) {
      profile.value = undefined;
      billing.value = undefined;
      outage.value = undefined;
      ElMessage.warning('未查到该手机号对应的户号');
      return;
    }
    await loadByAccount(accountNo);
    if (matched.length > 1) {
      ElMessage.warning(`该手机号对应 ${matched.length} 个户号，已先关联 ${accountNo}，可改号换绑`);
    } else {
      ElMessage.success(`已关联户号 ${accountNo}`);
    }
  } catch (error: any) {
    if (!isCustomerApiNoise(error?.message)) {
      ElMessage.error(error?.message || '认户失败');
    }
  } finally {
    lookingUp.value = false;
  }
};

const bindAccount = async () => {
  const accountNo = accountNoInput.value.trim();
  if (!accountNo) {
    ElMessage.warning('请输入户号');
    return;
  }
  binding.value = true;
  try {
    await loadByAccount(accountNo);
    ElMessage.success(profile.value ? '户号信息已加载' : `已记下户号 ${accountNo}（营收暂不可用，可继续手填）`);
  } catch (error: any) {
    if (!isCustomerApiNoise(error?.message)) {
      ElMessage.error(error?.message || '查询失败');
    }
  } finally {
    binding.value = false;
  }
};

const refreshAll = async () => {
  if (accountNoInput.value.trim()) await loadByAccount(accountNoInput.value.trim());
  else await lookupByPhone();
};

// 不在打开页/改电话时自动打营收接口：手填表单不打扰。
// 需要查户时点「关联 / 来电认户 / 刷新」。

const bindByAccount = async (accountNo: string) => {
  accountNoInput.value = (accountNo || '').trim();
  await bindAccount();
};

defineExpose({
  getAccountNo: () => profile.value?.accountNo || accountNoInput.value.trim(),
  getProfile: () => profile.value,
  getOutage: () => outage.value,
  getBilling: () => billing.value,
  lookupByPhone,
  bindAccount,
  bindByAccount,
  refreshAll
});
</script>

<style scoped lang="scss">
.water-account-panel {
  background: #fff;
  border: 1px solid #e6edf5;
  border-radius: 10px;
  padding: 12px;
}
.water-account-panel.compact {
  padding: 0;
  border: 0;
  border-radius: 0;
  background: transparent;
}
.water-account-panel.compact .bind-form :deep(.el-form-item) {
  margin-bottom: 0;
  flex: 0 1 auto;
  min-width: 0;
}
.water-account-panel.compact .bind-form :deep(.el-form-item__label) {
  font-size: 12px;
  color: #667085;
}
.water-account-panel.compact .bind-form :deep(.el-form-item__content) {
  min-width: 0;
}
.water-account-panel.compact .bind-row {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  justify-content: flex-start;
  gap: 8px;
}
.water-account-panel.compact .account-item {
  width: 220px;
  max-width: 40vw;
  flex: 0 0 220px;
}
.water-account-panel.compact .account-item.need-fill :deep(.el-input__wrapper) {
  box-shadow: 0 0 0 1px #f59e0b inset;
  background: #fffbeb;
}
.water-account-panel.compact .bind-actions {
  display: inline-flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
  padding-bottom: 0;
}
.water-account-panel.compact .bind-actions .el-button {
  margin: 0;
  height: 28px;
  padding: 0 10px;
}
.section-head {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 10px;
}
.section-title strong {
  display: block;
  font-size: 15px;
}
.section-title span {
  color: var(--el-text-color-secondary);
  font-size: 12px;
}
.bind-row {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 10px;
  align-items: end;
}
.bind-row.compact {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
}
.bind-row.compact .account-item {
  margin-bottom: 0;
  width: 220px;
  max-width: 40vw;
  flex: 0 0 220px;
  min-width: 140px;
}
.bind-actions {
  display: flex;
  align-items: end;
  gap: 8px;
  padding-bottom: 18px;
}
.bind-actions.compact {
  display: inline-flex;
  align-items: center;
  padding-bottom: 0;
  flex-wrap: nowrap;
  flex-shrink: 0;
}
.compact-summary {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin: 4px 0 0;
  color: #4b5b76;
  font-size: 12px;
  line-height: 1.4;
}
.compact-summary .dot {
  color: #9aabc4;
}
.compact-summary .addr {
  min-width: 0;
  flex: 1 1 160px;
}
.water-tabs :deep(.el-tabs__header) {
  margin-bottom: 8px;
}
.water-tabs :deep(.el-tabs__nav-wrap::after) {
  height: 1px;
  background: #ebeef5;
}
.quiet-empty {
  margin: 4px 0 2px;
  padding: 8px 10px;
  border-radius: 6px;
  background: #f5f7fa;
  color: #7a889f;
  font-size: 12px;
  line-height: 1.5;
}
.mb-2 {
  margin-bottom: 8px;
}
.mb-3 {
  margin-bottom: 12px;
}
.mt-2 {
  margin-top: 8px;
}
@media (max-width: 900px) {
  .bind-row {
    grid-template-columns: 1fr;
  }
  .bind-actions {
    padding-bottom: 0;
  }
  .water-account-panel.compact .bind-row.compact {
    flex-wrap: wrap;
  }
  .water-account-panel.compact .account-item,
  .water-account-panel.compact .bind-row.compact .account-item {
    width: 100%;
    max-width: 100%;
    flex: 1 1 180px;
  }
}
</style>

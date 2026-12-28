import request from '@/utils/request';
import { buildDepartmentSuggestRequest, suggestWaterDepartment } from './deptSuggest';
import type { WaterDeptSuggestion } from './deptSuggest';
import type {
  WaterAccountByPhoneResult,
  WaterAccountProfile,
  WaterAccountSearchQuery,
  WaterAccountSearchRow,
  WaterApiKey,
  WaterBillingResult,
  WaterCallHandoffContext,
  WaterDepartmentNode,
  WaterDepartmentSuggestRequest,
  WaterDepartmentSuggestResult,
  WaterIntegrationConfig,
  WaterOutageResult,
  WaterProbeResult,
  WaterTicketDispatchStatus,
  WaterTicketPushRequest,
  WaterTicketPushResult
} from './types';
import { createDefaultWaterConfig, DEFAULT_FORCE_HUMAN_RULES, DEFAULT_WATER_PLATFORMS } from './types';

export * from './types';
export { buildDepartmentSuggestRequest, suggestWaterDepartment } from './deptSuggest';
export type { WaterDeptSuggestion } from './deptSuggest';

const BASE = '/api/v1/water';

const unwrap = <T>(res: any): T => (res?.data !== undefined ? res.data : res) as T;

export async function getWaterRuntimeMode(): Promise<'MOCK' | 'REAL'> {
  try {
    const res = await request({ url: `${BASE}/runtime`, method: 'get', skipErrorNotify: true } as any);
    const data = unwrap<{ mode?: string }>(res);
    return data?.mode === 'MOCK' ? 'MOCK' : 'REAL';
  } catch {
    return 'REAL';
  }
}

export async function getWaterIntegrationConfig(): Promise<WaterIntegrationConfig> {
  try {
    const res = await request({ url: `${BASE}/config`, method: 'get' });
    const raw = unwrap<WaterIntegrationConfig & { authSecretSet?: boolean; callbackSecretSet?: boolean }>(res);
    const { authSecretSet: _authSecretSet, callbackSecretSet: _callbackSecretSet, ...data } = raw;
    const defaults = createDefaultWaterConfig();
    const endpointMap = new Map((data.endpoints || []).map((item) => [item.key, item]));
    const endpoints: WaterIntegrationConfig['endpoints'] = defaults.endpoints.map((item) => ({
      ...item,
      ...(endpointMap.get(item.key) || {})
    }));
    const platformMap = new Map((data.platforms || []).map((item) => [item.code, item]));
    const platforms: NonNullable<WaterIntegrationConfig['platforms']> = (
      defaults.platforms || DEFAULT_WATER_PLATFORMS
    ).map((item) => ({
      ...item,
      ...(platformMap.get(item.code) || {})
    }));
    for (const item of data.platforms || []) {
      if (!platforms.some((p) => p.code === item.code)) platforms.push({ ...item });
    }
    const result: WaterIntegrationConfig = {
      ...defaults,
      ...data,
      platforms,
      endpoints,
      forceHumanRules: data.forceHumanRules?.length
        ? data.forceHumanRules
        : DEFAULT_FORCE_HUMAN_RULES.map((item) => ({ ...item })),
      authSecret: data.authSecret || '',
      callbackSecret: data.callbackSecret || ''
    };
    return result;
  } catch {
    const mode = await getWaterRuntimeMode();
    return { ...createDefaultWaterConfig(), mode };
  }
}

export async function updateWaterIntegrationConfig(config: WaterIntegrationConfig): Promise<WaterIntegrationConfig> {
  const res = await request({
    url: `${BASE}/config`,
    method: 'put',
    data: {
      mode: config.mode,
      baseUrl: config.baseUrl,
      timeoutMs: config.timeoutMs,
      authType: config.authType,
      authSecret: config.authSecret,
      callbackSecret: config.callbackSecret,
      platforms: config.platforms || [],
      endpoints: config.endpoints,
      forceHumanRules: config.forceHumanRules || []
    }
  });
  return unwrap<WaterIntegrationConfig>(res);
}

export async function getWaterCallHandoff(businessCallId: string, phone?: string): Promise<WaterCallHandoffContext> {
  const res = await request({
    url: `${BASE}/calls/${encodeURIComponent(businessCallId)}/handoff`,
    method: 'get',
    params: phone ? { phone } : undefined,
    skipErrorNotify: true
  } as any);
  return unwrap<WaterCallHandoffContext>(res);
}

export async function resetWaterIntegrationConfig(): Promise<WaterIntegrationConfig> {
  const res = await request({ url: `${BASE}/config/reset`, method: 'post' });
  return unwrap<WaterIntegrationConfig>(res);
}

export async function lookupAccountByPhone(
  phone: string,
  opts?: { sourceCallId?: string; district?: string }
): Promise<WaterAccountByPhoneResult> {
  const res = await request({
    url: `${BASE}/account-by-phone`,
    method: 'get',
    params: { phone, sourceCallId: opts?.sourceCallId, district: opts?.district },
    skipErrorNotify: true
  } as any);
  return unwrap(res);
}

export async function getWaterAccountProfile(
  accountNo: string,
  opts?: { sourceCallId?: string; phone?: string; district?: string }
): Promise<WaterAccountProfile> {
  const res = await request({
    url: `${BASE}/account-profile`,
    method: 'get',
    params: { accountNo, ...opts },
    skipErrorNotify: true
  } as any);
  return unwrap(res);
}

/** 用户信息检索（统一走后端 MOCK/REAL） */
export async function searchWaterAccounts(query: WaterAccountSearchQuery = {}): Promise<WaterAccountSearchRow[]> {
  const accountNos = new Set<string>();
  const accountNo = String(query.accountNo || '').trim();
  const phone = String(query.phone || '').trim();
  if (accountNo) accountNos.add(accountNo);
  if (phone) {
    try {
      const hit = await lookupAccountByPhone(phone);
      const nos = hit?.accountNos?.length ? hit.accountNos : hit?.accountNo ? [hit.accountNo] : [];
      nos.forEach((no) => {
        const account = String(no || '').trim();
        if (account) accountNos.add(account);
      });
    } catch {
      // ignore
    }
  }
  const rows: WaterAccountSearchRow[] = [];
  for (const no of accountNos) {
    try {
      const [profile, billing] = await Promise.all([getWaterAccountProfile(no), getWaterBilling(no)]);
      if (query.accountName && !String(profile.accountName || '').includes(query.accountName.trim())) continue;
      if (query.address && !String(profile.address || '').includes(query.address.trim())) continue;
      rows.push({
        accountNo: profile.accountNo,
        accountName: profile.accountName,
        balance: billing.balance || '-',
        arrearsTotal: billing.arrearsTotal || '0.00',
        reservedPhone: profile.reservedPhone,
        address: profile.address,
        region: profile.region,
        accountStatus: billing.accountStatus || '-'
      });
    } catch {
      // skip missing
    }
  }
  return rows;
}

export async function getWaterBilling(
  accountNo: string,
  channel = 'CALLCENTER',
  opts?: { sourceCallId?: string; phone?: string; district?: string }
): Promise<WaterBillingResult> {
  const res = await request({
    url: `${BASE}/billing`,
    method: 'get',
    params: { accountNo, channel, ...opts },
    skipErrorNotify: true
  } as any);
  return unwrap(res);
}

export async function getWaterOutage(
  accountNo: string,
  opts?: { sourceCallId?: string; phone?: string; district?: string }
): Promise<WaterOutageResult> {
  const res = await request({
    url: `${BASE}/outage`,
    method: 'get',
    params: { accountNo, ...opts },
    skipErrorNotify: true
  } as any);
  return unwrap(res);
}

export async function listWaterDepartments(): Promise<WaterDepartmentNode[]> {
  const res = await request({
    url: `${BASE}/departments`,
    method: 'get',
    skipErrorNotify: true
  } as any);
  return unwrap(res);
}

/** 平台传业务参数 → 客户回推荐转办部门；失败时用本地规则兜底 */
export async function suggestWaterDepartmentRemote(
  formData: Record<string, unknown> = {},
  departments: WaterDepartmentNode[] = []
): Promise<WaterDeptSuggestion | null> {
  const payload: WaterDepartmentSuggestRequest = buildDepartmentSuggestRequest(formData);
  try {
    const res = await request({
      url: `${BASE}/departments/suggest`,
      method: 'post',
      data: payload,
      headers: { repeatSubmit: false },
      skipErrorNotify: true
    } as any);
    const data = unwrap<WaterDepartmentSuggestResult>(res);
    if (data?.deptCode && data?.deptName) {
      return {
        deptCode: data.deptCode,
        deptName: data.deptName,
        reason: data.reason || '客户系统返回的转办建议'
      };
    }
  } catch {
    // fall through to local rules
  }
  return suggestWaterDepartment(formData, departments);
}

export async function pushWaterSecondaryTicket(payload: WaterTicketPushRequest): Promise<WaterTicketPushResult> {
  // 二级不通时由业务页友好提示，避免全局红字弹 ConnectException
  const res = await request({
    url: `${BASE}/tickets/push`,
    method: 'post',
    data: payload,
    skipErrorNotify: true
  } as any);
  return unwrap(res);
}

/** 正式工单未推送/失败后按工单号补推二级（服务端补全类别/录音等） */
export async function repushWaterSecondaryTicket(ticketNo: string): Promise<WaterTicketPushResult> {
  const res = await request({
    url: `${BASE}/tickets/repush`,
    method: 'post',
    params: { ticketNo },
    skipErrorNotify: true
  } as any);
  return unwrap(res);
}

/** 二级推送失败时给坐席看的文案（不暴露 ConnectException 等技术细节） */
export function secondaryPushFriendlyMessage(error?: { message?: string } | string | null): string {
  const raw = typeof error === 'string' ? error : String(error?.message || '');
  if (/ConnectException|Connection refused|timed out|Network Error|customer api failed/i.test(raw)) {
    return '二级系统暂时连不上，可稍后在工单详情重试推送';
  }
  const cleaned = raw.replace(/^customer api failed:\s*/i, '').trim();
  return cleaned || '二级暂未推送成功，可稍后在工单详情重试';
}

export async function queryWaterTicketStatus(ticketNo: string, externalTicketNo?: string): Promise<WaterTicketDispatchStatus> {
  const res = await request({
    url: `${BASE}/tickets/status`,
    method: 'get',
    params: { ticketNo, externalTicketNo },
    // 远端未配/占位地址时后端会回退本地；失败也不要全局弹错打断处理页
    skipErrorNotify: true
  } as any);
  return unwrap(res);
}

export async function getWaterDispatchStatus(ticketNo: string, externalTicketNo?: string): Promise<WaterTicketDispatchStatus | undefined> {
  const res = await request({
    url: `${BASE}/tickets/dispatch`,
    method: 'get',
    params: { ticketNo, externalTicketNo }
  });
  return unwrap(res);
}

export async function mockAdvanceDispatch(ticketNo: string): Promise<WaterTicketDispatchStatus> {
  const res = await request({
    url: `${BASE}/tickets/mock-advance`,
    method: 'post',
    params: { ticketNo }
  });
  return unwrap(res);
}

export async function probeWaterApi(
  apiKey: WaterApiKey,
  params: Record<string, unknown> = {}
): Promise<WaterProbeResult> {
  const res = await request({
    url: `${BASE}/probe`,
    method: 'post',
    data: { apiKey, params }
  });
  return unwrap(res);
}

import request from '@/utils/request';
import type {
  WaterOutageImportResult,
  WaterOutageMapUrl,
  WaterOutageNotice,
  WaterOutagePostponeRequest,
  WaterOutageQuery,
  WaterOutageReoutageRequest,
  WaterOutageRestoreRequest,
  WaterOutageSaveRequest
} from './types';

export * from './types';

const BASE = '/api/v1/water/outage-notices';

const unwrap = <T>(res: any): T => (res?.data !== undefined ? res.data : res) as T;

export async function listWaterOutageNotices(query: WaterOutageQuery = {}) {
  const res = await request({
    url: BASE,
    method: 'get',
    params: {
      templateCode: query.templateCode || undefined,
      status: query.status || undefined,
      keyword: query.keyword || undefined,
      pageNum: query.pageNum || 1,
      pageSize: query.pageSize || 20
    }
  });
  const data = res as any;
  return {
    rows: (data?.rows || data?.data?.rows || []) as WaterOutageNotice[],
    total: Number(data?.total ?? data?.data?.total ?? 0)
  };
}

export async function getWaterOutageNotice(id: number | string) {
  const res = await request({ url: `${BASE}/${id}`, method: 'get' });
  return unwrap<WaterOutageNotice>(res);
}

export async function createWaterOutageNotice(payload: WaterOutageSaveRequest) {
  const res = await request({ url: BASE, method: 'post', data: payload });
  return unwrap<WaterOutageNotice>(res);
}

export async function updateWaterOutageNotice(id: number | string, payload: WaterOutageSaveRequest) {
  const res = await request({ url: `${BASE}/${id}`, method: 'put', data: payload });
  return unwrap<WaterOutageNotice>(res);
}

export async function removeWaterOutageNotice(id: number | string) {
  await request({ url: `${BASE}/${id}`, method: 'delete' });
}

export async function activateWaterOutageNotice(id: number | string) {
  const res = await request({ url: `${BASE}/${id}/activate`, method: 'post' });
  return unwrap<WaterOutageNotice>(res);
}

export async function restoreWaterOutageNotice(id: number | string, payload?: WaterOutageRestoreRequest) {
  const res = await request({ url: `${BASE}/${id}/restore`, method: 'post', data: payload || {} });
  return unwrap<WaterOutageNotice>(res);
}

export async function postponeWaterOutageNotice(id: number | string, payload: WaterOutagePostponeRequest) {
  const res = await request({ url: `${BASE}/${id}/postpone`, method: 'post', data: payload });
  return unwrap<WaterOutageNotice>(res);
}

export async function reOutageWaterOutageNotice(id: number | string, payload: WaterOutageReoutageRequest) {
  const res = await request({ url: `${BASE}/${id}/re-outage`, method: 'post', data: payload });
  return unwrap<WaterOutageNotice>(res);
}

export async function archiveWaterOutageNotice(id: number | string) {
  const res = await request({ url: `${BASE}/${id}/archive`, method: 'post' });
  return unwrap<WaterOutageNotice>(res);
}

export async function voidWaterOutageNotice(id: number | string) {
  const res = await request({ url: `${BASE}/${id}/void`, method: 'post' });
  return unwrap<WaterOutageNotice>(res);
}

export async function publishWaterOutageNotice(id: number | string) {
  const res = await request({ url: `${BASE}/${id}/publish`, method: 'post' });
  return unwrap<WaterOutageNotice>(res);
}

export async function unpublishWaterOutageNotice(id: number | string) {
  const res = await request({ url: `${BASE}/${id}/unpublish`, method: 'post' });
  return unwrap<WaterOutageNotice>(res);
}

export async function applyWaterOutageMapCallback(
  id: number | string,
  payload: { impactScope?: string; geomJson?: string; accounts?: import('./types').WaterOutageAccountItem[] }
) {
  const res = await request({ url: `${BASE}/${id}/map-callback`, method: 'post', data: payload });
  return unwrap<WaterOutageNotice>(res);
}

export async function getWaterOutageMapUrl() {
  // GIS 内网常不可达，后端会卡住数秒；静默失败，避免页面连弹「系统接口请求超时」
  const res = await request({
    url: `${BASE}/map-url`,
    method: 'get',
    timeout: 12000,
    skipErrorNotify: true
  } as any);
  return unwrap<WaterOutageMapUrl>(res);
}

export interface WaterOutageFillResult {
  accounts: import('./types').WaterOutageAccountItem[];
  remoteReady: boolean;
  message?: string;
}

/** 按户号补全档案；remote=false 只查本系统，remote=true 查营收（单次不超过 40 户） */
export async function fillWaterOutageAccounts(accountNos: string[], remote = false) {
  const res = await request({
    url: `${BASE}/accounts/fill`,
    method: 'post',
    data: { accountNos, remote },
    timeout: 30000,
    headers: { repeatSubmit: false },
    skipErrorNotify: true
  } as any);
  return unwrap<WaterOutageFillResult>(res);
}

export async function previewWaterOutageImport(file: File) {
  const form = new FormData();
  form.append('file', file);
  const res = await request({
    url: `${BASE}/import-preview`,
    method: 'post',
    data: form,
    headers: { 'Content-Type': 'multipart/form-data' }
  });
  return unwrap<WaterOutageImportResult>(res);
}

export async function importWaterOutageAccounts(id: number | string, file: File) {
  const form = new FormData();
  form.append('file', file);
  const res = await request({
    url: `${BASE}/${id}/accounts/import`,
    method: 'post',
    data: form,
    headers: { 'Content-Type': 'multipart/form-data' }
  });
  return unwrap<WaterOutageNotice>(res);
}

export function downloadWaterOutageImportTemplate() {
  return request({
    url: `${BASE}/import-template`,
    method: 'get',
    responseType: 'blob'
  });
}

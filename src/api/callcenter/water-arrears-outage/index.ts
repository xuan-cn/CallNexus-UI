import request from '@/utils/request';
import type {
  WaterArrearsOutage,
  WaterArrearsOutageImportResult,
  WaterArrearsOutageQuery,
  WaterArrearsOutageSaveRequest
} from './types';

export * from './types';

const BASE = '/api/v1/water/arrears-outages';
const unwrap = <T>(res: any): T => (res?.data !== undefined ? res.data : res) as T;

export async function listWaterArrearsOutages(query: WaterArrearsOutageQuery = {}) {
  const res = await request({
    url: BASE,
    method: 'get',
    params: {
      keyword: query.keyword || undefined,
      status: query.status || undefined,
      accountNo: query.accountNo || undefined,
      pageNum: query.pageNum || 1,
      pageSize: query.pageSize || 20
    }
  });
  const data = res as any;
  return {
    rows: (data?.rows || data?.data?.rows || []) as WaterArrearsOutage[],
    total: Number(data?.total ?? data?.data?.total ?? 0)
  };
}

export async function getWaterArrearsOutage(id: number | string) {
  const res = await request({ url: `${BASE}/${id}`, method: 'get' });
  return unwrap<WaterArrearsOutage>(res);
}

export async function createWaterArrearsOutage(payload: WaterArrearsOutageSaveRequest) {
  const res = await request({ url: BASE, method: 'post', data: payload });
  return unwrap<WaterArrearsOutage>(res);
}

export async function updateWaterArrearsOutage(id: number | string, payload: WaterArrearsOutageSaveRequest) {
  const res = await request({ url: `${BASE}/${id}`, method: 'put', data: payload });
  return unwrap<WaterArrearsOutage>(res);
}

export async function removeWaterArrearsOutage(id: number | string) {
  await request({ url: `${BASE}/${id}`, method: 'delete' });
}

export async function batchRemoveWaterArrearsOutages(ids: Array<number | string>) {
  await request({ url: `${BASE}/batch-remove`, method: 'post', data: ids });
}

export async function restoreWaterArrearsOutage(id: number | string) {
  const res = await request({ url: `${BASE}/${id}/restore`, method: 'post' });
  return unwrap<WaterArrearsOutage>(res);
}

export async function batchRestoreWaterArrearsOutages(ids: Array<number | string>) {
  const res = await request({ url: `${BASE}/batch-restore`, method: 'post', data: ids });
  return unwrap<number>(res);
}

export async function voidWaterArrearsOutage(id: number | string) {
  const res = await request({ url: `${BASE}/${id}/void`, method: 'post' });
  return unwrap<WaterArrearsOutage>(res);
}

export async function previewWaterArrearsOutageImport(file: File) {
  const form = new FormData();
  form.append('file', file);
  const res = await request({
    url: `${BASE}/import-preview`,
    method: 'post',
    data: form,
    headers: { 'Content-Type': 'multipart/form-data' }
  });
  return unwrap<WaterArrearsOutageImportResult>(res);
}

export async function commitWaterArrearsOutageImport(payload: {
  mode: 'append' | 'replace';
  rows: WaterArrearsOutageSaveRequest[];
}) {
  const res = await request({ url: `${BASE}/import-commit`, method: 'post', data: payload });
  return unwrap<number>(res);
}

export function downloadWaterArrearsOutageImportTemplate() {
  return request({
    url: `${BASE}/import-template`,
    method: 'get',
    responseType: 'blob'
  });
}

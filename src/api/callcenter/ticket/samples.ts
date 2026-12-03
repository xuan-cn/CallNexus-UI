import request from '@/utils/request';

const base = '/api/v1/ticket-samples';
export interface TicketSample {
  id: string;
  sourceKey: string;
  templateId: string;
  categoryField: string;
  topicField: string;
  originalCategory: string;
  originalTopic: string;
  originalDepartment: string;
  region: string;
  sampleText: string;
  categoryValue?: string;
  topicValue?: string;
  departmentId?: string;
  classificationApproved: boolean;
  departmentApproved: boolean;
  withdrawn: boolean;
  version: number;
}
export interface SampleImportResult {
  total: number;
  invalid: number;
  duplicates: number;
  unresolved: number;
  inserted: number;
  rows: { row: number; category: string; topic: string; department: string; needsMapping: boolean }[];
}
export type SampleAction = 'SAVE' | 'CLASSIFY' | 'DEPARTMENT' | 'WITHDRAW' | 'REOPEN';
export type SampleBatchAction = 'CLASSIFY' | 'DEPARTMENT';
export interface SampleFilter {
  templateId?: string;
  sourceKey?: string;
  status?: string;
}
export interface SampleBatchPreview {
  total: number;
  upperId: string;
}
export interface SampleBatchFailure {
  id: string;
  sourceKey: string;
  message: string;
}
export interface SampleBatchSlice {
  nextId: string;
  hasMore: boolean;
  success: number;
  failed: number;
  failures: SampleBatchFailure[];
}
export interface SampleBatchResult {
  success: number;
  failed: number;
  rows: { id: string; success: boolean; message: string }[];
}

export const listTicketSamples = (params: SampleFilter & { pageNum: number; pageSize: number }) =>
  request<{ total: number; rows: TicketSample[] }>({ url: base, method: 'get', params });
export const listSampleDepartments = () => request<{ id: string; name: string }[]>({ url: base + '/departments', method: 'get' });
export const batchReviewSamples = (action: SampleBatchAction, items: Pick<TicketSample, 'id' | 'version'>[], redactionChecked: boolean) =>
  request<SampleBatchResult>({ url: base + '/batch-review', method: 'post', data: { action, items, redactionChecked } });
export const previewSampleBatch = (params: SampleFilter & { action: SampleBatchAction }) =>
  request<SampleBatchPreview>({ url: base + '/batch-review/scope', method: 'get', params });
export const reviewSampleBatchSlice = (
  data: SampleFilter & {
    action: SampleBatchAction;
    redactionChecked: boolean;
    departmentChecked: boolean;
    upperId: string;
    afterId: string;
  }
) => request<SampleBatchSlice>({ url: base + '/batch-review/scope', method: 'post', data });
export const uploadSampleFile = (data: FormData, upload: boolean) =>
  request<SampleImportResult>({ url: base + (upload ? '/import' : '/preview'), method: 'post', data, headers: { repeatSubmit: false } });
export const updateTicketSample = (sample: TicketSample, action: SampleAction, redactionChecked: boolean) =>
  request({
    url: base + '/' + sample.id,
    method: 'put',
    data: {
      categoryValue: sample.categoryValue,
      topicValue: sample.topicValue,
      departmentId: sample.departmentId,
      sampleText: sample.sampleText,
      version: sample.version,
      action,
      redactionChecked
    }
  });

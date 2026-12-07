import request from '@/utils/request';
import { AxiosPromise } from 'axios';
import { IvrCallerNumberList, IvrFlowForm, IvrFlowVersionVO, IvrFlowVO } from './types';

const callerListsUrl = '/api/v1/ivr-caller-number-lists';
export const listIvrCallerNumberOptions = (): AxiosPromise<IvrCallerNumberList[]> =>
  request({ url: `${callerListsUrl}/options`, method: 'get' });
export const listIvrCallerNumbers = (): AxiosPromise<IvrCallerNumberList[]> =>
  request({ url: callerListsUrl, method: 'get' });
export const saveIvrCallerNumbers = ({ id, ...data }: IvrCallerNumberList) =>
  request({ url: id == null ? callerListsUrl : `${callerListsUrl}/${id}`, method: id == null ? 'post' : 'put', data });

export const listIvrFlows = (options?: { silent?: boolean }): AxiosPromise<IvrFlowVO[]> =>
  request({ url: '/api/v1/ivr-flows', method: 'get', skipErrorNotify: options?.silent } as any);

export const pageIvrFlows = (params: PageQuery): AxiosPromise<IvrFlowVO[]> =>
  request({ url: '/api/v1/ivr-flows/page', method: 'get', params });

export const getIvrFlow = (id: string | number): AxiosPromise<IvrFlowVO> =>
  request({ url: `/api/v1/ivr-flows/${id}`, method: 'get' });

export const listIvrFlowVersions = (id: string | number): AxiosPromise<IvrFlowVersionVO[]> =>
  request({ url: `/api/v1/ivr-flows/${id}/versions`, method: 'get' });

export const getIvrFlowVersion = (id: string | number, versionNo: number): AxiosPromise<IvrFlowVersionVO> =>
  request({ url: `/api/v1/ivr-flows/${id}/versions/${versionNo}`, method: 'get' });

export const createIvrFlow = (data: IvrFlowForm) =>
  request({ url: '/api/v1/ivr-flows', method: 'post', data });

export const updateIvrFlow = (data: IvrFlowForm) =>
  request({ url: `/api/v1/ivr-flows/${data.id}`, method: 'put', data });

export const publishIvrFlow = (id: string | number) =>
  request({ url: `/api/v1/ivr-flows/${id}/publish`, method: 'post' });

export const unpublishIvrFlow = (id: string | number) =>
  request({ url: `/api/v1/ivr-flows/${id}/unpublish`, method: 'post' });

export const rollbackIvrFlowVersion = (id: string | number, versionNo: number) =>
  request({ url: `/api/v1/ivr-flows/${id}/versions/${versionNo}/rollback`, method: 'post' });

export const deleteIvrFlow = (id: string | number) =>
  request({ url: `/api/v1/ivr-flows/${id}`, method: 'delete' });

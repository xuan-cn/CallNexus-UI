import request from '@/utils/request';
import { AxiosPromise } from 'axios';

export interface HomeTicketNodeCount {
  /** 当前节点：未推送|待签收|…|办结|终止 */
  node: string;
  count: number;
}

export interface HomeBusinessOverview {
  customerTotal: number;
  customerPeriodNew: number;
  customerUnassigned: number;
  ticketTotal: number;
  ticketSimple: number;
  /** 正式工单合计（二级 + 内部） */
  ticketFormal: number;
  /** 正式·二级推送 */
  ticketFormalSecondary?: number;
  /** 正式·内部本地 */
  ticketFormalInternal?: number;
  ticketGov: number;
  ticketOpen: number;
  ticketProcessing: number;
  ticketResolved: number;
  ticketClosed: number;
  ticketPeriodNew: number;
  ticketVisitPending: number;
  ticketFlowPending: number;
  ticketResolvePending: number;
  /** 正式工单按当前节点存量 */
  ticketNodes?: HomeTicketNodeCount[];
  inboundCount: number;
  outboundCount: number;
  answeredCount: number;
  answerRate: number;
  agentAnswerCount: number;
  autoCallbackCount: number;
  aiAnswerCount: number;
  aiTicketCount: number;
  aiTransferCount: number;
  outboundTaskTotal: number;
  outboundTaskCompleted: number;
  outboundCompletionRate: number;
  voicemailPending: number;
}

/** GET /api/v1/callcenter/home/overview */
export const getHomeBusinessOverview = (params?: {
  beginDate?: string;
  endDate?: string;
}): AxiosPromise<HomeBusinessOverview> => {
  return request({
    url: '/api/v1/callcenter/home/overview',
    method: 'get',
    params
  });
};

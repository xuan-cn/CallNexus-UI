import { useEventBus } from '@vueuse/core';

export interface AgentDialRequest {
  destination: string;
  customerId?: string | number;
  source?: 'CUSTOMER_DETAIL' | 'CUSTOMER_LIST' | 'CALL_RECORD' | 'MISSED_CALL' | 'TICKET_MANUAL_VISIT';
}

const AGENT_DIAL_EVENT = Symbol('callnexus-agent-dial');

export const useAgentDialBus = () => useEventBus<AgentDialRequest>(AGENT_DIAL_EVENT);

/** 人工回访外呼：优先来电号码，其次表单联系电话 */
export const resolveTicketVisitPhone = (ticket?: {
  callerNumber?: string | null;
  formData?: Record<string, unknown> | null;
} | null): string => {
  if (!ticket) return '';
  const form = ticket.formData || {};
  const candidates = [
    ticket.callerNumber,
    form.contactPhone,
    form.phone,
    form.callerNumber,
    form.联系电话
  ];
  for (const item of candidates) {
    const text = String(item ?? '')
      .trim()
      .replace(/\s+/g, '');
    if (text && text !== '-') return text;
  }
  return '';
};

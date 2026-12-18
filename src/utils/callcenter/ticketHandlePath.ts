/** Formal ticket handle path: secondary push vs in-system nodes */

export const TICKET_HANDLE_SECONDARY = 'SECONDARY';
export const TICKET_HANDLE_INTERNAL = 'INTERNAL';

/** Exact system dept name that triggers secondary push */
export const PIPE_NETWORK_DEPT_NAME = '管网管理部';

/** 内部工单环节（对齐二级）：待签收 → 已签收 → 派工 → 进场 → 处理中 → 上报 → 办结 */
export const INTERNAL_DISPATCH_STEPS = ['待签收', '已签收', '派工', '进场', '处理中', '上报', '办结'] as const;

export type TicketHandlePath = typeof TICKET_HANDLE_SECONDARY | typeof TICKET_HANDLE_INTERNAL;

export function isPipeNetworkDept(deptName?: string | null): boolean {
  return String(deptName || '').trim() === PIPE_NETWORK_DEPT_NAME;
}

export function resolveHandlePath(deptName?: string | null): TicketHandlePath {
  return isPipeNetworkDept(deptName) ? TICKET_HANDLE_SECONDARY : TICKET_HANDLE_INTERNAL;
}

export function isInternalHandlePath(handlePath?: string | null): boolean {
  return String(handlePath || '').trim().toUpperCase() === TICKET_HANDLE_INTERNAL;
}

export function isSecondaryHandlePath(handlePath?: string | null): boolean {
  const path = String(handlePath || '').trim().toUpperCase();
  return !path || path === TICKET_HANDLE_SECONDARY;
}

/** 列表/统计展示：二级推送 | 内部办理 */
export function handlePathLabel(handlePath?: string | null): string {
  return isInternalHandlePath(handlePath) ? '内部办理' : '二级推送';
}

export function handlePathTagType(handlePath?: string | null): 'success' | 'warning' | 'info' {
  return isInternalHandlePath(handlePath) ? 'success' : 'warning';
}

/** Map legacy internal node names for display */
export function normalizeInternalNode(nodeName?: string | null): string {
  const n = String(nodeName || '').trim();
  if (!n || n === '待接单' || n === '已驳回') return '待签收';
  if (n === '待审批') return '已签收';
  return n;
}

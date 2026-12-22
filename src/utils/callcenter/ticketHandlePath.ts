/** Formal ticket handle path: secondary push vs in-system nodes */

export const TICKET_HANDLE_SECONDARY = 'SECONDARY';
export const TICKET_HANDLE_INTERNAL = 'INTERNAL';
export const BIZ_ADMIN_ROLE_KEY = 'bizadmin';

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

function normalizeDeptName(name?: string | null): string {
  return String(name || '')
    .trim()
    .replace(/[/\\]+\s*$/, '')
    .trim();
}

function roleKeys(roles?: Array<string> | null): string[] {
  return (roles || []).map((role) => String(role || '').trim().toLowerCase()).filter(Boolean);
}

/** 超管、业务管理员可查看全部内部工单 */
export function canViewAllInternalTickets(roles?: Array<string> | null): boolean {
  const keys = roleKeys(roles);
  return keys.includes('superadmin') || keys.includes(BIZ_ADMIN_ROLE_KEY);
}

/**
 * 内部工单办理：仅超管或转办部门人员。
 * 业务管理员默认可看不可办；若本人就在转办部门，仍按部门人员办理。
 */
export function canOperateInternalTicket(options: {
  handlePath?: string | null;
  assignDeptName?: string | null;
  assignDeptCode?: string | number | null;
  roles?: Array<string> | null;
  deptId?: string | number | null;
  deptName?: string | null;
}): boolean {
  if (isPipeNetworkDept(options.assignDeptName) || !isInternalHandlePath(options.handlePath)) {
    return true;
  }
  if (roleKeys(options.roles).includes('superadmin')) {
    return true;
  }
  const assignCode = String(options.assignDeptCode ?? '').trim();
  const deptId = options.deptId == null || options.deptId === '' ? '' : String(options.deptId);
  if (assignCode && deptId && assignCode === deptId) {
    return true;
  }
  const assignName = normalizeDeptName(options.assignDeptName);
  const deptName = normalizeDeptName(options.deptName);
  return Boolean(assignName && deptName && assignName === deptName);
}

/** Map legacy internal node names for display */
export function normalizeInternalNode(nodeName?: string | null): string {
  const n = String(nodeName || '').trim();
  if (!n || n === '待接单' || n === '已驳回') return '待签收';
  if (n === '待审批') return '已签收';
  return n;
}

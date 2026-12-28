/** Formal ticket handle path: secondary push vs in-system nodes */

export const TICKET_HANDLE_SECONDARY = 'SECONDARY';
export const TICKET_HANDLE_INTERNAL = 'INTERNAL';
export const BIZ_ADMIN_ROLE_KEY = 'bizadmin';

/** Exact system dept name that triggers secondary push */
export const PIPE_NETWORK_DEPT_NAME = '管网管理部';

/** 内部工单环节：派单 → 待签收 → 已签收 → 派工 → 进场 → 处理中 → 处理完毕 → 上报 → 办结 */
export const INTERNAL_DISPATCH_STEPS = [
  '派单',
  '待签收',
  '已签收',
  '派工',
  '进场',
  '处理中',
  '处理完毕',
  '上报',
  '办结'
] as const;

export function formatNamePhone(name?: string | null, phone?: string | null): string {
  const n = String(name || '').trim();
  const p = String(phone || '').trim();
  if (!n && !p) return '-';
  if (!p) return n;
  if (!n) return p;
  if (n.includes('（') && n.includes('）')) return n;
  return `${n}（${p}）`;
}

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

type InternalDeptOptions = {
  handlePath?: string | null;
  assignDeptName?: string | null;
  assignDeptCode?: string | number | null;
  createDept?: string | number | null;
  createBy?: string | number | null;
  roles?: Array<string> | null;
  deptId?: string | number | null;
  deptName?: string | null;
  userId?: string | number | null;
};

function sameId(left?: string | number | null, right?: string | number | null): boolean {
  if (left == null || left === '' || right == null || right === '') return false;
  return String(left) === String(right);
}

/**
 * 内部工单办理中间环节：仅超管或转办部门人员。
 * 业务管理员默认可看不可办；若本人就在转办部门，仍按部门人员办理。
 */
export function canOperateInternalTicket(options: InternalDeptOptions): boolean {
  if (isPipeNetworkDept(options.assignDeptName) || !isInternalHandlePath(options.handlePath)) {
    return true;
  }
  if (roleKeys(options.roles).includes('superadmin')) {
    return true;
  }
  if (sameId(options.assignDeptCode, options.deptId)) {
    return true;
  }
  const assignName = normalizeDeptName(options.assignDeptName);
  const deptName = normalizeDeptName(options.deptName);
  return Boolean(assignName && deptName && assignName === deptName);
}

/** 内部工单创建/办结：超管或坐席部门（与建单人同一部门）。 */
export function canCloseInternalTicket(options: InternalDeptOptions): boolean {
  if (isPipeNetworkDept(options.assignDeptName) || !isInternalHandlePath(options.handlePath)) {
    return true;
  }
  if (roleKeys(options.roles).includes('superadmin')) {
    return true;
  }
  if (sameId(options.createBy, options.userId)) {
    return true;
  }
  return sameId(options.createDept, options.deptId);
}

/** 列表进入处理页：转办部门办理，或坐席部门办结/催办。 */
export function canAccessInternalTicket(options: InternalDeptOptions): boolean {
  return canOperateInternalTicket(options) || canCloseInternalTicket(options);
}

/** Map legacy internal node names for display */
export function normalizeInternalNode(nodeName?: string | null): string {
  const n = String(nodeName || '').trim();
  if (!n || n === '待接单' || n === '已驳回') return '待签收';
  if (n === '待审批') return '已签收';
  return n;
}

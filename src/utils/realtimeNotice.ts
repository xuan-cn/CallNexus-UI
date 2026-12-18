import { ElNotification } from 'element-plus';
import { useNoticeStore } from '@/store/modules/notice';
import { useUserStore } from '@/store/modules/user';
import router from '@/router';

type RealtimeNotice = {
  type?: string;
  eventId?: string;
  ticketId?: string | number;
  ticketNo?: string;
  ticketKind?: string;
  draftId?: string | number;
  title?: string;
  createBy?: string | number;
  message?: string;
  overdue?: boolean;
};

/** 已知业务通知优先用前端中文拼文案，避免后端源文件编码导致铃铛乱码。 */
function looksMojibake(text: string): boolean {
  if (!text) return true;
  // 典型乱码：锟斤拷 / Â / Ã / ä¸ / æ–° 等
  return /锟斤拷|Ã.|Â.|æ.|å.|ä¸|ç.|é.|å/.test(text) || /[\u00c0-\u00ff]{2,}/.test(text);
}

function ticketKindLabel(kind?: string): string {
  const key = String(kind || '')
    .trim()
    .toLowerCase();
  if (key === 'simple' || key === 'feedback') return '简易工单';
  return '正式工单';
}

/** 解析业务站内通知（工单创建/时限等），写入铃铛并弹出提示。 */
export function ingestRealtimeNotice(raw: string, source = 'Realtime'): boolean {
  if (!raw || raw.includes('ping')) return false;

  let noticeMessage = raw;
  let noticePath: string | undefined;
  let eventId: string | undefined;
  let title = '消息';
  let duration = 3000;

  try {
    const event = JSON.parse(raw) as RealtimeNotice & Record<string, unknown>;
    if (typeof event.type === 'string' && event.type.startsWith('CALL_')) {
      return false;
    }

    if (event.type === 'TICKET_CREATED' && event.ticketId) {
      // 建单人自己不弹，减少噪声
      const createBy = event.createBy == null ? '' : String(event.createBy);
      const myId = String(useUserStore().userId || '');
      if (createBy && myId && createBy === myId) {
        return true;
      }
      eventId = typeof event.eventId === 'string' ? event.eventId : `ticket-created:${event.ticketId}`;
      const ticketNo = String(event.ticketNo || event.ticketId);
      const built = `新工单 ${ticketNo}（${ticketKindLabel(event.ticketKind)}）`;
      const serverMsg = typeof event.message === 'string' ? event.message.trim() : '';
      noticeMessage = serverMsg && !looksMojibake(serverMsg) ? serverMsg : built;
      noticePath = `/callcenter/ticket/process/${encodeURIComponent(String(event.ticketId))}`;
      title = '新工单通知（点击查看）';
      duration = 6000;
    } else if (event.type === 'TICKET_DEADLINE_REMINDER' && event.ticketId) {
      eventId = typeof event.eventId === 'string' ? event.eventId : undefined;
      const ticketNo = String(event.ticketNo || event.ticketId);
      const built = event.overdue
        ? `工单【${ticketNo}】已超过办结时限，请尽快处理。`
        : `工单【${ticketNo}】即将到期，请及时处理。`;
      const serverMsg = typeof event.message === 'string' ? event.message.trim() : '';
      noticeMessage = serverMsg && !looksMojibake(serverMsg) ? serverMsg : built;
      noticePath = `/callcenter/ticket/process/${encodeURIComponent(String(event.ticketId))}`;
      title = '工单时限提醒（点击查看）';
      duration = 8000;
    } else if (
      (event.type === 'TICKET_INTERNAL_ASSIGN_DEPT' || event.type === 'TICKET_INTERNAL_ASSIGN_HANDLER') &&
      event.ticketId
    ) {
      eventId = typeof event.eventId === 'string' ? event.eventId : `ticket-internal:${event.type}:${event.ticketId}`;
      const ticketNo = String(event.ticketNo || event.ticketId);
      const deptName = typeof event.assignDeptName === 'string' ? event.assignDeptName.trim() : '';
      const built =
        event.type === 'TICKET_INTERNAL_ASSIGN_HANDLER'
          ? `内部工单 ${ticketNo} 已派工给您，请及时办理`
          : `内部工单 ${ticketNo}${deptName ? ` 已交办「${deptName}」` : ''}，请签收办理`;
      const serverMsg = typeof event.message === 'string' ? event.message.trim() : '';
      noticeMessage = serverMsg && !looksMojibake(serverMsg) ? serverMsg : built;
      noticePath = `/callcenter/ticket/process/${encodeURIComponent(String(event.ticketId))}`;
      title =
        event.type === 'TICKET_INTERNAL_ASSIGN_HANDLER'
          ? '内部工单派工（点击办理）'
          : '内部工单交办（点击签收）';
      duration = 8000;
    } else if (event.type === 'AI_TICKET_DRAFT_READY' && event.draftId) {
      eventId = typeof event.eventId === 'string' ? event.eventId : `ai-draft-ready:${event.draftId}`;
      const draftTitle = typeof event.title === 'string' && event.title.trim() ? event.title.trim() : String(event.draftId);
      const built = `新智能体草稿待处理：${draftTitle}`;
      const serverMsg = typeof event.message === 'string' ? event.message.trim() : '';
      noticeMessage = serverMsg && !looksMojibake(serverMsg) ? serverMsg : built;
      // 走静态路由 /callcenter/ticket，避免动态菜单父路径差异导致 404
      noticePath = `/callcenter/ticket?ticketKind=aiDrafts`;
      title = '智能体草稿待审（点击处理）';
      duration = 8000;
    } else if (typeof event.message === 'string' && event.message.trim()) {
      // 兼容其它 JSON 通知：只展示中文 message，避免铃铛露出整段 JSON
      eventId = typeof event.eventId === 'string' ? event.eventId : undefined;
      noticeMessage = looksMojibake(event.message) ? '收到一条新消息' : event.message;
      if (event.ticketId) {
        noticePath = `/callcenter/ticket/process/${encodeURIComponent(String(event.ticketId))}`;
      }
    }
  } catch {
    // 非 JSON 继续按普通文本通知
    if (looksMojibake(noticeMessage)) {
      noticeMessage = '收到一条新消息';
    }
  }

  const noticeStore = useNoticeStore();
  if (eventId && noticeStore.state.notices.some((notice) => notice.eventId === eventId)) {
    return true;
  }

  noticeStore.addNotice({
    eventId,
    message: noticeMessage,
    read: false,
    time: new Date().toLocaleString(),
    path: noticePath
  });

  ElNotification({
    title,
    message: noticeMessage,
    type: 'success',
    duration,
    onClick: noticePath ? () => void router.push(noticePath) : undefined
  });

  if (import.meta.env.DEV) {
    console.debug(`[CallNexus][${source}] 站内通知`, noticeMessage);
  }
  return true;
}

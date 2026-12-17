import { ElNotification } from 'element-plus';
import { useNoticeStore } from '@/store/modules/notice';
import { useUserStore } from '@/store/modules/user';
import router from '@/router';

type RealtimeNotice = {
  type?: string;
  eventId?: string;
  ticketId?: string | number;
  draftId?: string | number;
  title?: string;
  createBy?: string | number;
  message?: string;
};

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
      noticeMessage = typeof event.message === 'string' && event.message.trim() ? event.message : `新工单 ${event.ticketId}`;
      noticePath = `/callcenter/ticket/process/${encodeURIComponent(String(event.ticketId))}`;
      title = '新工单通知（点击查看）';
      duration = 6000;
    } else if (event.type === 'TICKET_DEADLINE_REMINDER' && event.ticketId) {
      eventId = typeof event.eventId === 'string' ? event.eventId : undefined;
      noticeMessage = typeof event.message === 'string' ? event.message : raw;
      noticePath = `/callcenter/ticket?id=${encodeURIComponent(String(event.ticketId))}`;
      title = '工单时限提醒（点击查看）';
      duration = 8000;
    } else if (event.type === 'AI_TICKET_DRAFT_READY' && event.draftId) {
      eventId = typeof event.eventId === 'string' ? event.eventId : `ai-draft-ready:${event.draftId}`;
      noticeMessage =
        typeof event.message === 'string' && event.message.trim()
          ? event.message
          : `新智能体草稿待处理：${event.title || event.draftId}`;
      noticePath = `/callcenter/ticket-ai-drafts?status=PENDING_REVIEW`;
      title = '智能体草稿待审（点击处理）';
      duration = 8000;
    } else if (typeof event.message === 'string' && event.message.trim()) {
      // 兼容其它 JSON 通知：只展示中文 message，避免铃铛露出整段 JSON
      eventId = typeof event.eventId === 'string' ? event.eventId : undefined;
      noticeMessage = event.message;
      if (event.ticketId) {
        noticePath = `/callcenter/ticket/process/${encodeURIComponent(String(event.ticketId))}`;
      }
    }
  } catch {
    // 非 JSON 继续按普通文本通知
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
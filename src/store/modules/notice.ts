import { defineStore } from 'pinia';
import { reactive } from 'vue';

interface NoticeItem {
  eventId?: string;
  title?: string;
  read: boolean;
  message: any;
  time: string;
  path?: string;
}

const STORAGE_KEY = 'callnexus.notices.v1';
const MAX_NOTICES = 50;

function loadNotices(): NoticeItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item) => item && typeof item === 'object' && typeof item.message === 'string')
      .slice(-MAX_NOTICES) as NoticeItem[];
  } catch {
    return [];
  }
}

function saveNotices(notices: NoticeItem[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(notices.slice(-MAX_NOTICES)));
  } catch {
    // ignore quota / private mode
  }
}

export const useNoticeStore = defineStore('notice', () => {
  const state = reactive({
    notices: loadNotices() as NoticeItem[]
  });

  const persist = () => saveNotices(state.notices);

  const addNotice = (notice: NoticeItem) => {
    if (notice.eventId && state.notices.some((item) => item.eventId === notice.eventId)) {
      return;
    }
    state.notices.push(notice);
    if (state.notices.length > MAX_NOTICES) {
      state.notices.splice(0, state.notices.length - MAX_NOTICES);
    }
    persist();
  };

  const removeNotice = (notice: NoticeItem) => {
    const index = state.notices.indexOf(notice);
    if (index >= 0) {
      state.notices.splice(index, 1);
      persist();
    }
  };

  const readAll = () => {
    state.notices.forEach((item: NoticeItem) => {
      item.read = true;
    });
    persist();
  };

  const clearNotice = () => {
    state.notices = [];
    persist();
  };

  return {
    state,
    addNotice,
    removeNotice,
    readAll,
    clearNotice,
    persist
  };
});

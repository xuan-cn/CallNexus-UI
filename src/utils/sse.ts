import { getToken } from '@/utils/auth';
import { dispatchCallEvent } from '@/utils/websocket';
import { ingestRealtimeNotice } from '@/utils/realtimeNotice';

let initialized = false;

// 初始化
export const initSSE = (url: any) => {
  if (import.meta.env.VITE_APP_SSE === 'false' || initialized) {
    return;
  }
  initialized = true;

  url = url + '?Authorization=Bearer ' + getToken() + '&clientid=' + import.meta.env.VITE_APP_CLIENT_ID;
  const { data, error, close } = useEventSource(url, [], {
    autoReconnect: {
      retries: 5,
      delay: 5000,
      onFailed() {
        console.log('Failed to connect after 5 retries');
      }
    }
  });
  if (import.meta.hot) {
    import.meta.hot.dispose(() => {
      close();
      initialized = false;
    });
  }

  watch(error, () => {
    console.log('SSE connection error:', error.value);
    error.value = null;
  });

  watch(data, () => {
    if (!data.value) return;
    try {
      const event = JSON.parse(data.value) as Record<string, unknown>;
      if (dispatchCallEvent(event, 'SSE')) {
        data.value = null;
        return;
      }
    } catch {
      // 非 JSON 交给站内通知
    }
    ingestRealtimeNotice(data.value, 'SSE');
    data.value = null;
  });
};

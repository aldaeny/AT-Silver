import { supabase } from './supabase';

const SESSION_KEY = 'ats-session-id';
let visitTrackingStarted = false;

export type StoreEventName =
  | 'page_view'
  | 'open_product'
  | 'add_to_cart'
  | 'start_checkout'
  | 'place_order';

function readSessionId(): string {
  try {
    let id = localStorage.getItem(SESSION_KEY);
    if (!id || !/^[a-zA-Z0-9-]{8,64}$/.test(id)) {
      id =
        typeof crypto !== 'undefined' && 'randomUUID' in crypto
          ? crypto.randomUUID()
          : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 14)}`;
      localStorage.setItem(SESSION_KEY, id);
    }
    return id;
  } catch {
    return '';
  }
}

/** يسجّل حدثاً في المتجر بصمت: لا يعطّل أي تفاعل إذا تعذر الاتصال. */
export function trackStoreEvent(
  event: StoreEventName,
  options: { productId?: string | null; lcpMs?: number } = {},
) {
  if (!supabase) return;
  const session = readSessionId();
  if (!session) return;
  try {
    const path =
      typeof window !== 'undefined'
        ? `${window.location.pathname}${window.location.search}`.slice(0, 180)
        : '';
    void supabase
      .rpc('log_store_event', {
        p_session: session,
        p_event: event,
        p_product_id: options.productId || null,
        p_path: path,
        p_lcp_ms: typeof options.lcpMs === 'number' ? Math.round(options.lcpMs) : null,
      })
      .then(
        () => undefined,
        () => undefined,
      );
  } catch {
    /* قياس صامت */
  }
}

/** يسجّل زيارة واحدة لكل تحميل صفحة مع زمن أكبر عنصر ظاهر (LCP) إن توفّر. */
export function initStoreVisitTracking() {
  if (visitTrackingStarted) return;
  visitTrackingStarted = true;
  let sent = false;
  let lastLcp: number | undefined;
  const send = () => {
    if (sent) return;
    sent = true;
    trackStoreEvent('page_view', { lcpMs: lastLcp });
  };
  try {
    if (typeof PerformanceObserver !== 'undefined') {
      const observer = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (Number.isFinite(entry.startTime) && entry.startTime > 0) {
            lastLcp = Math.round(entry.startTime);
          }
        }
      });
      observer.observe({ type: 'largest-contentful-paint', buffered: true });
      const flush = () => {
        window.setTimeout(() => {
          observer.disconnect();
          send();
        }, 1400);
      };
      if (document.readyState === 'complete') flush();
      else window.addEventListener('load', flush, { once: true });
    }
  } catch {
    /* المتصفح لا يدعم قياس LCP */
  }
  window.setTimeout(send, 8000);
}

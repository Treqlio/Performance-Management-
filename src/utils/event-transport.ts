import type { AnalyticsEvent, AnalyticsProperties } from "./analytics";
import { getVisitorId, getSessionId } from "./tracking-identity";
import { getUtmParams } from "./utm-persistence";

export interface QueuedEvent {
  eventId: string;
  event: AnalyticsEvent;
  properties?: AnalyticsProperties;
  visitorId: string;
  sessionId: string;
  timestamp: string;
  page: { url: string; title: string; referrer: string };
  utm?: ReturnType<typeof getUtmParams>;
  isSynthetic?: boolean;
}

const ENDPOINT = "/api/events";
const MAX_BATCH_SIZE = 10;
const FLUSH_INTERVAL_MS = 5000;
const MAX_RETRIES = 2;
const RETRY_DELAYS_MS = [1000, 3000];

let queue: QueuedEvent[] = [];
let flushTimer: ReturnType<typeof setTimeout> | null = null;
let listenersAttached = false;
let syntheticMode = false;

/** Toggled on by the Stage 8 test-event generator — never set from normal
 * site usage. Tags every event from then on so it can be excluded from
 * real dashboard numbers by default. */
export function setSyntheticMode(enabled: boolean): void {
  syntheticMode = enabled;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function sendBatch(events: QueuedEvent[], attempt = 0): Promise<void> {
  if (events.length === 0) return;
  try {
    const response = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ events }),
      keepalive: true,
    });
    if (!response.ok && response.status >= 500 && attempt < MAX_RETRIES) {
      await delay(RETRY_DELAYS_MS[attempt]);
      return sendBatch(events, attempt + 1);
    }
  } catch {
    if (attempt < MAX_RETRIES) {
      await delay(RETRY_DELAYS_MS[attempt]);
      return sendBatch(events, attempt + 1);
    }
    // Give up silently — a tracking failure must never surface to the visitor.
  }
}

function flushQueue(useBeacon = false): void {
  if (queue.length === 0) return;
  const events = queue;
  queue = [];

  if (useBeacon && typeof navigator !== "undefined" && navigator.sendBeacon) {
    const blob = new Blob([JSON.stringify({ events })], {
      type: "application/json",
    });
    const sent = navigator.sendBeacon(ENDPOINT, blob);
    if (sent) return;
  }
  void sendBatch(events);
}

function attachLifecycleListeners(): void {
  if (listenersAttached || typeof document === "undefined") return;
  listenersAttached = true;
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") flushQueue(true);
  });
  window.addEventListener("pagehide", () => flushQueue(true));
}

/** Queues an event for the next batch send — flushes at 10 queued events,
 * every 5s, or on tab hide/unload (via sendBeacon so it survives unload). */
export function enqueueEvent(event: QueuedEvent): void {
  attachLifecycleListeners();
  queue.push(event);

  if (queue.length >= MAX_BATCH_SIZE) {
    if (flushTimer) {
      clearTimeout(flushTimer);
      flushTimer = null;
    }
    flushQueue();
    return;
  }

  if (!flushTimer) {
    flushTimer = setTimeout(() => {
      flushTimer = null;
      flushQueue();
    }, FLUSH_INTERVAL_MS);
  }
}

export function buildEventEnvelope(
  event: AnalyticsEvent,
  properties?: AnalyticsProperties
): QueuedEvent {
  return {
    eventId: crypto.randomUUID(),
    event,
    properties,
    visitorId: getVisitorId(),
    sessionId: getSessionId(),
    timestamp: new Date().toISOString(),
    page: {
      url: window.location.href,
      title: document.title,
      referrer: document.referrer,
    },
    utm: getUtmParams(),
    isSynthetic: syntheticMode || undefined,
  };
}

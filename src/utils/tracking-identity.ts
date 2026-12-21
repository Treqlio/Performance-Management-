/**
 * Identifiers for Treqlio's own usage events. Only call these once the
 * visitor has allowed analytics (trackEvent in ./analytics.ts checks);
 * clearTrackingIdentity() removes them when that is refused or withdrawn.
 */
const VISITOR_ID_KEY = "treqlio_visitor_id";
const SESSION_ID_KEY = "treqlio_session_id";
const LAST_ACTIVE_KEY = "treqlio_last_active";
const SESSION_IDLE_TIMEOUT_MS = 30 * 60 * 1000;

function randomId(): string {
  try {
    return crypto.randomUUID();
  } catch {
    return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }
}

/** Kept in localStorage — the same visitor across sessions — until analytics
 *  consent is withdrawn or the browser's data is cleared. */
export function getVisitorId(): string {
  try {
    const existing = localStorage.getItem(VISITOR_ID_KEY);
    if (existing) return existing;
    const id = randomId();
    localStorage.setItem(VISITOR_ID_KEY, id);
    return id;
  } catch {
    return "unknown";
  }
}

/**
 * A rolling session: lives in sessionStorage (cleared on tab close) but
 * also regenerates after 30 minutes of inactivity even within the same
 * tab, so a visitor who leaves the page open overnight starts a new
 * session the next time they interact with it.
 */
export function getSessionId(): string {
  try {
    const now = Date.now();
    const lastActive = Number(localStorage.getItem(LAST_ACTIVE_KEY) ?? 0);
    const idleFor = now - lastActive;

    let sessionId = sessionStorage.getItem(SESSION_ID_KEY);
    if (!sessionId || idleFor > SESSION_IDLE_TIMEOUT_MS) {
      sessionId = randomId();
      sessionStorage.setItem(SESSION_ID_KEY, sessionId);
    }

    localStorage.setItem(LAST_ACTIVE_KEY, String(now));
    return sessionId;
  } catch {
    return "unknown";
  }
}

export function clearTrackingIdentity(): void {
  try {
    localStorage.removeItem(VISITOR_ID_KEY);
    localStorage.removeItem(LAST_ACTIVE_KEY);
    sessionStorage.removeItem(SESSION_ID_KEY);
  } catch {
    // Storage blocked: nothing was stored.
  }
}

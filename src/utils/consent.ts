/**
 * The visitor's choice about optional technologies: Google Analytics and
 * Treqlio's own usage events ("analytics"), and Microsoft Clarity
 * ("replay"). Nothing optional may run until the matching flag is true;
 * src/utils/optional-tags.ts and src/utils/analytics.ts enforce that.
 *
 * Stored in localStorage with no visitor ID: only the two choices, when
 * they were made, and the version of the notice they were made against.
 */
export type ConsentCategory = "analytics" | "replay";

export interface Consent extends Record<ConsentCategory, boolean> {
  /** ISO time the choice was saved. */
  timestamp: string;
  version: number;
}

/** Raise this when the optional technologies or their purposes change. Older
 *  choices then stop counting: nothing optional runs and the banner returns. */
export const CONSENT_VERSION = 1;

const STORAGE_KEY = "treqlio_consent";

const listeners = new Set<() => void>();
let current: Consent | null | undefined; // undefined = not read yet

function parse(raw: string | null): Consent | null {
  try {
    const value = JSON.parse(raw ?? "null") as Partial<Consent> | null;
    if (
      value?.version === CONSENT_VERSION &&
      typeof value.analytics === "boolean" &&
      typeof value.replay === "boolean" &&
      typeof value.timestamp === "string"
    )
      return value as Consent;
  } catch {
    // Unreadable value: treat it as no choice.
  }
  return null;
}

/** The current choice, or null if there isn't a valid one. */
export function getConsent(): Consent | null {
  if (current === undefined) {
    try {
      current = parse(localStorage.getItem(STORAGE_KEY));
    } catch {
      current = null; // Storage blocked: the choice lasts for this page only.
    }
  }
  return current;
}

export function hasConsent(category: ConsentCategory): boolean {
  return typeof window !== "undefined" && getConsent()?.[category] === true;
}

function update(next: Consent | null): void {
  current = next;
  listeners.forEach((listener) => listener());
}

export function saveConsent(choice: Record<ConsentCategory, boolean>): void {
  const next: Consent = {
    analytics: choice.analytics,
    replay: choice.replay,
    timestamp: new Date().toISOString(),
    version: CONSENT_VERSION,
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Storage blocked: still honored for this page.
  }
  update(next);
}

/** Calls `listener` whenever the choice changes, here or in another tab. */
export function subscribeToConsent(listener: () => void): () => void {
  if (listeners.size === 0) window.addEventListener("storage", onStorage);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) window.removeEventListener("storage", onStorage);
  };
}

function onStorage(event: StorageEvent): void {
  // key is null when the whole storage was cleared.
  if (event.key === STORAGE_KEY || event.key === null)
    update(parse(event.key === null ? null : event.newValue));
}

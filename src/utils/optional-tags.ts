/**
 * Loads Google Tag Manager (which holds only GA4) and Microsoft Clarity, each
 * only after the visitor has allowed its category, and shuts them down and
 * clears their identifiers when a choice is refused or withdrawn.
 */
import { discardQueuedEvents } from "./event-transport";
import { hasConsent, subscribeToConsent } from "./consent";
import { clearTrackingIdentity } from "./tracking-identity";
import { clearUtmParams } from "./utm-persistence";

const GTM_ID = "GTM-MBZM2KD9";
const GA4_ID = "G-17FRJWB3FH";
const CLARITY_ID = "zpxwko4qyv";

type ClarityFn = ((...args: unknown[]) => void) & { q?: unknown[] };
type TagWindow = Window & {
  dataLayer?: unknown[];
  clarity?: ClarityFn;
  [key: `ga-disable-${string}`]: boolean;
};

let analyticsLoaded = false;
let replayLoaded = false;

function loadScript(src: string): void {
  const script = document.createElement("script");
  script.async = true;
  script.src = src;
  document.head.append(script);
}

/** Google's consent API reads the raw `arguments` object, not an array. */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
function gtag(..._args: unknown[]): void {
  // eslint-disable-next-line prefer-rest-params
  (window as unknown as TagWindow).dataLayer?.push(arguments);
}

function enableAnalytics(w: TagWindow): void {
  w[`ga-disable-${GA4_ID}`] = false;
  if (!analyticsLoaded) {
    analyticsLoaded = true;
    w.dataLayer = w.dataLayer ?? [];
    // Consent Mode v2. Everything starts denied, then only analytics is
    // granted: Treqlio doesn't ask for, or use, advertising consent.
    gtag("consent", "default", {
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied",
      analytics_storage: "denied",
    });
    gtag("consent", "update", { analytics_storage: "granted" });
    w.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
    loadScript(`https://www.googletagmanager.com/gtm.js?id=${GTM_ID}`);
    return;
  }
  gtag("consent", "update", { analytics_storage: "granted" });
}

function disableAnalytics(w: TagWindow): void {
  if (analyticsLoaded) {
    // Order matters: the flag stops GA4 before the consent update, which
    // would otherwise make it send a cookieless ping.
    w[`ga-disable-${GA4_ID}`] = true;
    gtag("consent", "update", { analytics_storage: "denied" });
  }
  discardQueuedEvents();
  clearTrackingIdentity();
  clearUtmParams();
  deleteCookies(/^_ga(_|$)/);
}

function enableReplay(w: TagWindow): void {
  // Once Clarity has been stopped on a page it can't be restarted there, so
  // turning it back on takes effect from the next page.
  if (replayLoaded) return;
  replayLoaded = true;
  const clarity: ClarityFn = (...args) => {
    (clarity.q = clarity.q ?? []).push(args);
  };
  w.clarity = clarity;
  clarity("consentv2", { ad_Storage: "denied", analytics_Storage: "granted" });
  loadScript(`https://www.clarity.ms/tag/${CLARITY_ID}`);
}

function disableReplay(w: TagWindow): void {
  // Only "stop": sending Clarity a denied consent signal instead makes it
  // begin a new, cookieless recording. Its cookies are deleted below.
  if (replayLoaded) w.clarity?.("stop");
  deleteCookies(/^_cl(ck|sk)$/);
  try {
    sessionStorage.removeItem("_cltk");
  } catch {
    // Storage blocked: nothing was stored.
  }
}

/** Expires matching first-party cookies on this host and its parent domains.
 *  Cookies on Google's or Microsoft's own domains can't be reached. */
function deleteCookies(name: RegExp): void {
  const labels = location.hostname.split(".");
  const domains = ["", ...labels.map((_, i) => labels.slice(i).join("."))];
  for (const cookie of document.cookie.split(";")) {
    const key = cookie.split("=")[0].trim();
    if (!name.test(key)) continue;
    for (const domain of domains)
      document.cookie = `${key}=; Max-Age=0; Path=/${domain && `; Domain=${domain}`}`;
  }
}

const PERSONAL_PARAM =
  /^(e-?mail|name|(first|last|full|user)[_-]?name|phone|mobile|tel)$/i;
const EMAIL_LIKE = /[^\s@]+@[^\s@]+\.[^\s@]+/;

/** Drops personal details (e.g. ?email=...) from the address bar, so no tag
 *  can record them in a page URL or pass them on as a referrer. */
function removePersonalDetailsFromUrl(): void {
  const url = new URL(location.href);
  for (const [key, value] of [...url.searchParams])
    if (PERSONAL_PARAM.test(key) || EMAIL_LIKE.test(value))
      url.searchParams.delete(key);
  if (EMAIL_LIKE.test(decodeURIComponentSafe(url.hash))) url.hash = "";
  if (url.href !== location.href) history.replaceState(history.state, "", url);
}

function decodeURIComponentSafe(text: string): string {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}

function applyConsent(): void {
  const w = window as unknown as TagWindow;
  if (hasConsent("analytics")) enableAnalytics(w);
  else disableAnalytics(w);
  if (hasConsent("replay")) enableReplay(w);
  else disableReplay(w);
}

/** Call once per page, before anything is tracked. */
export function initOptionalTags(): void {
  try {
    removePersonalDetailsFromUrl();
    applyConsent();
    subscribeToConsent(applyConsent);
  } catch {
    // Optional technologies must never stop the page from loading.
  }
}

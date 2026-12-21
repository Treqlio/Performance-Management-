import { hasConsent } from "./consent";
import {
  buildEventEnvelope,
  enqueueEvent,
  isSyntheticMode,
} from "./event-transport";

/**
 * Conversion-tracking abstraction for the marketing site. Does nothing
 * unless the visitor has allowed analytics (see ./consent.ts). Every call
 * dispatches a DOM CustomEvent (unchanged from the original, no-backend
 * version of this file) AND now also pushes to window.dataLayer if GTM is
 * present, AND queues the event for /api/events (batched, retried, and
 * stored in Google Sheets server-side). Every step is wrapped so a
 * tracking failure can never break the page it's called from.
 */
export type AnalyticsEvent =
  | "hero_primary_cta_click"
  | "hero_secondary_cta_click"
  | "product_story_stage_select"
  | "faq_item_toggle"
  | "role_select"
  | "company_size_select"
  | "kpi_method_select"
  | "challenge_select"
  | "early_access_form_start"
  | "early_access_signup_submit"
  | "early_access_signup_success"
  | "scroll_depth"
  | "page_view"
  | "early_access_cta_click"
  | "product_demo_click"
  | "form_submit_success"
  | "form_submit_error"
  | "outbound_link_click"
  | "navigation_click";

export type AnalyticsProperties = Record<string, string | number | boolean>;

const EVENT_NAME = "treqlio:analytics";

// Last line of defense before a dataLayer push: strip anything that looks
// like it might carry PII, even though no current call site passes it.
const PII_KEY_PATTERN = /email|name|phone/i;

function sanitizeForDataLayer(
  properties?: AnalyticsProperties
): AnalyticsProperties | undefined {
  if (!properties) return properties;
  const sanitized: AnalyticsProperties = {};
  for (const [key, value] of Object.entries(properties)) {
    if (PII_KEY_PATTERN.test(key)) continue;
    sanitized[key] = value;
  }
  return sanitized;
}

export function trackEvent(
  event: AnalyticsEvent,
  properties?: AnalyticsProperties
): void {
  if (typeof window === "undefined") return;
  // Synthetic events come from the dev-only generator, not from a visitor.
  if (!hasConsent("analytics") && !isSyntheticMode()) return;

  try {
    window.dispatchEvent(
      new CustomEvent(EVENT_NAME, { detail: { event, properties } })
    );
  } catch {
    // A listener throwing must never break the call site.
  }

  try {
    const dataLayer = (window as Window & { dataLayer?: unknown[] }).dataLayer;
    if (Array.isArray(dataLayer)) {
      dataLayer.push({ event, ...sanitizeForDataLayer(properties) });
    }
  } catch {
    // GTM/GA4 compatibility is optional and must never break tracking.
  }

  try {
    enqueueEvent(buildEventEnvelope(event, properties));
  } catch {
    // Tracking failures must never interrupt the site.
  }
}

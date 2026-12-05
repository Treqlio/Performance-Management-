import * as React from "react";
import { trackEvent, type AnalyticsEvent, type AnalyticsProperties } from "@/utils/analytics";
import { setSyntheticMode } from "@/utils/event-transport";

const FUNNEL_SEQUENCE: [AnalyticsEvent, AnalyticsProperties?][] = [
  ["page_view", { path: "/", title: "Treqlio (synthetic)" }],
  ["early_access_cta_click", { location: "nav" }],
  ["early_access_form_start"],
  ["early_access_signup_submit"],
  ["form_submit_success"],
  ["early_access_signup_success"],
];

/**
 * Dev-only helper for exercising the analytics pipeline (and verifying
 * dashboard numbers stay correct) before real visitor traffic exists.
 * Only mounted on the admin dashboard page, and only does anything in a
 * dev build — exposes `window.__treqlioSyntheticBurst()` to run it from
 * the console. Every event in the burst is tagged `isSynthetic: true`
 * (via setSyntheticMode) so it's excluded from real aggregates by default.
 */
export function useSyntheticModeDevTools(): void {
  React.useEffect(() => {
    if (!import.meta.env.DEV) return;

    async function runBurst() {
      setSyntheticMode(true);
      for (const [event, properties] of FUNNEL_SEQUENCE) {
        trackEvent(event, properties);
        await new Promise((resolve) => setTimeout(resolve, 150));
      }
      setSyntheticMode(false);
    }

    const target = window as Window & { __treqlioSyntheticBurst?: () => Promise<void> };
    target.__treqlioSyntheticBurst = runBurst;
    return () => {
      delete target.__treqlioSyntheticBurst;
    };
  }, []);
}

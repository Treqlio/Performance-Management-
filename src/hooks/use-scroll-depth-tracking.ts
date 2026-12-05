import * as React from "react";
import { trackEvent } from "@/utils/analytics";

const THRESHOLDS = [25, 50, 75, 100];

/**
 * Fires a `scroll_depth` analytics event once per threshold (25/50/75/100%
 * of document height) per page load — never repeated, even if the visitor
 * scrolls back up and down again.
 */
export function useScrollDepthTracking() {
  React.useEffect(() => {
    const fired = new Set<number>();

    function handleScroll() {
      const scrollTop = window.scrollY;
      const viewport = window.innerHeight;
      const documentHeight = document.documentElement.scrollHeight;
      const scrollable = documentHeight - viewport;
      if (scrollable <= 0) return;

      const percent = Math.min(
        100,
        Math.round(((scrollTop + viewport) / documentHeight) * 100)
      );

      for (const threshold of THRESHOLDS) {
        if (percent >= threshold && !fired.has(threshold)) {
          fired.add(threshold);
          trackEvent("scroll_depth", { depth: threshold });
        }
      }
    }

    window.addEventListener("scroll", handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);
}

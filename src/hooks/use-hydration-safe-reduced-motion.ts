import { useReducedMotion } from "framer-motion";

import { useMounted } from "./use-mounted";

/**
 * `useReducedMotion()`, but `false` until the component has mounted.
 *
 * The marketing pages are prerendered at build time, where there is no
 * "prefers-reduced-motion" to read, so the static HTML is always rendered
 * as "no preference". Using framer-motion's hook directly would make the
 * first client render differ for visitors who do prefer reduced motion (a
 * hydration mismatch). This hook keeps that first render identical; after
 * mount it returns the real preference.
 *
 * Entrance elements that render before mount are tagged `data-reveal`; a
 * `prefers-reduced-motion` rule in globals.css forces those visible and
 * untransformed, so reduced-motion visitors still never see them move.
 */
export function useHydrationSafeReducedMotion(): boolean {
  const mounted = useMounted();
  const prefersReducedMotion = useReducedMotion();
  return mounted && prefersReducedMotion === true;
}

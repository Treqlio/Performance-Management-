/**
 * Treqlio Design System — Framer Motion presets.
 * ---------------------------------------------------------------------------
 * Numeric mirrors of the CSS custom properties in src/styles/globals.css
 * (--ease-*, --animate-*). Framer Motion cannot consume `cubic-bezier()`
 * strings or CSS custom properties directly, so these are the canonical
 * JS-side values — keep in sync with globals.css if either changes.
 * ---------------------------------------------------------------------------
 */

import type { Transition, Variants } from "framer-motion";

export const ease = {
  outExpo: [0.16, 1, 0.3, 1] as [number, number, number, number],
  outQuart: [0.25, 1, 0.5, 1] as [number, number, number, number],
};

export const transition: Record<string, Transition> = {
  base: { duration: 0.22, ease: ease.outQuart },
  entrance: { duration: 0.36, ease: ease.outExpo },
  micro: { duration: 0.15, ease: ease.outQuart },
};

/** Fade only — content swaps, toasts, tooltips. */
export const fadeIn: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: transition.base },
  exit: { opacity: 0, transition: transition.micro },
};

/** Default entrance for cards, list rows, dashboard panels. */
export const slideUp: Variants = {
  hidden: { opacity: 0, y: 12 },
  visible: { opacity: 1, y: 0, transition: transition.entrance },
  exit: { opacity: 0, y: 8, transition: transition.micro },
};

/** Modals, dialogs, command palette (build when the first one is needed). */
export const scaleIn: Variants = {
  hidden: { opacity: 0, scale: 0.96 },
  visible: { opacity: 1, scale: 1, transition: transition.base },
  exit: { opacity: 0, scale: 0.98, transition: transition.micro },
};

/** Parent wrapper for staggered children (dashboard grid, KPI card list). */
export function staggerContainer(
  staggerChildren = 0.06,
  delayChildren = 0
): Variants {
  return {
    hidden: {},
    visible: { transition: { staggerChildren, delayChildren } },
  };
}

/** Pairs with staggerContainer as the `variants` on each child. */
export const staggerItem: Variants = {
  hidden: { opacity: 0, y: 10 },
  visible: { opacity: 1, y: 0, transition: transition.entrance },
};

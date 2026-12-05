/**
 * Treqlio Design System — token export for JS/TS contexts.
 * ---------------------------------------------------------------------------
 * CSS custom properties (src/styles/globals.css) are the source of truth
 * for anything styled with className. This file exists only for contexts
 * that can't consume a CSS variable directly — chart color arrays
 * (Recharts/D3 `fill`/`stroke` props), canvas drawing, PDF/email export,
 * etc. Keep the two files in sync; do not let this drift.
 * ---------------------------------------------------------------------------
 */

export const teal = {
  50: "#f5f9fa",
  100: "#e9f3f4",
  200: "#cee6e9",
  300: "#a4d5db",
  400: "#6fc3cd",
  500: "#38b3c2",
  600: "#2e8d99",
  700: "#266f78",
  800: "#205b62",
  900: "#194a50", // exact logo anchor
  950: "#122d31",
} as const;

export const signal = {
  50: "#fef7ec",
  100: "#fcedd4",
  200: "#f9dca9",
  300: "#f6c674",
  400: "#f4b74e",
  500: "#f2a92c",
  600: "#e1940e",
  700: "#b6780c",
  800: "#956209",
  900: "#784f08",
  950: "#482f05",
} as const;

export const neutral = {
  0: "#ffffff",
  50: "#fbfbfc",
  100: "#f4f5f6",
  200: "#e5e9eb",
  300: "#ced6d9",
  400: "#98a9ae",
  500: "#697f86",
  600: "#516167",
  700: "#3d494d",
  800: "#283133",
  900: "#1b2022",
  950: "#101314",
  1000: "#070809",
} as const;

export const success = {
  100: "#e3f7ee",
  300: "#a8e6c9",
  500: "#2c9664",
  700: "#1e6745",
  900: "#123f2a",
} as const;

export const warning = {
  100: signal[100],
  300: signal[300],
  500: signal[600],
  700: signal[700],
  900: signal[900],
} as const;

export const danger = {
  100: "#fbe5e5",
  300: "#f0a3a5",
  400: "#e5686c",
  500: "#dd2c32",
  700: "#a71b20",
  900: "#691114",
} as const;

/** Ordered categorical palette for multi-series charts — brand color first
 *  so the "primary" series always reads as on-brand. Matches --color-chart-*
 *  in globals.css (light-mode values). */
export const chartCategorical = [
  teal[600],
  signal[500],
  success[500],
  teal[300],
  danger[400],
] as const;

/** Sequential scale for single-metric heatmaps / intensity encodings. */
export const chartSequential = [
  teal[100],
  teal[300],
  teal[500],
  teal[700],
  teal[900],
] as const;

/** Diverging scale for delta-from-target visualizations. */
export const chartDiverging = [
  danger[500],
  danger[100],
  neutral[100],
  success[100],
  success[500],
] as const;

export const radius = {
  sm: "0.375rem",
  md: "0.5rem",
  lg: "0.5rem",
  xl: "0.75rem",
  "2xl": "1.5rem",
  full: "9999px",
} as const;

export const fonts = {
  display:
    '"Space Grotesk Variable", "Space Grotesk", ui-sans-serif, system-ui, sans-serif',
  sans: '"Inter Variable", "Inter", ui-sans-serif, system-ui, sans-serif',
  mono: '"JetBrains Mono Variable", "JetBrains Mono", ui-monospace, monospace',
} as const;

export const tokens = {
  teal,
  signal,
  neutral,
  success,
  warning,
  danger,
  chartCategorical,
  chartSequential,
  chartDiverging,
  radius,
  fonts,
} as const;

export type TealStep = keyof typeof teal;
export type NeutralStep = keyof typeof neutral;

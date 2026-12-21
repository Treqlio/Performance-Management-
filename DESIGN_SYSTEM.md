# Treqlio design system

A short guide to the design tokens. `src/styles/globals.css` is the source of
truth; if the two ever differ, that file wins.

## Tokens

- All tokens are CSS custom properties in `globals.css`. Animation timings also
  have a JS copy in `src/utils/animations.ts`; keep the two in sync.
- **Scales:** `teal` (brand), `signal` (amber), `neutral`, and the status scales
  `success`, `warning` and `danger`.
- **Semantic tokens** (`--color-primary`, `--color-muted-foreground`,
  `--color-status-*`, ...) point at a scale step. Components use these rather
  than raw steps. The hero's dashboard preview is the exception: it is a fixed
  light-mode "screenshot", so it uses the scales directly.
- **Fonts:** Space Grotesk for headings, Inter for body text and UI, JetBrains
  Mono for KPI values.

## Brand colour

The anchor is `#194a50` (`--color-teal-900`), sampled from the logo. Every other
teal step is built from its hue. Buttons and links use `--color-primary`
(`teal-700`).

`--color-accent` is a subtle teal hover surface, not Signal amber.

## Signal amber

Signal amber means achievement states (a KPI target hit, a positive delta) AND
the at-risk status ("Needs attention"). Nothing else: calls to action use the
brand primary, or white with `teal-900` text on dark teal sections.

The `warning` scale is an alias of `signal`. Context tells the two meanings
apart, not colour. Amber always pairs with dark text.

Known exceptions: two admin dashboard charts (CTA performance and one traffic
chart) use amber as a plain series colour, through `--color-chart-2`.

## Status colours

| Status      | Text          | Background    |
| ----------- | ------------- | ------------- |
| On track    | `success-700` | `success-100` |
| At risk     | `warning-900` | `warning-100` |
| Off track   | `danger-700`  | `danger-100`  |
| Not started | `neutral-600` | `neutral-100` |

## Contrast

Text meets WCAG AA: at least 4.5:1 for text under 18px. Steps that look usable
but fail on light backgrounds:

- `neutral-500` (4.2:1 on white): use `neutral-600`.
- `success-500` and `warning-700` on their `-100` backgrounds (about 3.2:1): use
  `success-700` and `warning-900`.
- White text on `signal-500` (2.0:1): use `neutral-900`.

/**
 * Shared shapes for everything under src/content/.
 *
 * Kept content-only: no JSX, no component references. Icons are referenced
 * by name (a key into the icon registry in src/components/marketing/icon.tsx)
 * rather than as imported components, so these files stay plain data — safe
 * to eventually move behind a CMS or i18n layer without touching a single
 * React import.
 */

/** Keys into the icon registry — see src/components/marketing/icon.tsx.
 *  Kept as a plain union (not derived from the registry) so content files
 *  never need to import React/lucide to type-check. */
export type IconName =
  | "activity"
  | "target"
  | "users"
  | "line-chart"
  | "shield-check"
  | "sparkles"
  | "plug"
  | "eye"
  | "zap"
  | "file-spreadsheet"
  | "message-circle"
  | "refresh-cw"
  | "users-round"
  | "repeat"
  | "user-check"
  | "clipboard-list"
  | "trending-up"
  | "workflow"
  | "user-cog"
  | "building-2"
  | "bar-chart-3"
  | "check-circle"
  | "alert-triangle"
  | "clock"
  | "circle-dot";

export interface NavLink {
  label: string;
  href: string;
}

export interface FaqItem {
  question: string;
  answer: string;
}

/** Mirrors the Badge component's KPI status variants (see
 *  src/components/ui/badge.tsx) so content and UI can't drift apart. */
export type KpiStatus = "on-track" | "at-risk" | "off-track" | "not-started";

/** One employee's illustrative example KPI, used by the hero's product
 *  preview. Progress is deliberately not stored here — it's derived from
 *  target/current via calcProgress() at render time, so the two numbers
 *  can't drift out of sync with a hand-maintained percentage. */
export interface KpiExample {
  employee: string;
  department: string;
  icon: IconName;
  kpiName: string;
  target: number;
  current: number;
  unit: "percentage" | "number" | "currency";
  status: KpiStatus;
  measurementPeriod: string;
}

/** A department's aggregate KPI summary — the "team view" a given
 *  KpiExample rolls up into (see the hero's product preview). */
export interface TeamSummary {
  department: string;
  employeeCount: number;
  kpiCount: number;
  onTrackPercent: number;
}

/** A role-based card in the "Who Treqlio Is For" section. `featured` marks
 *  the primary HR card so the component can give it distinct styling. */
export interface AudienceItem {
  icon: IconName;
  title: string;
  description: string;
  featured?: boolean;
}

/** One card in the "already using other tools?" category-distinction
 *  section — clarifies HRMS vs. BI vs. Treqlio without attacking either. */
export interface CategoryItem {
  icon: IconName;
  title: string;
  body: string;
  featured?: boolean;
}

/** One row in the hero dashboard preview's recent-activity feed. */
export interface HeroRecentUpdate {
  actor: string;
  action: string;
  timeAgo: string;
}

/** One block of a long-form page (src/components/marketing/article-page.tsx).
 *  Whatever is set is shown in this order. */
export interface ArticleSection {
  title: string;
  paragraphs?: string[];
  /** Sub-sections, each with its own <h3>. */
  items?: { title: string; body: string }[];
  table?: { caption: string; head: string[]; rows: string[][] };
  bullets?: string[];
  note?: string;
}

/** The product overview and the two guides. Text about KPIs in general and
 *  text about Treqlio stay in separate sections, so nobody reads a general
 *  best practice as a Treqlio feature. */
export interface ArticleContent {
  eyebrow: string;
  title: string;
  /** The direct answer to the page's question, in the first paragraph. */
  intro: string;
  sections: ArticleSection[];
  faqTitle: string;
  faqs: FaqItem[];
  related: { title: string; links: NavLink[] };
  cta: { title: string; body: string; link: NavLink };
}

export interface FooterLinkColumn {
  title: string;
  links: NavLink[];
}

/** One node in a workflow sequence — the Today column (with a description,
 *  since each step now names who does it and why) or the compact approval-
 *  flow strip (label only) in the Current vs Treqlio comparison. */
export interface WorkflowStep {
  icon: IconName;
  label: string;
  description?: string;
}

/** One of the four high-level ideas (Set / Align / Track / Review) the
 *  Treqlio side of the Current vs Treqlio comparison is organized around.
 *  Deliberately just an icon, a label and one line of copy — a product
 *  principle, not a feature spec — so the landing page states what Treqlio
 *  solves without documenting how it works internally. */
export interface Pillar {
  icon: IconName;
  label: string;
  tagline: string;
}

/** One stage in the "Product Story" section's interactive reveal. `image`
 *  points at a static screenshot under public/images/corrected/ — rendered
 *  as an actual img tag, not recreated in HTML. `focal` is a CSS
 *  object-position value used to zoom the sharp "window" onto the
 *  meaningful part of the screenshot; `zoom` is the scale applied around
 *  that point. `prompt` is the short customer-story line shown above the
 *  visual (e.g. "Bring them in.") that ties the stage to the narrative. */
export interface ProductStoryStage {
  id: string;
  tabLabel: string;
  prompt: string;
  title: string;
  description: string;
  image: string;
  imageAlt: string;
  focal: string;
  zoom: number;
}

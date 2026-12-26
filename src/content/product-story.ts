import type { ProductStoryStage } from "./types";

export const productStoryIntro = {
  eyebrow: "See it in action",
  title: "What that workflow looks like.",
  description:
    "Three early product screens: a unified overview of business and team KPIs, an individual KPI sheet, and organization-wide KPI tracking.",
};

export const productStoryHeading = {
  eyebrow: "Product preview",
  title: "How it comes together.",
  description:
    "Treqlio is still in development: these are early product screens, not a finished, live application.",
};

/** Product screenshots, rendered as static images (public/images/corrected/,
 *  not recreated HTML). Each has had its Treqlio mark corrected to the exact
 *  navbar asset (public/images/logo-mark.png). Ordered to mirror how an HR
 *  team would actually adopt Treqlio: land on the dashboard, bring data in,
 *  structure it, then watch it reach employees and roll up to HR. */
export const productStoryStages: ProductStoryStage[] = [
  {
    id: "overview",
    tabLabel: "Overview",
    prompt: "The starting point for everyone who manages KPIs.",
    title: "A unified view of business and team KPIs.",
    description:
      "How many KPIs are on track, which ones need attention, and how each department is progressing, in one overview.",
    image: "/images/corrected/hr-overview-corrected.png",
    imageAlt:
      "Early design of the Treqlio Overview screen showing total employees, total KPIs, on-track percentage, department performance, and a KPI status summary.",
    focal: "56% 28%",
    zoom: 1.5,
  },
  {
    id: "employee-kpi-sheet",
    tabLabel: "Individual KPI Sheet",
    prompt: "Where each KPI owner records progress.",
    title: "One KPI sheet per person.",
    description:
      "Each person sees the KPIs they own, with targets, and records current values against them for the chosen period.",
    image: "/images/corrected/employee-kpi-sheet-corrected.png",
    imageAlt:
      "Early design of the Treqlio Employee KPI Sheet screen showing one person's KPIs with target, current value, and status.",
    focal: "58% 48%",
    zoom: 1.5,
  },
  {
    id: "hr-performance-tracking",
    tabLabel: "Org-wide Tracking",
    prompt:
      "Where HR managers and leaders follow KPI progress across the organization.",
    title: "KPI progress across the organization.",
    description:
      "Filter by department, role, person or review cycle to see KPI status and average scores across teams.",
    image: "/images/corrected/hr-performance-tracking-corrected.png",
    imageAlt:
      "Early design of the Treqlio HR Performance Tracking screen showing department and employee filters alongside an organization-wide KPI overview table.",
    focal: "58% 42%",
    zoom: 1.5,
  },
];

import type { ProductStoryStage } from "./types";

export const productStoryIntro = {
  eyebrow: "See it in action",
  title: "What that workflow looks like.",
  description:
    "Three glimpses into the product, from HR's dashboard to an employee's KPI sheet to org-wide tracking. Evidence for the workflow above, not a separate feature list.",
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
    prompt: "HR's starting point for managing KPI workflows.",
    title: "One dashboard for the whole org.",
    description:
      "Total employees, KPIs on track, and who needs attention, with department performance and a status breakdown at a glance.",
    image: "/images/corrected/hr-overview-corrected.png",
    imageAlt:
      "Treqlio HR Overview dashboard showing total employees, total KPIs, on-track percentage, department performance, and a KPI status summary.",
    focal: "56% 28%",
    zoom: 1.5,
  },
  {
    id: "employee-kpi-sheet",
    tabLabel: "Employee KPI Sheet",
    prompt: "Where employees complete and submit their KPIs.",
    title: "One sheet per employee, always current.",
    description:
      "Employees fill in targets and current values here, kept up to date as work progresses.",
    image: "/images/corrected/employee-kpi-sheet-corrected.png",
    imageAlt:
      "Treqlio Employee KPI Sheet screen showing an individual employee's KPIs with target, current value, and status.",
    focal: "58% 48%",
    zoom: 1.5,
  },
  {
    id: "hr-performance-tracking",
    tabLabel: "HR Performance Tracking",
    prompt: "Where HR sees approved performance across employees and teams.",
    title: "Org-wide visibility for HR.",
    description:
      "HR filters by department, designation, or review cycle and sees status and average scores roll up across the company.",
    image: "/images/corrected/hr-performance-tracking-corrected.png",
    imageAlt:
      "Treqlio HR Performance Tracking screen showing department and employee filters alongside a company-wide performance overview table.",
    focal: "58% 42%",
    zoom: 1.5,
  },
];

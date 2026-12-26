import type { CategoryItem } from "./types";

export const categoryHeading = {
  eyebrow: "Already using other tools?",
  title: "Already using an HR system or BI tool?",
  description:
    "Treqlio isn't trying to replace what you have. It fills a specific gap next to it.",
};

export const categoryItems: CategoryItem[] = [
  {
    icon: "users-round",
    title: "Your HRMS manages your people.",
    body: "People records, administration, employee information and HR workflows.",
  },
  {
    icon: "bar-chart-3",
    title: "Your BI tool analyzes your business.",
    body: "Business data analysis, reporting and visualization.",
  },
  {
    icon: "target",
    title: "Treqlio manages your KPIs.",
    body: "Business, team and individual KPIs: targets, owners, progress and reviews.",
    featured: true,
  },
];

/** Two supporting reasons Treqlio stays focused rather than growing into
 *  another HRMS — shown beneath the category cards above. Kept to two: the
 *  three cards already carry the main differentiation argument. */
export const categorySupportingPoints = [
  {
    icon: "user-check",
    title: "Clear ownership",
    description: "Every KPI has an owner, a target and a measurement period.",
  },
  {
    icon: "zap",
    title: "Simple enough to adopt",
    description:
      "A focused KPI system, without the complexity of a large enterprise HR suite.",
  },
] satisfies { icon: CategoryItem["icon"]; title: string; description: string }[];

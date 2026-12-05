import type { AudienceItem } from "./types";

export const audienceHeading = {
  eyebrow: "For HR",
  title: "Built for HR teams. Designed for HR and managers.",
  description:
    "Treqlio sits alongside your existing tools as the place employee and team KPIs get set, tracked and reviewed.",
};

/** First item is the primary/featured card (HR); the rest render as
 *  smaller secondary cards — see audience-section.tsx. */
export const audienceItems: AudienceItem[] = [
  {
    icon: "user-cog",
    title: "HR Teams",
    description:
      "Manage KPI structures, employee targets and performance visibility in one place.",
    featured: true,
  },
  {
    icon: "eye",
    title: "Managers",
    description: "Keep their team's KPIs aligned and on track.",
  },
  {
    icon: "users-round",
    title: "Department Heads",
    description: "Understand department-level performance.",
  },
  {
    icon: "building-2",
    title: "Founders",
    description: "Maintain visibility across organizational performance.",
  },
];

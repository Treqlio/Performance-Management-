import type { AudienceItem } from "./types";

export const audienceHeading = {
  eyebrow: "Who it's for",
  title: "Designed for founders, HR and operations.",
  description:
    "Treqlio is designed to sit alongside your existing tools as the place KPIs get set, tracked and reviewed.",
};

/** The three core audiences, shown side by side with equal weight. */
export const audienceItems: AudienceItem[] = [
  {
    icon: "building-2",
    title: "Founders",
    description:
      "See KPIs from across the business in one place, and keep performance tracking tied to your objectives.",
  },
  {
    icon: "user-cog",
    title: "HR Managers",
    description:
      "Manage employee and department KPIs, with performance records and clear accountability.",
  },
  {
    icon: "workflow",
    title: "Operations Managers",
    description:
      "Track operational KPIs and team performance in one organized view.",
  },
];

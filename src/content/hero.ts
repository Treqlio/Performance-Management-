import type { HeroRecentUpdate } from "@/content/types";
import { kpiExamples, teamSummaries } from "@/content/kpi-showcase";

export const hero = {
  eyebrow: "Currently in development",
  headline: "Stop managing KPIs in spreadsheets.",
  subheadline:
    "Treqlio is a KPI management platform for businesses that have outgrown spreadsheets: one place to set, assign, track and review KPIs, without chasing updates.",
  audienceSignal: "For founders, HR managers and operations managers.",
  primaryCta: { label: "Join the Early Access List", href: "#waitlist" },
  secondaryCta: { label: "See how it works", href: "#product-story" },
  disclaimer: "No credit card required. Takes about 2 minutes.",
};

/**
 * Illustrative data for the hero's product visualization — a stand-in for a
 * real workspace, not a claim about any actual customer or usage figures.
 * Reuses the same employee/department examples as the KPI Management demo
 * further down the page, so the two sections can't show conflicting numbers.
 * Leads with one employee's KPI, then zooms out to their team — the
 * individual → team story the whole page is built around.
 */
const featuredEmployee = kpiExamples.find(
  (kpi) => kpi.department === "Customer Success"
)!;
const featuredTeam = teamSummaries.find(
  (team) => team.department === "Customer Success"
)!;
const otherEmployees = kpiExamples.filter(
  (kpi) => kpi.department === "Sales" || kpi.department === "HR"
);

export const heroPreview = {
  windowLabel: "Employee KPIs: Acme Co.",
  employeeKpi: featuredEmployee,
  teamSummary: featuredTeam,
  otherEmployees,
  recentUpdates: [
    {
      actor: "Priya Sharma",
      action: "updated Customer Retention Rate",
      timeAgo: "2h ago",
    },
    {
      actor: "Rahul Verma",
      action: "flagged Sales Conversion Rate as at risk",
      timeAgo: "5h ago",
    },
  ] satisfies HeroRecentUpdate[],
};

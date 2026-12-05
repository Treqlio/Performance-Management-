import type { KpiExample, TeamSummary } from "./types";

/** Illustrative employee/department KPI data backing the hero's product
 *  preview (see hero.ts's heroPreview). */
export const kpiExamples: KpiExample[] = [
  {
    employee: "Rahul Verma",
    department: "Sales",
    icon: "trending-up",
    kpiName: "Sales Conversion Rate",
    target: 25,
    current: 22,
    unit: "percentage",
    status: "at-risk",
    measurementPeriod: "Q3 2026",
  },
  {
    employee: "Priya Sharma",
    department: "Customer Success",
    icon: "message-circle",
    kpiName: "Customer Retention Rate",
    target: 90,
    current: 94,
    unit: "percentage",
    status: "on-track",
    measurementPeriod: "Q3 2026",
  },
  {
    employee: "Karan Mehta",
    department: "Marketing",
    icon: "line-chart",
    kpiName: "Qualified Leads / Month",
    target: 400,
    current: 372,
    unit: "number",
    status: "on-track",
    measurementPeriod: "Q3 2026",
  },
  {
    employee: "Neha Kapoor",
    department: "Operations",
    icon: "workflow",
    kpiName: "Order Fulfillment Accuracy",
    target: 99,
    current: 97.8,
    unit: "percentage",
    status: "on-track",
    measurementPeriod: "Q3 2026",
  },
  {
    employee: "Ananya Iyer",
    department: "HR",
    icon: "user-cog",
    kpiName: "New Hire 90-Day Retention",
    target: 95,
    current: 91,
    unit: "percentage",
    status: "on-track",
    measurementPeriod: "Q3 2026",
  },
];

/** Aggregate team stats each KpiExample above rolls up into — same
 *  departments, illustrative counts. */
export const teamSummaries: TeamSummary[] = [
  { department: "Sales", employeeCount: 12, kpiCount: 34, onTrackPercent: 91 },
  {
    department: "Customer Success",
    employeeCount: 8,
    kpiCount: 24,
    onTrackPercent: 83,
  },
  {
    department: "Marketing",
    employeeCount: 6,
    kpiCount: 18,
    onTrackPercent: 84,
  },
  {
    department: "Operations",
    employeeCount: 9,
    kpiCount: 22,
    onTrackPercent: 88,
  },
  { department: "HR", employeeCount: 5, kpiCount: 15, onTrackPercent: 95 },
];

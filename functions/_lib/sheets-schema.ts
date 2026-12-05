// Single source of truth for each Sheets tab's column order. Every writer
// (events, waitlist) and every reader (aggregate.ts) builds/parses rows
// through these arrays so the three never drift apart independently.

export const SHEET_NAMES = {
  events: "Website Events",
  leads: "Early Access Leads",
  dailySummary: "Daily Summary",
  configuration: "Configuration",
} as const;

export const EVENTS_COLUMNS = [
  "Event ID",
  "Event Name",
  "Event Timestamp (IST)",
  "Anonymous Visitor ID",
  "Session ID",
  "Page URL",
  "Page Title",
  "Referrer URL",
  "Device Category",
  "Browser",
  "Operating System",
  "Country",
  "City",
  "UTM Source",
  "UTM Medium",
  "UTM Campaign",
  "UTM Term",
  "UTM Content",
  "Click Text",
  "Click ID",
  "Click Classes",
  "Scroll Percentage",
  "Additional Event Properties",
  // Addition beyond the original spec's column list (documented in the
  // implementation plan): a cheap, reliable filter for synthetic/test
  // events, instead of parsing "Additional Event Properties" JSON on
  // every aggregation read.
  "Is Synthetic",
] as const;

export const LEADS_COLUMNS = [
  "Lead ID",
  "Submission Timestamp (IST)",
  "Name",
  "Work Email",
  "Role",
  "Company",
  "Number of Employees",
  "Current Method",
  "Biggest Challenge",
  "Landing Page",
  "UTM Source",
  "UTM Medium",
  "UTM Campaign",
  "Lead Status",
] as const;

export const DAILY_SUMMARY_COLUMNS = [
  "Date",
  "Total Visitors",
  "Unique Visitors",
  "Total Sessions",
  "Page Views",
  "CTA Clicks",
  "Product Demo Clicks",
  "Form Starts",
  "Successful Form Submissions",
  "Form Errors",
  "Conversion Rate",
  "Organic Traffic",
  "Direct Traffic",
  "Referral Traffic",
  "Paid Traffic",
  "Other Traffic",
] as const;

export const CONFIGURATION_COLUMNS = [
  "Key",
  "Value",
] as const;

export const CONFIGURATION_KEYS = {
  analyticsDashboardEnabled: "Analytics Dashboard Enabled",
  publicStatsEnabled: "Public Statistics Section Enabled",
  publicStatsTitle: "Public Statistics Section Title",
  publicStatsDescription: "Public Statistics Section Description",
  dateRangeDefault: "Date Range Defaults",
} as const;

export function rowFromColumns(
  columns: readonly string[],
  values: Record<string, string | number | boolean>
): (string | number)[] {
  return columns.map((column) => {
    const value = values[column];
    if (value === undefined || value === null) return "";
    if (typeof value === "boolean") return value ? "TRUE" : "FALSE";
    return value;
  });
}

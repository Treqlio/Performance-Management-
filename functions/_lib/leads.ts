import type { Env } from "./env";
import { getRange } from "./sheets";
import { LEADS_COLUMNS, SHEET_NAMES } from "./sheets-schema";

/** Reads every lead ever recorded, with no date filter — used for
 * public-stats milestones (e.g. "X companies joined"), which are
 * lifetime totals, not scoped to a dashboard date range. */
export async function fetchAllLeadRows(env: Env): Promise<string[][]> {
  return getRange(env, SHEET_NAMES.leads, "A2:N200000");
}

export interface LeadRecord {
  leadId: string;
  submittedAt: string;
  name: string;
  email: string;
  role: string;
  company: string;
  numberOfEmployees: string;
  currentMethod: string;
  biggestChallenge: string;
  landingPage: string;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  status: string;
}

function indexOf(name: string): number {
  return LEADS_COLUMNS.indexOf(name as (typeof LEADS_COLUMNS)[number]);
}

const IDX = {
  leadId: indexOf("Lead ID"),
  submittedAt: indexOf("Submission Timestamp (IST)"),
  name: indexOf("Name"),
  email: indexOf("Work Email"),
  role: indexOf("Role"),
  company: indexOf("Company"),
  numberOfEmployees: indexOf("Number of Employees"),
  currentMethod: indexOf("Current Method"),
  biggestChallenge: indexOf("Biggest Challenge"),
  landingPage: indexOf("Landing Page"),
  utmSource: indexOf("UTM Source"),
  utmMedium: indexOf("UTM Medium"),
  utmCampaign: indexOf("UTM Campaign"),
  status: indexOf("Lead Status"),
};

export function parseLeadRow(raw: string[]): LeadRecord {
  return {
    leadId: raw[IDX.leadId] ?? "",
    submittedAt: raw[IDX.submittedAt] ?? "",
    name: raw[IDX.name] ?? "",
    email: raw[IDX.email] ?? "",
    role: raw[IDX.role] ?? "",
    company: raw[IDX.company] ?? "",
    numberOfEmployees: raw[IDX.numberOfEmployees] ?? "",
    currentMethod: raw[IDX.currentMethod] ?? "",
    biggestChallenge: raw[IDX.biggestChallenge] ?? "",
    landingPage: raw[IDX.landingPage] ?? "",
    utmSource: raw[IDX.utmSource] ?? "",
    utmMedium: raw[IDX.utmMedium] ?? "",
    utmCampaign: raw[IDX.utmCampaign] ?? "",
    status: raw[IDX.status] ?? "",
  };
}

export function filterLeadsBySearch(leads: LeadRecord[], search: string): LeadRecord[] {
  if (!search.trim()) return leads;
  const needle = search.trim().toLowerCase();
  return leads.filter(
    (lead) =>
      lead.name.toLowerCase().includes(needle) ||
      lead.email.toLowerCase().includes(needle) ||
      lead.company.toLowerCase().includes(needle)
  );
}

const CSV_HEADERS = [
  "Lead ID",
  "Submitted At (IST)",
  "Name",
  "Email",
  "Role",
  "Company",
  "Number of Employees",
  "Current Method",
  "Biggest Challenge",
  "Landing Page",
  "UTM Source",
  "UTM Medium",
  "UTM Campaign",
  "Status",
] as const;

function csvEscape(value: string): string {
  if (/[",\n]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}

export function leadsToCsv(leads: LeadRecord[]): string {
  const rows = leads.map((lead) =>
    [
      lead.leadId,
      lead.submittedAt,
      lead.name,
      lead.email,
      lead.role,
      lead.company,
      lead.numberOfEmployees,
      lead.currentMethod,
      lead.biggestChallenge,
      lead.landingPage,
      lead.utmSource,
      lead.utmMedium,
      lead.utmCampaign,
      lead.status,
    ]
      .map(csvEscape)
      .join(",")
  );
  return [CSV_HEADERS.join(","), ...rows].join("\r\n");
}

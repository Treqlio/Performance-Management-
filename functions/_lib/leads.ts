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

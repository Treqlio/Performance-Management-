import type { Env } from "./env";
import { getDb, nowMs } from "./db";
import type { ResolvedRange } from "./aggregate";
import type { LeadRecord } from "./leads";

export interface NewLead {
  id: string;
  submittedAtIst: string;
  name: string;
  email: string;
  role: string;
  company: string;
  companySize: string;
  currentMethod: string;
  biggestChallenge: string;
  landingPage: string;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  ageConfirmed: boolean;
  termsVersion: string;
  privacyVersion: string;
}

interface LeadRow {
  id: string;
  submitted_at_ist: string;
  name: string;
  email: string;
  role: string;
  company: string;
  company_size: string;
  current_method: string;
  biggest_challenge: string;
  landing_page: string;
  utm_source: string;
  utm_medium: string;
  utm_campaign: string;
  lead_status: string;
}

function rowToRecord(row: LeadRow): LeadRecord {
  return {
    leadId: row.id,
    submittedAt: row.submitted_at_ist,
    name: row.name,
    email: row.email,
    role: row.role,
    company: row.company,
    numberOfEmployees: row.company_size,
    currentMethod: row.current_method,
    biggestChallenge: row.biggest_challenge,
    landingPage: row.landing_page,
    utmSource: row.utm_source,
    utmMedium: row.utm_medium,
    utmCampaign: row.utm_campaign,
    status: row.lead_status,
  };
}

const LEAD_SELECT_COLUMNS =
  "id, submitted_at_ist, name, email, role, company, company_size, current_method, biggest_challenge, landing_page, utm_source, utm_medium, utm_campaign, lead_status";

/**
 * Inserts a new lead. Duplicate emails are detected via the
 * `email_normalized` UNIQUE constraint using ON CONFLICT DO NOTHING
 * (never a thrown constraint-violation exception to catch/parse) — a
 * `meta.changes` of 0 means the row already existed and nothing was
 * written, which the caller treats identically to Apps Script's own
 * existing "already registered" response.
 */
export async function insertLead(env: Env, lead: NewLead): Promise<{ duplicate: boolean }> {
  const result = await getDb(env)
    .prepare(
      `INSERT INTO leads (
         id, submitted_at_ist, created_at, name, email, email_normalized, role, company,
         company_size, current_method, biggest_challenge, landing_page,
         utm_source, utm_medium, utm_campaign, lead_status,
         age_confirmed, terms_version, privacy_version, accepted_at
       ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, 'New', ?16, ?17, ?18, ?3)
       ON CONFLICT (email_normalized) DO NOTHING`
    )
    .bind(
      lead.id,
      lead.submittedAtIst,
      nowMs(),
      lead.name,
      lead.email,
      lead.email.trim().toLowerCase(),
      lead.role,
      lead.company,
      lead.companySize,
      lead.currentMethod,
      lead.biggestChallenge,
      lead.landingPage,
      lead.utmSource,
      lead.utmMedium,
      lead.utmCampaign,
      lead.ageConfirmed ? 1 : 0,
      lead.termsVersion,
      lead.privacyVersion
    )
    .run();

  return { duplicate: result.meta.changes === 0 };
}

/** Same date-range semantics as the previous Sheets-based implementation:
 * compares just the "YYYY-MM-DD" portion of the stored IST timestamp. */
export async function fetchLeadsInRange(
  env: Env,
  { startDate, endDate }: ResolvedRange
): Promise<LeadRecord[]> {
  const result = await getDb(env)
    .prepare(
      `SELECT ${LEAD_SELECT_COLUMNS} FROM leads
       WHERE substr(submitted_at_ist, 1, 10) BETWEEN ?1 AND ?2
       ORDER BY submitted_at_ist DESC`
    )
    .bind(startDate, endDate)
    .all<LeadRow>();
  return result.results.map(rowToRecord);
}

/** Reads every lead ever recorded, with no date filter — used for
 * public-stats milestones (e.g. "X companies joined"), which are
 * lifetime totals, not scoped to a dashboard date range. */
export async function fetchAllLeads(env: Env): Promise<LeadRecord[]> {
  const result = await getDb(env)
    .prepare(`SELECT ${LEAD_SELECT_COLUMNS} FROM leads`)
    .all<LeadRow>();
  return result.results.map(rowToRecord);
}

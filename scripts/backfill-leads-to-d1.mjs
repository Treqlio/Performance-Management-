#!/usr/bin/env node
// One-off migration helper: reads every row from the "Early Access
// Leads" Google Sheet, reconciles each row against the LOCAL D1
// database's current `leads` table, and generates a SQL file that
// backfills only what's actually safe to backfill. Preserves the
// ORIGINAL Lead ID and Submission Timestamp string verbatim. Every
// backfilled row is marked sync_status='synced' (never 'pending') —
// marking them pending would make the companion sync worker
// (workers/sync-worker) re-trigger Apps Script's registration
// confirmation emails for historical leads.
//
// This does NOT touch the Sheet, the companion worker, or Cloudflare at
// all beyond a single read-only `wrangler d1 execute --local` query
// (never --remote, hardcoded) used purely to reconcile against what's
// already in the local database. It never writes to D1 itself — it
// only reads Google Sheets + local D1 and writes a local .sql file. It
// is never deployed and is not part of the Pages Functions build.
//
// Reconciliation: every sheet row is classified as exactly one of:
//   - NEW              — Lead ID not in D1, email not claimed by anyone else -> real INSERT.
//   - EXACT MATCH       — Lead ID already in D1 with IDENTICAL data -> safe no-op INSERT
//                         (ON CONFLICT DO NOTHING is a true no-op here, verified by diffing
//                         every relevant field first).
//   - CONFLICT          — Lead ID already in D1 but with DIFFERENT data -> never
//                         auto-applied. Emitted as a commented-out block with the exact
//                         field-level diff, flagged for manual review. Never overwrites.
//   - EMAIL COLLISION   — a DIFFERENT Lead ID already owns this normalized email in D1 ->
//                         never auto-applied (would violate the UNIQUE constraint anyway).
//                         Commented out, flagged for manual review.
//   - DUPLICATE IN BATCH — two sheet rows in THIS run share a normalized email -> same
//                         commented-out treatment as before, flagged for manual review.
//   - INVALID           — missing Lead ID or Work Email -> skipped, reported.
// Nothing is ever silently dropped: every non-NEW/EXACT-MATCH row still appears in the
// generated file as a clearly marked, non-executable comment block, and in the
// reconciliation report printed to stderr.
//
// Usage (local D1 must already have migrations applied — see
// `wrangler d1 migrations apply <db> --local` — otherwise the
// reconciliation read will fail with a clear error):
//   GOOGLE_CLIENT_EMAIL=... GOOGLE_PRIVATE_KEY=... GOOGLE_SHEET_ID=... \
//     node scripts/backfill-leads-to-d1.mjs > backfill-leads.sql 2> reconciliation-report.txt
//
// Optional: D1_DATABASE_NAME overrides the local database name used for
// reconciliation (defaults to "treqlio-db", matching wrangler.jsonc).
//
// Then review backfill-leads.sql AND reconciliation-report.txt
// (especially any CONFLICT/EMAIL COLLISION/DUPLICATE/INVALID entries —
// those require a human decision and are never auto-applied) and apply it:
//   wrangler d1 execute treqlio-db --local  --file=backfill-leads.sql   # dry run first
//   wrangler d1 execute treqlio-db --remote --file=backfill-leads.sql   # then production
//
// Safe to generate and apply more than once: every real INSERT uses
// `ON CONFLICT(id) DO NOTHING`, so re-applying the same file inserts 0
// new rows the second time, and never duplicates or overwrites a lead.

import { createSign, randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import { writeFileSync, unlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const { GOOGLE_CLIENT_EMAIL, GOOGLE_PRIVATE_KEY, GOOGLE_SHEET_ID } = process.env;
if (!GOOGLE_CLIENT_EMAIL || !GOOGLE_PRIVATE_KEY || !GOOGLE_SHEET_ID) {
  console.error(
    "Missing required environment variables: GOOGLE_CLIENT_EMAIL, GOOGLE_PRIVATE_KEY, GOOGLE_SHEET_ID"
  );
  process.exit(1);
}

const SHEET_NAME = "Early Access Leads";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const SCOPE = "https://www.googleapis.com/auth/spreadsheets.readonly";
const D1_DATABASE_NAME = process.env.D1_DATABASE_NAME || "treqlio-db";

function base64Url(input) {
  return Buffer.from(input).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function getAccessToken() {
  const header = { alg: "RS256", typ: "JWT" };
  const nowSeconds = Math.floor(Date.now() / 1000);
  const claims = {
    iss: GOOGLE_CLIENT_EMAIL,
    scope: SCOPE,
    aud: TOKEN_URL,
    iat: nowSeconds,
    exp: nowSeconds + 3600,
  };
  const unsigned = `${base64Url(JSON.stringify(header))}.${base64Url(JSON.stringify(claims))}`;

  const privateKey = GOOGLE_PRIVATE_KEY.replace(/\\n/g, "\n");
  const signer = createSign("RSA-SHA256");
  signer.update(unsigned);
  const signature = signer.sign(privateKey).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

  const assertion = `${unsigned}.${signature}`;
  const response = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
  });
  if (!response.ok) {
    throw new Error(`Google token exchange failed (${response.status}): ${await response.text()}`);
  }
  const body = await response.json();
  return body.access_token;
}

async function fetchLeadRows(accessToken) {
  const range = encodeURIComponent(`'${SHEET_NAME}'!A2:N200000`);
  const response = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${GOOGLE_SHEET_ID}/values/${range}`,
    { headers: { authorization: `Bearer ${accessToken}` } }
  );
  if (!response.ok) {
    throw new Error(`Sheets API read failed (${response.status}): ${await response.text()}`);
  }
  const body = await response.json();
  return body.values ?? [];
}

// Column order matches LEADS_COLUMNS (the retired functions/_lib/sheets-schema.ts).
const COL = {
  leadId: 0,
  submittedAtIst: 1,
  name: 2,
  email: 3,
  role: 4,
  company: 5,
  companySize: 6,
  currentMethod: 7,
  biggestChallenge: 8,
  landingPage: 9,
  utmSource: 10,
  utmMedium: 11,
  utmCampaign: 12,
  leadStatus: 13,
};

// [candidate key, D1 column name] pairs for the fields that originate
// from the sheet. Deliberately excludes created_at/sync_status/
// sync_attempts/last_synced_at/last_sync_error, which are D1-managed
// lifecycle bookkeeping, not historical sheet data.
const COMPARE_FIELDS = [
  ["submittedAtIst", "submitted_at_ist"],
  ["name", "name"],
  ["email", "email"],
  ["emailNormalized", "email_normalized"],
  ["role", "role"],
  ["company", "company"],
  ["companySize", "company_size"],
  ["currentMethod", "current_method"],
  ["biggestChallenge", "biggest_challenge"],
  ["landingPage", "landing_page"],
  ["utmSource", "utm_source"],
  ["utmMedium", "utm_medium"],
  ["utmCampaign", "utm_campaign"],
  ["leadStatus", "lead_status"],
];

function sqlString(value) {
  return `'${String(value ?? "").replace(/'/g, "''")}'`;
}

/** Best-effort IST -> epoch ms; falls back to "now" if parsing fails —
 * only used for the bookkeeping created_at column, never shown to users
 * or compared against submitted_at_ist (which is preserved verbatim). */
function istToEpochMs(submittedAtIst, fallbackMs) {
  const parsed = Date.parse(`${submittedAtIst.replace(" ", "T")}+05:30`);
  return Number.isFinite(parsed) ? parsed : fallbackMs;
}

function buildCandidate(row) {
  const leadId = row[COL.leadId] ?? "";
  const email = row[COL.email] ?? "";
  const emailNormalized = email.trim().toLowerCase();
  return {
    leadId,
    submittedAtIst: row[COL.submittedAtIst] ?? "",
    name: row[COL.name] ?? "",
    email,
    emailNormalized,
    role: row[COL.role] ?? "",
    company: row[COL.company] ?? "",
    companySize: row[COL.companySize] ?? "",
    currentMethod: row[COL.currentMethod] ?? "",
    biggestChallenge: row[COL.biggestChallenge] ?? "",
    landingPage: row[COL.landingPage] ?? "",
    utmSource: row[COL.utmSource] ?? "",
    utmMedium: row[COL.utmMedium] ?? "",
    utmCampaign: row[COL.utmCampaign] ?? "",
    leadStatus: row[COL.leadStatus] || "New",
  };
}

/** Reads the current `leads` table from LOCAL D1 only — "--local" is
 * hardcoded below and is not configurable via any flag or env var in
 * this script, so this reconciliation step can never accidentally read
 * (or, since it's read-only, "touch") the remote/production database. */
function fetchExistingLeadsFromLocalD1() {
  const sql = `SELECT id, submitted_at_ist, name, email, email_normalized, role, company, company_size, current_method, biggest_challenge, landing_page, utm_source, utm_medium, utm_campaign, lead_status FROM leads;`;
  // Written to a temp .sql file (rather than passed as a --command
  // string) so that cross-platform shell quoting of commas/spaces in
  // the SQL text is never a concern.
  const tempFile = join(tmpdir(), `treqlio-reconcile-${randomUUID()}.sql`);
  writeFileSync(tempFile, sql);
  try {
    const result = spawnSync(
      "npx",
      ["wrangler", "d1", "execute", D1_DATABASE_NAME, "--local", "--json", `--file=${tempFile}`],
      { encoding: "utf-8", shell: true, maxBuffer: 1024 * 1024 * 64 }
    );
    if (result.error) {
      throw new Error(`Failed to spawn wrangler for local D1 reconciliation read: ${result.error.message}`);
    }
    if (result.status !== 0) {
      throw new Error(
        `Failed to read existing leads from local D1 (exit ${result.status}). ` +
          `Has \`wrangler d1 migrations apply ${D1_DATABASE_NAME} --local\` been run? ` +
          `stderr: ${result.stderr || "(empty)"}\nstdout: ${result.stdout || "(empty)"}`
      );
    }
    let parsed;
    try {
      parsed = JSON.parse(result.stdout);
    } catch (error) {
      throw new Error(
        `Could not parse wrangler JSON output while reading local D1: ${error.message}\n${result.stdout}`
      );
    }
    const first = parsed?.[0];
    if (!first?.success) {
      throw new Error(`Local D1 reconciliation query did not succeed: ${JSON.stringify(first)}`);
    }
    return first.results ?? [];
  } finally {
    try {
      unlinkSync(tempFile);
    } catch {
      // best-effort cleanup only
    }
  }
}

function buildExistingIndexes(existingRows) {
  const byId = new Map();
  const byEmail = new Map(); // emailNormalized -> owning id
  for (const row of existingRows) {
    byId.set(row.id, row);
    byEmail.set(row.email_normalized, row.id);
  }
  return { byId, byEmail };
}

function diffFields(candidate, existingRow) {
  const diffs = [];
  for (const [candidateKey, dbKey] of COMPARE_FIELDS) {
    const incoming = String(candidate[candidateKey] ?? "");
    const existing = String(existingRow[dbKey] ?? "");
    if (incoming !== existing) {
      diffs.push({ field: dbKey, incoming, existing });
    }
  }
  return diffs;
}

function buildInsert(row, leadId, email, emailNormalized, backfillRunMs) {
  const submittedAtIst = row[COL.submittedAtIst] ?? "";
  const createdAt = istToEpochMs(submittedAtIst, backfillRunMs);

  const values = [
    sqlString(leadId),
    sqlString(submittedAtIst),
    createdAt,
    sqlString(row[COL.name] ?? ""),
    sqlString(email),
    sqlString(emailNormalized),
    sqlString(row[COL.role] ?? ""),
    sqlString(row[COL.company] ?? ""),
    sqlString(row[COL.companySize] ?? ""),
    sqlString(row[COL.currentMethod] ?? ""),
    sqlString(row[COL.biggestChallenge] ?? ""),
    sqlString(row[COL.landingPage] ?? ""),
    sqlString(row[COL.utmSource] ?? ""),
    sqlString(row[COL.utmMedium] ?? ""),
    sqlString(row[COL.utmCampaign] ?? ""),
    sqlString(row[COL.leadStatus] || "New"),
    "'synced'", // never 'pending' — these are historical, already-emailed registrations
    0,
    backfillRunMs,
  ];

  return (
    `INSERT INTO leads (id, submitted_at_ist, created_at, name, email, email_normalized, role, company, company_size, current_method, biggest_challenge, landing_page, utm_source, utm_medium, utm_campaign, lead_status, sync_status, sync_attempts, last_synced_at)\n` +
    `VALUES (${values.join(", ")})\n` +
    `ON CONFLICT (id) DO NOTHING;`
  );
}

function asComment(text) {
  return `-- ${text.replace(/\n/g, "\n-- ")}`;
}

function buildExactMatchStatement(row, leadId, email, emailNormalized, backfillRunMs) {
  return (
    `-- EXACT MATCH — Lead ID ${sqlString(leadId)} is already present in D1 with identical ` +
    `data (verified field-by-field). Safe no-op; included for completeness/audit, not required:\n` +
    buildInsert(row, leadId, email, emailNormalized, backfillRunMs)
  );
}

function buildConflictBlock(leadId, email, diffs, row, backfillRunMs) {
  const diffLines = diffs
    .map((d) => `  - ${d.field}: existing D1 value=${sqlString(d.existing)} vs incoming sheet value=${sqlString(d.incoming)}`)
    .join("\n");
  const candidateSql = buildInsert(row, leadId, email, row[COL.email].trim().toLowerCase(), backfillRunMs);
  return asComment(
    `!! MANUAL REVIEW REQUIRED — CONFLICT: Lead ID ${leadId} already exists in D1 with DIFFERENT data.\n` +
      `Never auto-applied — resolve by hand (confirm which source is correct, then write an explicit UPDATE if needed):\n` +
      diffLines +
      `\nCandidate statement (NOT executable as written):\n` +
      candidateSql
  );
}

function buildEmailCollisionBlock(leadId, email, existingOwnerId, row, backfillRunMs) {
  const candidateSql = buildInsert(row, leadId, email, row[COL.email].trim().toLowerCase(), backfillRunMs);
  return asComment(
    `!! MANUAL REVIEW REQUIRED — EMAIL COLLISION: Lead ID ${leadId} (email ${email}) shares its normalized ` +
      `email with EXISTING D1 lead ${existingOwnerId}. Applying this INSERT as written would violate the ` +
      `leads.email_normalized UNIQUE constraint. Never auto-applied.\n` +
      `Candidate statement (NOT executable as written):\n` +
      candidateSql
  );
}

function buildBatchDuplicateBlock(leadId, email, batchOwnerId, row, backfillRunMs) {
  const candidateSql = buildInsert(row, leadId, email, row[COL.email].trim().toLowerCase(), backfillRunMs);
  return asComment(
    `!! MANUAL REVIEW REQUIRED — DUPLICATE EMAIL WITHIN THIS BATCH (also claimed by Lead ID ${batchOwnerId}):\n` +
      candidateSql
  );
}

function printReport(totalSourceRows, existingCount, report) {
  console.error("=== Reconciliation report ===");
  console.error(`Source rows read from sheet: ${totalSourceRows}`);
  console.error(`Existing rows already in local D1 (reconciliation baseline): ${existingCount}`);
  console.error("");
  console.error(`EXACT MATCHES (already in D1, identical data, safe no-op): ${report.exactMatches.length}`);
  for (const r of report.exactMatches) console.error(`  - ${r.leadId} (${r.email})`);
  console.error(`NEW RECORDS (not in D1, safe to insert): ${report.newRecords.length}`);
  for (const r of report.newRecords) console.error(`  - ${r.leadId} (${r.email})`);
  console.error(`CONFLICTS — same Lead ID, different data (MANUAL REVIEW, never auto-applied): ${report.conflicts.length}`);
  for (const r of report.conflicts) {
    console.error(`  - ${r.leadId} (${r.email}): fields differing -> ${r.diffs.map((d) => d.field).join(", ")}`);
  }
  console.error(`EMAIL COLLISIONS vs existing D1 leads (MANUAL REVIEW, never auto-applied): ${report.emailCollisions.length}`);
  for (const r of report.emailCollisions) {
    console.error(`  - ${r.leadId} (${r.email}) collides with existing lead ${r.existingOwnerId}`);
  }
  console.error(`DUPLICATE EMAILS within this batch (MANUAL REVIEW, never auto-applied): ${report.duplicatesInBatch.length}`);
  for (const r of report.duplicatesInBatch) {
    console.error(`  - ${r.leadId} (${r.email}) also claimed by ${r.batchOwnerId}`);
  }
  console.error(`INVALID/incomplete source rows (skipped): ${report.invalid.length}`);
  for (const r of report.invalid) {
    console.error(`  - leadId=${r.leadId || "(missing)"} email=${r.email || "(missing)"}: ${r.reason}`);
  }
  console.error("==============================\n");
}

async function main() {
  const accessToken = await getAccessToken();
  const rows = await fetchLeadRows(accessToken);
  const backfillRunMs = Date.now();

  console.error(`Reconciling against LOCAL D1 database "${D1_DATABASE_NAME}" only (never --remote)...`);
  const existingRows = fetchExistingLeadsFromLocalD1();
  const { byId: existingById, byEmail: existingByEmail } = buildExistingIndexes(existingRows);

  const seenEmails = new Map(); // normalized email -> first Lead ID claiming it within this batch
  const statements = [];
  const report = {
    exactMatches: [],
    newRecords: [],
    conflicts: [],
    emailCollisions: [],
    duplicatesInBatch: [],
    invalid: [],
  };

  for (const row of rows) {
    const leadId = row[COL.leadId] ?? "";
    const email = row[COL.email] ?? "";
    const emailNormalized = email.trim().toLowerCase();

    if (!leadId || !emailNormalized) {
      report.invalid.push({ leadId, email, reason: "missing Lead ID or Work Email" });
      continue;
    }

    const existingRow = existingById.get(leadId);
    if (existingRow) {
      const candidate = buildCandidate(row);
      const diffs = diffFields(candidate, existingRow);
      if (diffs.length === 0) {
        report.exactMatches.push({ leadId, email });
        statements.push(buildExactMatchStatement(row, leadId, email, emailNormalized, backfillRunMs));
      } else {
        report.conflicts.push({ leadId, email, diffs });
        statements.push(buildConflictBlock(leadId, email, diffs, row, backfillRunMs));
      }
      continue;
    }

    const existingOwnerId = existingByEmail.get(emailNormalized);
    if (existingOwnerId && existingOwnerId !== leadId) {
      report.emailCollisions.push({ leadId, email, existingOwnerId });
      statements.push(buildEmailCollisionBlock(leadId, email, existingOwnerId, row, backfillRunMs));
      continue;
    }

    const batchOwnerId = seenEmails.get(emailNormalized);
    if (batchOwnerId && batchOwnerId !== leadId) {
      report.duplicatesInBatch.push({ leadId, email, batchOwnerId });
      statements.push(buildBatchDuplicateBlock(leadId, email, batchOwnerId, row, backfillRunMs));
      continue;
    }

    seenEmails.set(emailNormalized, leadId);
    report.newRecords.push({ leadId, email });
    statements.push(buildInsert(row, leadId, email, emailNormalized, backfillRunMs));
  }

  printReport(rows.length, existingRows.length, report);

  console.log(`-- Generated by scripts/backfill-leads-to-d1.mjs at ${new Date(backfillRunMs).toISOString()}`);
  console.log(
    `-- Source rows: ${rows.length} | existing in local D1: ${existingRows.length} | ` +
      `exact matches: ${report.exactMatches.length} | new: ${report.newRecords.length} | ` +
      `CONFLICTS (manual review): ${report.conflicts.length} | ` +
      `EMAIL COLLISIONS (manual review): ${report.emailCollisions.length} | ` +
      `duplicate-in-batch (manual review): ${report.duplicatesInBatch.length} | ` +
      `invalid/skipped: ${report.invalid.length}`
  );
  console.log("");
  console.log(statements.join("\n"));

  const needsReview =
    report.conflicts.length + report.emailCollisions.length + report.duplicatesInBatch.length + report.invalid.length;
  if (needsReview > 0) {
    console.error(
      `${needsReview} row(s) require manual review before this file can be applied — see the ` +
        `CONFLICT/EMAIL COLLISION/DUPLICATE/INVALID sections above and the matching comment blocks in the SQL output.`
    );
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

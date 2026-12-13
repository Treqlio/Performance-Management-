#!/usr/bin/env node
// READ-ONLY reconciliation tool for the Leads backfill. Compares the
// "Early Access Leads" Google Sheet against the REMOTE/PRODUCTION D1
// database and reports what a real backfill would do — it never
// writes to D1 and never modifies the Sheet.
//
// This is a DELIBERATELY SEPARATE script from
// scripts/backfill-leads-to-d1.mjs, which is hardcoded to --local and
// must stay that way. Never add a --remote flag or an env var toggle to
// that script as a shortcut — this file exists so remote access is its
// own explicit, clearly-named, read-only tool instead of a casual
// option bolted onto the write-capable one.
//
// This script issues exactly one kind of D1 call: a read-only SELECT
// against the remote `leads` table via `wrangler d1 execute --remote`.
// It never runs INSERT/UPDATE/DELETE against D1, local or remote, and
// never calls the Sheets API with anything but its read-only scope.
//
// Usage:
//   GOOGLE_CLIENT_EMAIL=... GOOGLE_PRIVATE_KEY=... GOOGLE_SHEET_ID=... \
//     node scripts/reconcile-leads-against-production-d1.mjs
//
// Optional: D1_DATABASE_NAME overrides the remote database name used
// for reconciliation (defaults to "treqlio-db", matching wrangler.jsonc).
//
// Output: a human-readable reconciliation report + recommendation on
// stdout, and (for later reference only, NOT applied by this script) a
// preview of the SQL a real backfill would run, written to the path
// given by RECONCILIATION_SQL_PREVIEW_PATH if set.

import { createSign } from "node:crypto";
import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";

const { GOOGLE_CLIENT_EMAIL, GOOGLE_PRIVATE_KEY, GOOGLE_SHEET_ID } = process.env;
if (!GOOGLE_CLIENT_EMAIL || !GOOGLE_PRIVATE_KEY || !GOOGLE_SHEET_ID) {
  console.error(
    "Missing required environment variables: GOOGLE_CLIENT_EMAIL, GOOGLE_PRIVATE_KEY, GOOGLE_SHEET_ID"
  );
  process.exit(1);
}

const SHEET_NAME = "Early Access Leads";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const SHEETS_SCOPE = "https://www.googleapis.com/auth/spreadsheets.readonly";
const D1_DATABASE_NAME = process.env.D1_DATABASE_NAME || "treqlio-db";

function base64Url(input) {
  return Buffer.from(input).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function getAccessToken() {
  const header = { alg: "RS256", typ: "JWT" };
  const nowSeconds = Math.floor(Date.now() / 1000);
  const claims = {
    iss: GOOGLE_CLIENT_EMAIL,
    scope: SHEETS_SCOPE,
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
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }),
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

// Column order matches LEADS_COLUMNS (the retired functions/_lib/sheets-schema.ts) —
// identical to scripts/backfill-leads-to-d1.mjs.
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

/** The ONLY D1 call in this script: a read-only SELECT against the
 * REMOTE database. "--remote" is hardcoded here — deliberately, this is
 * the one place in the whole backfill toolchain where that's allowed,
 * and it is never a write.
 *
 * Uses `--command` (not `--file`): `wrangler d1 execute --remote --file`
 * uploads the SQL file and returns only a terse execution summary (no
 * row data), whereas `--command` returns full per-row results. The
 * command line is built and quoted manually (rather than passed as a
 * spawnSync `args` array) because Node's `shell: true` on win32 joins
 * an args array with plain spaces and does NOT quote elements itself,
 * which would otherwise split this multi-word SQL string into several
 * broken arguments. */
function fetchExistingLeadsFromRemoteD1() {
  const sql = `SELECT id, submitted_at_ist, name, email, email_normalized, role, company, company_size, current_method, biggest_challenge, landing_page, utm_source, utm_medium, utm_campaign, lead_status FROM leads;`;
  const escapedSql = sql.replace(/"/g, '\\"');
  const commandLine = `npx wrangler d1 execute ${D1_DATABASE_NAME} --remote --json --command "${escapedSql}"`;

  const result = spawnSync(commandLine, { encoding: "utf-8", shell: true, maxBuffer: 1024 * 1024 * 64 });
  if (result.error) {
    throw new Error(`Failed to spawn wrangler for remote D1 reconciliation read: ${result.error.message}`);
  }
  if (result.status !== 0) {
    throw new Error(
      `Failed to read existing leads from remote D1 (exit ${result.status}). ` +
        `Have the production migrations been applied (wrangler d1 migrations apply ${D1_DATABASE_NAME} --remote)? ` +
        `stderr: ${result.stderr || "(empty)"}\nstdout: ${result.stdout || "(empty)"}`
    );
  }
  let parsed;
  try {
    parsed = JSON.parse(result.stdout);
  } catch (error) {
    throw new Error(
      `Could not parse wrangler JSON output while reading remote D1: ${error.message}\n${result.stdout}`
    );
  }
  const first = parsed?.[0];
  if (!first?.success) {
    throw new Error(`Remote D1 reconciliation query did not succeed: ${JSON.stringify(first)}`);
  }
  if (first.meta?.changed_db || (first.meta?.rows_written ?? 0) > 0) {
    // Defense in depth: this script must never write. If D1 ever
    // reports a write happened from a plain SELECT, treat it as fatal
    // rather than silently continuing.
    throw new Error(
      "Refusing to continue: the read-only reconciliation query reported a database write " +
        `(rows_written=${first.meta?.rows_written}, changed_db=${first.meta?.changed_db}). This should be impossible for a SELECT.`
    );
  }
  return first.results ?? [];
}

function buildExistingIndexes(existingRows) {
  const byId = new Map();
  const byEmail = new Map();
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

function buildInsertPreview(row, leadId, email, emailNormalized, backfillRunMs) {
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
    "'synced'",
    0,
    backfillRunMs,
  ];
  return (
    `INSERT INTO leads (id, submitted_at_ist, created_at, name, email, email_normalized, role, company, company_size, current_method, biggest_challenge, landing_page, utm_source, utm_medium, utm_campaign, lead_status, sync_status, sync_attempts, last_synced_at)\n` +
    `VALUES (${values.join(", ")})\n` +
    `ON CONFLICT (id) DO NOTHING; -- PREVIEW ONLY, NOT APPLIED BY THIS SCRIPT`
  );
}

async function main() {
  const accessToken = await getAccessToken();
  const rows = await fetchLeadRows(accessToken);
  const runMs = Date.now();

  console.log(`Reconciling "Early Access Leads" against REMOTE/PRODUCTION D1 database "${D1_DATABASE_NAME}" (read-only).`);
  console.log("This script performs no writes to D1 and makes no changes to the Google Sheet.\n");

  const existingRows = fetchExistingLeadsFromRemoteD1();
  const { byId: existingById, byEmail: existingByEmail } = buildExistingIndexes(existingRows);

  const seenEmails = new Map();
  const previewStatements = [];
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
        previewStatements.push(
          `-- EXACT MATCH (already present in production D1, identical data):\n` +
            buildInsertPreview(row, leadId, email, emailNormalized, runMs)
        );
      } else {
        report.conflicts.push({ leadId, email, diffs });
        previewStatements.push(
          `-- !! CONFLICT — Lead ID ${leadId} exists in production D1 with DIFFERENT data: ` +
            `${diffs.map((d) => d.field).join(", ")} differ. NEVER auto-apply.`
        );
      }
      continue;
    }

    const existingOwnerId = existingByEmail.get(emailNormalized);
    if (existingOwnerId && existingOwnerId !== leadId) {
      report.emailCollisions.push({ leadId, email, existingOwnerId });
      previewStatements.push(
        `-- !! EMAIL COLLISION — Lead ID ${leadId} (email ${email}) shares its normalized email ` +
          `with EXISTING production lead ${existingOwnerId}. NEVER auto-apply.`
      );
      continue;
    }

    const batchOwnerId = seenEmails.get(emailNormalized);
    if (batchOwnerId && batchOwnerId !== leadId) {
      report.duplicatesInBatch.push({ leadId, email, batchOwnerId });
      previewStatements.push(
        `-- !! DUPLICATE EMAIL WITHIN THIS BATCH (also claimed by Lead ID ${batchOwnerId}): ${leadId} (${email})`
      );
      continue;
    }

    seenEmails.set(emailNormalized, leadId);
    report.newRecords.push({ leadId, email });
    previewStatements.push(buildInsertPreview(row, leadId, email, emailNormalized, runMs));
  }

  console.log("=== Production reconciliation report ===");
  console.log(`Source rows read from sheet: ${rows.length}`);
  console.log(`Existing rows already in PRODUCTION D1: ${existingRows.length}`);
  console.log("");
  console.log(`EXACT MATCHES (already in production, identical data, safe no-op): ${report.exactMatches.length}`);
  for (const r of report.exactMatches) console.log(`  - ${r.leadId} (${r.email})`);
  console.log(`NEW RECORDS (not in production, would be safe to insert): ${report.newRecords.length}`);
  for (const r of report.newRecords) console.log(`  - ${r.leadId} (${r.email})`);
  console.log(`CONFLICTS — same Lead ID, different data (BLOCKS backfill, manual review required): ${report.conflicts.length}`);
  for (const r of report.conflicts) {
    console.log(`  - ${r.leadId} (${r.email}): fields differing -> ${r.diffs.map((d) => d.field).join(", ")}`);
  }
  console.log(`EMAIL COLLISIONS vs existing production leads (BLOCKS backfill, manual review required): ${report.emailCollisions.length}`);
  for (const r of report.emailCollisions) {
    console.log(`  - ${r.leadId} (${r.email}) collides with existing production lead ${r.existingOwnerId}`);
  }
  console.log(`DUPLICATE EMAILS within this batch (BLOCKS those rows, manual review required): ${report.duplicatesInBatch.length}`);
  for (const r of report.duplicatesInBatch) {
    console.log(`  - ${r.leadId} (${r.email}) also claimed by ${r.batchOwnerId}`);
  }
  console.log(`INVALID/incomplete source rows (skipped): ${report.invalid.length}`);
  for (const r of report.invalid) {
    console.log(`  - leadId=${r.leadId || "(missing)"} email=${r.email || "(missing)"}: ${r.reason}`);
  }
  console.log("==========================================\n");

  const blockingIssues =
    report.conflicts.length + report.emailCollisions.length + report.duplicatesInBatch.length;

  if (blockingIssues > 0) {
    console.log(
      `RECOMMENDATION: NOT SAFE TO PROCEED YET. ${blockingIssues} row(s) have an unresolved conflict/collision ` +
        `against production data (see above). Resolve each manually before running the real backfill. Rows not ` +
        `involved in a conflict (${report.newRecords.length} new, ${report.exactMatches.length} exact match) would ` +
        `still be safe on their own.`
    );
  } else if (report.invalid.length > 0) {
    console.log(
      `RECOMMENDATION: SAFE TO PROCEED for the ${report.newRecords.length + report.exactMatches.length} valid row(s). ` +
        `${report.invalid.length} row(s) were skipped as invalid (missing Lead ID/email) — confirm those are expected ` +
        `before proceeding.`
    );
  } else {
    console.log(
      `RECOMMENDATION: SAFE TO PROCEED. All ${rows.length} source row(s) are either already present and identical ` +
        `(${report.exactMatches.length}) or genuinely new (${report.newRecords.length}) — no conflicts, no email ` +
        `collisions, no duplicates, no invalid rows against production D1.`
    );
  }

  if (process.env.RECONCILIATION_SQL_PREVIEW_PATH) {
    const header =
      `-- PREVIEW ONLY — generated by scripts/reconcile-leads-against-production-d1.mjs at ${new Date(runMs).toISOString()}\n` +
      `-- This file was NOT applied to any database. It is a preview of what the real backfill would run.\n\n`;
    writeFileSync(process.env.RECONCILIATION_SQL_PREVIEW_PATH, header + previewStatements.join("\n") + "\n");
    console.log(`\nSQL preview (not applied) written to ${process.env.RECONCILIATION_SQL_PREVIEW_PATH}`);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

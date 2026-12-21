# Analytics backend & private dashboard

Tracking infrastructure for the Treqlio marketing site: visitor behaviour, traffic sources, CTA
clicks, and early-access signups, monitored from a private `/admin/` dashboard.

- **Storage**: Cloudflare D1 (`DB` binding) — the sole persistent store for website events, daily
  summaries, admin configuration, admin sessions, rate-limit counters, and leads. There is no KV
  namespace anywhere in this project anymore.
- **Backend**: Cloudflare Pages Functions (`functions/`), deployed alongside the static site.
- **Leads/Google Sheets**: D1's `leads` table is the system of record for registrations. Each new
  lead is delivered asynchronously — via a Cloudflare Queue and a separate companion Worker
  (`workers/sync-worker/`) — to the existing Google Apps Script Web App
  (`apps-script/Code.gs`, unchanged), which still owns writing to the "Early Access Leads" Google
  Sheet tab and sending both registration emails. Cloudflare never calls the Google Sheets API
  directly anymore; the only HTTP call to Google is the HMAC-signed Apps Script bridge.
- **Historical Sheets data**: the "Website Events", "Daily Summary", and "Configuration" tabs are
  left exactly as they were (never deleted, renamed, or reordered) but are no longer read or
  written by the application — they are historical-only. "Early Access Leads" remains live.

This document is the operational reference for provisioning, deploying, and recovering this
stack after the Cloudflare Workers KV → D1 migration. If you're looking for how the legacy
Sheets-only architecture worked, see git history before this migration — that design is fully
retired.

> **Consent:** the site records events only for visitors who allowed analytics in the consent
> banner, so the dashboard's visitor and event counts cover those visitors only and will be lower
> than before the banner was added. Registrations are always saved.

## 1. Architecture at a glance

```
Browser ──POST /api/events──────────────► Pages Functions ──► D1 (events, rate_limit_counters)
Browser ──POST /api/waitlist────────────► Pages Functions ──► D1 (leads, rate_limit_counters)
                                                 │
                                                 └──enqueue {leadId}──► Cloudflare Queue
                                                                        (treqlio-lead-sync)
                                                                              │
                                                              consumed by workers/sync-worker
                                                                              │
                                                     HMAC-signed HTTP POST, same payload shape
                                                     as before this migration
                                                                              │
                                                                              ▼
                                                        Google Apps Script Web App (Code.gs)
                                                        → "Early Access Leads" tab + 2 emails
                                                        (unchanged by this migration)

Admin browser ──/admin/*, /api/admin/*──► Pages Functions ──► D1 (admin_sessions, admin_config,
                                                                   events, leads, daily_summary,
                                                                   response_cache)

workers/sync-worker also runs a 5-minute cron sweep against the SAME D1 database, for any lead
the queue delivery missed, and cleans up expired response_cache rows.
```

Two independently deployable units share one D1 database:
1. **The Pages project** (`treqlio`, repo root `wrangler.jsonc`) — the website + all `/api/*` and
   `/admin/*` Pages Functions. No Google access, no KV.
2. **The companion Worker** (`treqlio-sync-worker`, `workers/sync-worker/wrangler.toml`) — the
   only thing in this codebase that still talks to Google (via Apps Script, never the Sheets API
   directly). Cloudflare Pages cannot run Cron Triggers, which is why this exists as a separate
   Worker rather than another Pages Function.

Both must be deployed for the system to work end-to-end — see §6.

## 2. Infrastructure provisioning

Run once per environment (production, and again for any preview/staging environment you want
fully isolated). None of this is destructive on its own, but read the warnings before running
anything against `--remote`.

### 2a. D1 database

```bash
wrangler d1 create treqlio-db
```

Copy the returned `database_id` into **both**:
- `wrangler.jsonc` → `d1_databases[0].database_id`
- `workers/sync-worker/wrangler.toml` → `[[d1_databases]] database_id`

Both must point at the exact same database — the Worker reads/writes the same `leads` table the
Pages project writes to.

### 2b. Cloudflare Queue + dead-letter queue

```bash
wrangler queues create treqlio-lead-sync
wrangler queues create treqlio-lead-sync-dlq
```

`treqlio-lead-sync` is the producer/consumer queue (`functions/api/waitlist.ts` produces,
`workers/sync-worker` consumes). `treqlio-lead-sync-dlq` receives any message that exhausts the
consumer's `max_retries` (5, set in `workers/sync-worker/wrangler.toml`) without succeeding — see
§7 for how to inspect and recover messages that land there.

**Warning**: deleting either queue while messages are in flight discards those messages
permanently. If you ever need to delete and recreate `treqlio-lead-sync`, drain it first (let the
consumer catch up, or manually copy any pending leads using the `sync_status` column in D1 — see
§9).

### 2c. Google Sheets / Apps Script (leads only)

The "Early Access Leads" tab and the Apps Script Web App it's wired to are **unchanged by this
migration** — if they're already set up from before, skip to §2d. If setting up fresh, follow
`apps-script/README.md` in full (Script Properties, Web App deployment, optional retry trigger).
You need, from that setup:
- `APPS_SCRIPT_URL` — the deployed Web App's `/exec` URL
- `APPS_SCRIPT_SHARED_SECRET` — the HMAC secret shared between Cloudflare and Apps Script

Both now belong to the **companion Worker**, not the Pages project — see §3.

### 2d. Google Cloud service account (backfill script only)

Only needed if you have historical leads sitting in the Google Sheet from before this migration
that must be imported into D1 (see §6). If you're starting fresh with no pre-D1 leads, skip this
entirely — nothing else in the current architecture uses a Google service account.

1. In the [Google Cloud Console](https://console.cloud.google.com/), reuse or create a project
   with the **Google Sheets API** enabled, and a service account with a JSON key (see the old
   setup steps preserved in git history, or recreate: IAM & Admin → Service Accounts → Create →
   Keys → Create new key → JSON).
2. Share the spreadsheet containing "Early Access Leads" with that service account's
   `client_email`. **Viewer access is sufficient** going forward — the backfill script only reads,
   it never writes to the Sheet.
3. You'll need three values from this for the backfill script only (§6): `client_email` →
   `GOOGLE_CLIENT_EMAIL`, `private_key` → `GOOGLE_PRIVATE_KEY`, and the spreadsheet ID from its
   URL → `GOOGLE_SHEET_ID`. These are passed as plain local environment variables to a one-off
   Node script — they are **not** Cloudflare secrets anymore, and nothing in `functions/` or
   `workers/sync-worker/` reads them.

## 3. Environment variables & secrets

Three separate components now have separate secrets. Nothing is shared between them except
`APPS_SCRIPT_URL` / `APPS_SCRIPT_SHARED_SECRET`, which must be the **same value** on the Worker
side as whatever Apps Script was configured with in §2c.

### Pages project (`treqlio`)

Set via `wrangler pages secret put <NAME>` (or `.dev.vars`, gitignored, for local dev):

| Variable | Where it comes from |
|---|---|
| `ADMIN_USERNAME` | Whatever you want the dashboard login username to be |
| `ADMIN_PASSWORD_HASH` | Output of `scripts/hash-admin-password.mjs` — see §11 |
| `SESSION_SECRET` | Any long random string, e.g. `node -e "console.log(crypto.randomUUID())"` (currently unused by any code path — reserved) |

`DB` (D1) and `LEAD_SYNC_QUEUE` (Queue producer) are **bindings**, configured in `wrangler.jsonc`,
not secrets — see §2a/§2b.

**No `GOOGLE_*` or `APPS_SCRIPT_*` variables belong to the Pages project anymore.** If any are
still set as Pages secrets from before this migration, they are inert (nothing reads them) and
can be safely removed with `wrangler pages secret delete <NAME>` once you've confirmed the new
deployment is healthy.

### Companion Worker (`treqlio-sync-worker`)

Set via `wrangler secret put <NAME>`, run from inside `workers/sync-worker/`:

| Variable | Where it comes from |
|---|---|
| `APPS_SCRIPT_URL` | The Apps Script Web App's `/exec` URL — §2c |
| `APPS_SCRIPT_SHARED_SECRET` | The HMAC secret from Apps Script's Script Properties — §2c |

`DB` is a binding (same database as the Pages project), configured in
`workers/sync-worker/wrangler.toml`.

### Backfill script (`scripts/backfill-leads-to-d1.mjs`)

Passed as **plain shell environment variables** when you run the script manually — never stored
as a Cloudflare secret, never committed:

| Variable | Where it comes from |
|---|---|
| `GOOGLE_CLIENT_EMAIL` | Service account JSON — §2d |
| `GOOGLE_PRIVATE_KEY` | Service account JSON — §2d (keep the `\n` escapes exactly as in the JSON file) |
| `GOOGLE_SHEET_ID` | Spreadsheet URL — §2d |

## 4. Deployment order & commands

Run in this exact order. Steps marked **(remote, irreversible-ish)** touch production state —
read §9 before running them if anything looks wrong partway through.

```bash
# 1. Provision infrastructure (§2) — one-time, skip if already done.
wrangler d1 create treqlio-db
wrangler queues create treqlio-lead-sync
wrangler queues create treqlio-lead-sync-dlq
# → fill in database_id in wrangler.jsonc AND workers/sync-worker/wrangler.toml

# 2. Apply D1 migrations locally first, to catch a bad migration before it ever touches
#    production (see §5 for what each file does).
wrangler d1 migrations apply treqlio-db --local

# 3. Apply the SAME migrations to the remote (production) database. (remote)
wrangler d1 migrations apply treqlio-db --remote

# 4. If you have historical leads to import, run the backfill (§6) — generate the SQL file,
#    review it, apply it locally first, then remote. (remote, if you proceed past the local step)
GOOGLE_CLIENT_EMAIL=... GOOGLE_PRIVATE_KEY=... GOOGLE_SHEET_ID=... \
  node scripts/backfill-leads-to-d1.mjs > backfill-leads.sql
wrangler d1 execute treqlio-db --local  --file=backfill-leads.sql
wrangler d1 execute treqlio-db --remote --file=backfill-leads.sql

# 5. Set secrets for both components (§3) if not already set.
wrangler pages secret put ADMIN_USERNAME
wrangler pages secret put ADMIN_PASSWORD_HASH
wrangler pages secret put SESSION_SECRET
cd workers/sync-worker
npm install
wrangler secret put APPS_SCRIPT_URL
wrangler secret put APPS_SCRIPT_SHARED_SECRET
cd ../..

# 6. Deploy the companion Worker FIRST. (remote)
cd workers/sync-worker
npm run deploy          # = wrangler deploy --config wrangler.toml
cd ../..

# 7. Deploy the Pages project. (remote)
npm run pages:deploy
# = npm run build && wrangler pages deploy ./dist
```

**Why the Worker must deploy before Pages** (step 6 before step 7): as soon as the Pages
deployment goes live, `/api/waitlist` starts enqueueing to `treqlio-lead-sync`. If the Worker
consumer isn't deployed yet, those messages simply wait in the queue (Cloudflare Queues retain
undelivered messages) and get picked up as soon as the Worker is deployed — nothing is lost, but
leads will sit at `sync_status='pending'` (no Sheets row, no emails) until that happens. Deploying
the Worker first avoids that window entirely.

**Always run Worker commands via `npm run deploy`/`npm run dev` from `workers/sync-worker/`,
never bare `wrangler deploy`/`wrangler dev`.** With this repo's Wrangler version, running the bare
command from that directory without an explicit `--config` resolves to the *root* `wrangler.jsonc`
(the Pages project) instead of the Worker's own `wrangler.toml`, and fails with "Missing
entry-point to Worker script". Both npm scripts already pin `--config wrangler.toml` to avoid this.

Local development (both components, in two terminals):

```bash
npm run pages:dev              # = npm run build && wrangler pages dev ./dist
cd workers/sync-worker && npm run dev   # = wrangler dev --config wrangler.toml
```

## 5. D1 schema migrations

All seven files in `migrations/` are pure additive DDL (`CREATE TABLE` / `CREATE INDEX`) — none
of them delete or mutate existing data, so applying them is safe to run more than once (Wrangler
tracks applied migrations in its own `d1_migrations` table and skips ones already applied).

| File | Creates |
|---|---|
| `0001_sessions.sql` | `admin_sessions` — replaces KV's `session:<token>` keys |
| `0002_rate_limits.sql` | `rate_limit_counters` — replaces KV's per-key fixed-window counters |
| `0003_leads.sql` | `leads` — the registrations table, with `sync_status`/`sync_attempts`/`last_synced_at`/`last_sync_error` outbox columns |
| `0004_response_cache.sql` | `response_cache` — waitlist idempotency replay + dashboard-section caching |
| `0005_events.sql` | `events` — all 24 original "Website Events" columns, `event_id` UNIQUE |
| `0006_admin_config.sql` | `admin_config` — key/value configuration, read with no caching layer |
| `0007_daily_summary.sql` | `daily_summary` — one upserted row per date |

Apply with `wrangler d1 migrations apply treqlio-db --local` (then `--remote`). To add a new
migration later, use `wrangler d1 migrations create treqlio-db <description>` so numbering and
the tracking table stay consistent.

**Inspecting state**: `wrangler d1 execute treqlio-db --remote --command "SELECT * FROM d1_migrations"`
shows exactly which migrations have been applied to production.

## 6. Historical lead backfill

Only needed once, to carry pre-D1 registrations from the "Early Access Leads" Google Sheet into
D1. Skip entirely for a fresh deployment with no prior leads.

```bash
GOOGLE_CLIENT_EMAIL=... GOOGLE_PRIVATE_KEY=... GOOGLE_SHEET_ID=... \
  node scripts/backfill-leads-to-d1.mjs > backfill-leads.sql
```

**Before applying anywhere**, open `backfill-leads.sql` and read the header comment block it
prints — it reports exactly how many source rows were read, how many `INSERT` statements were
generated, and lists every row it skipped or flagged, with a reason:
- `missing Lead ID or Work Email` — a genuinely incomplete source row; not imported.
- `duplicate email also claimed by Lead ID <X>` — two different Lead IDs in the Sheet share the
  same normalized email. The colliding row's `INSERT` is emitted **commented out**
  (`-- DUPLICATE EMAIL, NEEDS MANUAL REVIEW`), never silently dropped — decide by hand whether to
  uncomment and apply it, merge it manually, or leave it out, then re-run the script once the
  Sheet itself is corrected if you want a clean regeneration.

Every generated `INSERT` uses `ON CONFLICT (id) DO NOTHING`, so:
- Re-running the exact same file is always safe — a second run inserts 0 new rows.
- Every backfilled row is written with `sync_status='synced'` (never `'pending'`) — this is
  deliberate. If backfilled rows were `'pending'`, the companion Worker would enqueue them for
  Apps Script on its next sweep and re-send both registration emails for registrations that
  already happened, potentially months ago.
- The original `Lead ID` and `Submission Timestamp (IST)` strings are preserved verbatim from the
  Sheet — never regenerated.

Apply order, same as any migration: local first, then remote.

```bash
wrangler d1 execute treqlio-db --local  --file=backfill-leads.sql
# inspect the result — e.g. compare row counts:
wrangler d1 execute treqlio-db --local --command "SELECT count(*) FROM leads"
# then, once satisfied:
wrangler d1 execute treqlio-db --remote --file=backfill-leads.sql
```

**Warning**: `wrangler d1 execute --remote` runs directly against production. There is no
confirmation prompt beyond what Wrangler itself shows — double-check you're pointed at the
intended database name before running it.

## 7. Worker queue processing, retries & the dead-letter queue

- **Producer**: `functions/api/waitlist.ts` enqueues `{ leadId }` to `treqlio-lead-sync`
  immediately after the lead is durably saved to D1 — enqueue failures are caught and logged, never
  surfaced to the visitor (the lead is already saved regardless; it stays `sync_status='pending'`
  and the cron sweep below picks it up).
- **Consumer**: `workers/sync-worker`'s `queue()` handler calls Apps Script for each message and
  always acks it (success or failure) — retry logic lives in D1's `sync_status`/`sync_attempts`
  columns, not in the queue's own redelivery, so the two retry mechanisms never fight each other.
- **Cron sweep**: every 5 minutes (`*/5 * * * *`, `workers/sync-worker/wrangler.toml`), the
  `scheduled()` handler re-attempts every lead still `sync_status='pending'` — this is what
  recovers a lead if the enqueue itself failed, or if the Worker was down when the message was
  first delivered.
- **Per-lead retry budget**: up to 5 total delivery attempts (`sync_attempts`). After the 5th
  failed attempt, a lead flips to `sync_status='failed'` and the sweep stops touching it
  automatically — it needs manual investigation (see §9).
- **Retention**: once a day (21:30 UTC, 03:00 IST) the same Worker deletes rate-limit counters
  (which contain IP addresses) older than 90 days and events older than 14 months, so the dashboard
  can't look back further than that. Registrations are never deleted automatically. SQL:
  `workers/sync-worker/src/retention.ts`; keep it in step with the Privacy Policy.
- **Dead-letter queue**: `treqlio-lead-sync-dlq` only receives a message if the *queue consumer
  invocation itself* throws uncaught and exhausts the queue's own `max_retries: 5` — in normal
  operation this should rarely happen, since `syncOneLead` catches delivery failures internally
  and the handler always acks. A message landing in the DLQ means something broke at the
  Worker/infrastructure level (a crash, a D1 outage during the read/write around the Apps Script
  call), not an ordinary Apps Script failure.

**Inspecting and recovering**:
```bash
# Leads stuck mid-retry or exhausted:
wrangler d1 execute treqlio-db --remote --command \
  "SELECT id, sync_status, sync_attempts, last_sync_error FROM leads WHERE sync_status != 'synced'"

# Manually requeue a specific exhausted lead after fixing the underlying problem
# (e.g. Apps Script URL/secret was wrong) — reset it back to 'pending' so the next sweep retries it:
wrangler d1 execute treqlio-db --remote --command \
  "UPDATE leads SET sync_status='pending', sync_attempts=0 WHERE id='<lead-id>'"
```
For messages that actually reached the DLQ, inspect them via the Cloudflare dashboard (Queues →
`treqlio-lead-sync-dlq` → Messages) — the message body is just `{ "leadId": "..." }`, so recovery
is the same `UPDATE ... SET sync_status='pending'` above for that lead ID once the root cause is
fixed; there is no automated DLQ-to-queue replay built here.

## 8. Production verification & smoke tests

Run after every deployment (Worker, Pages, or both):

1. **Migrations applied**: `wrangler d1 execute treqlio-db --remote --command "SELECT name FROM d1_migrations ORDER BY name"` lists all 7 files.
2. **No KV binding**: `wrangler pages deployment list --project-name=<project>` → the latest
   deployment's bindings (dashboard, or `wrangler pages project list`) show `DB` and
   `LEAD_SYNC_QUEUE`, no `APP_KV`.
3. **Public site**: load the homepage; open the browser console, submit the waitlist form with a
   real-looking work email → expect the normal success message, not an error.
4. **Duplicate protection**: submit the same email again → expect "This email address is already
   registered."
5. **Lead delivery**: within ~5 minutes (sooner if the queue delivers immediately), confirm a new
   row appeared in the "Early Access Leads" Google Sheet tab, and that both emails were received
   (visitor confirmation + `hello@treqlio.com` internal notification). Cross-check in D1:
   ```bash
   wrangler d1 execute treqlio-db --remote --command \
     "SELECT id, email, sync_status FROM leads ORDER BY created_at DESC LIMIT 5"
   ```
   The newest row should show `sync_status='synced'`.
6. **Events ingestion**: browse the site normally, then confirm event rows are landing:
   ```bash
   wrangler d1 execute treqlio-db --remote --command "SELECT count(*) FROM events"
   ```
7. **Admin login**: visit `/admin/login/`, sign in with the real admin credentials → dashboard
   loads, Overview/Traffic/Behaviour/Funnel all return data (not a 502 "Unable to reach the
   database" error).
8. **Admin login rate limit**: 11 rapid wrong-password attempts from the same session → the 11th
   returns 429, not 401 — confirms the D1-backed rate limiter is live.
9. **Logout**: confirms the session cookie is cleared and a subsequent `/api/admin/session` call
   returns `{"authenticated": false}`.
10. **Public stats** (only if enabled in Settings): `/api/public-stats` returns real counts
    sourced from D1, not stale Sheets-era numbers.

## 9. Failure scenarios & rollback/recovery

| Scenario | What happens | Recovery |
|---|---|---|
| D1 migration fails partway (remote) | The failing file is not marked applied in `d1_migrations`; migrations are additive DDL only, so a partial failure on a fresh table is unlikely to corrupt anything | Fix the SQL, re-run `wrangler d1 migrations apply treqlio-db --remote` — already-applied files are skipped automatically |
| Backfill applied twice, or applied then the Sheet changes | Re-running the exact same generated file is a no-op (`ON CONFLICT (id) DO NOTHING`) | Regenerate the SQL from the current Sheet state and re-apply; existing rows are untouched, only genuinely new ones insert |
| Worker not yet deployed when Pages goes live | New leads enqueue successfully but sit at `sync_status='pending'` — no Sheets row, no emails, until the Worker is deployed | Deploy the Worker (§4 step 6) — the next cron sweep (within 5 minutes) or the original queue message delivers them; nothing is lost |
| Apps Script URL/secret wrong or Apps Script itself down | Every delivery attempt fails; `sync_attempts` increments each sweep; after 5 attempts a lead flips to `sync_status='failed'` | Fix the Worker's `APPS_SCRIPT_URL`/`APPS_SCRIPT_SHARED_SECRET` secret, then manually reset affected leads: `UPDATE leads SET sync_status='pending', sync_attempts=0 WHERE sync_status='failed'` |
| Wrong/missing `database_id` in `wrangler.jsonc` after a Pages deploy | Every `/api/*` and `/admin/*` request fails (no `DB` binding) | Cloudflare Pages dashboard → Deployments → roll back to the previous healthy deployment, or fix `wrangler.jsonc` and redeploy |
| Queue or DLQ deleted while messages are in flight | Those messages are discarded permanently — the underlying lead rows stay `sync_status='pending'`/`'failed'` in D1, so no data is lost, only the in-flight delivery signal | Recreate the queue, then manually sweep: `UPDATE leads SET sync_status='pending' WHERE sync_status IN ('pending','failed')` to force the next cron tick to retry everything |
| Need to revert the whole migration (back to the pre-D1 code) | The Pages/Worker **code** rolls back cleanly via `git checkout`/a previous Pages deployment, but **data** written to D1 after cutover (new leads, events) is not automatically exported back to Google Sheets | There is no automated reverse-migration. If you must revert, treat it as a last resort: redeploy the previous commit, and manually re-export any D1-only leads/events created in the interim before decommissioning D1, since the old code will not read from D1 at all |

**Nothing in this migration deletes or overwrites the "Website Events", "Daily Summary", or
"Configuration" Sheets tabs, or any existing row in "Early Access Leads"** — every failure mode
above is recoverable without touching historical Sheets data, because the application never
writes to those three tabs and only ever *appends* to "Early Access Leads" through the unchanged
Apps Script path.

## 10. Verifying Google Sheets remains the lead-sync destination, and that history is preserved

1. **Confirm the write path is unchanged**: `apps-script/Code.gs` is byte-for-byte unmodified by
   this migration (`git diff` against the pre-migration commit should show no changes to that
   file) — `saveRegistration`/`ensureLeadsHeader` still append to "Early Access Leads" in the
   exact existing 14-column order, and `appendRow` is the only write path, never a bulk
   overwrite.
2. **Confirm historical rows are untouched**: open the Sheet and check the row count and a few
   known old Lead IDs against what existed before this migration — nothing here deletes, reorders,
   or renames rows or columns in any tab.
3. **Confirm new leads actually arrive**: after deployment, run the smoke test in §8.5 — a fresh
   D1-originated registration should produce a new "Early Access Leads" row with the SAME Lead ID
   that's in D1 (`leads.id`), via the companion Worker's `apps-script-client.ts`, which sends the
   identical payload shape (`leadId`, `name`, `email`, `role`, `company`, `companySize`,
   `currentMethod`, `biggestChallenge`, `landingPage`, `utmSource`, `utmMedium`, `utmCampaign`,
   `submittedAtIst`) that `functions/_lib/apps-script-client.ts` sent before this migration —
   `apps-script/Code.gs`'s `doPost`/`validateRequest`/`processRegistration` needed zero changes to
   keep accepting it.
4. **Confirm the "Website Events"/"Daily Summary"/"Configuration" tabs are dormant, not broken**:
   they will simply stop receiving new rows after cutover — this is expected, not a failure. If
   you ever want to double check nothing in the deployed code still writes to them:
   ```bash
   grep -rn "sheets.googleapis.com\|SpreadsheetApp" functions/
   ```
   should return nothing (the only remaining `SpreadsheetApp` usage in the repo is inside
   `apps-script/Code.gs`, which is a different runtime entirely and only ever touches "Early
   Access Leads" and "Email Log").

## 11. Admin credential setup

There is no registration endpoint anywhere in this system — `ADMIN_USERNAME` /
`ADMIN_PASSWORD_HASH` are the only credentials that will ever exist.

```bash
node scripts/hash-admin-password.mjs
# prompts for a password, prints an ADMIN_PASSWORD_HASH value — paste that, not the password
```

Then set it as a Pages secret:

```bash
wrangler pages secret put ADMIN_PASSWORD_HASH
# paste the printed hash when prompted
wrangler pages secret put ADMIN_USERNAME
wrangler pages secret put SESSION_SECRET
```

To change the password later, re-run the script and `wrangler pages secret put` the new hash —
there's no in-dashboard way to change it, by design (keeps the attack surface to zero).

## 12. Using the dashboard

- Visit `/admin/login/`, sign in with `ADMIN_USERNAME` / the password you hashed in §11.
- `/admin/` is otherwise unreachable without a valid session — `functions/admin/_middleware.ts`
  redirects unauthenticated requests before the page even loads, and every `/api/admin/*`
  endpoint independently rejects unauthenticated requests too.
- **Overview / Traffic / Behaviour / Funnel**: pick a date range (Today / 7d / 30d / 90d /
  custom), data refreshes automatically. The **Refresh** button forces an immediate recompute
  (bypassing the 5-minute D1-backed cache) and shows a "last refreshed" timestamp.
- **Leads**: search by name/email/company, then **Export CSV** downloads the currently filtered
  set — sourced live from D1.
- **Settings**: toggle the public statistics section on/off for the live site, and edit its
  title/description. Disabled by default — nothing changes on the public site until you turn
  this on. Reads/writes D1's `admin_config` table directly, with no caching layer.

## 13. Generating test events before launch

From the dashboard page, open the browser console and run:

```js
await window.__treqlioSyntheticBurst()
```

This fires a full visitor → CTA → form-start → successful-submission sequence, tagged
`isSynthetic: true`, so it's excluded from every dashboard number by default (pass
`?includeSynthetic=true` on a dashboard API call to inspect synthetic rows deliberately). This
only exists in development builds (`import.meta.env.DEV`) — it's not shipped to production.

## 14. Troubleshooting

- Every dashboard endpoint returns `{"error": "Unable to reach the database. Try again or check
  Configuration."}` on a D1 failure, and the frontend surfaces that message directly — check that
  the `DB` binding/`database_id` in `wrangler.jsonc` is correct and that migrations have been
  applied (§5/§8.1).
- `/api/events` and `/api/waitlist` never throw to the visitor — a tracking failure is swallowed
  client-side (`trackEvent` wraps everything in `try/catch`) and a waitlist save failure surfaces
  as a plain "please try again" message, not a crash. Check `wrangler tail` for the actual
  server-side error if submissions aren't showing up.
- A lead saved successfully (visitor sees success) but never appears in the Sheet: check
  `sync_status`/`last_sync_error` in D1 (§7) before assuming anything is broken — this is the
  expected, recoverable "pending → eventually synced" window, not a lost registration.
- If login always returns a 500 instead of 401/200, `ADMIN_PASSWORD_HASH` is malformed — it must
  be exactly what `scripts/hash-admin-password.mjs` printed, not hand-edited.
- Rate limits (`429`): `/api/events` allows 120 requests/minute per IP, `/api/waitlist` allows 10
  per hour per IP, and login allows 10 attempts per 15 minutes per IP *and* per username. These
  reset automatically (D1-backed fixed-window counters); there's no manual override short of
  deleting the relevant row from `rate_limit_counters`.

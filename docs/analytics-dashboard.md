# Analytics backend & private dashboard

Tracking infrastructure for the Treqlio marketing site, built ahead of launch so visitor
behaviour, traffic sources, CTA clicks, and early-access signups can be monitored from day one.

- **Storage**: Google Sheets (four tabs) — no database.
- **Backend**: Cloudflare Pages Functions (`functions/`), deployed alongside the static site.
- **Session/rate-limit/cache state**: Cloudflare KV (`APP_KV`) — infrastructure glue only, not a
  substitute data store.

## 1. Google Cloud / Sheets API setup

1. In the [Google Cloud Console](https://console.cloud.google.com/), create (or reuse) a project,
   then enable the **Google Sheets API** for it.
2. Create a **service account** (IAM & Admin → Service Accounts → Create Service Account). No
   special roles are needed — it only needs access to the one spreadsheet, granted in step 4.
3. Create a JSON key for that service account and download it. You need two fields from it:
   - `client_email` → `GOOGLE_CLIENT_EMAIL`
   - `private_key` → `GOOGLE_PRIVATE_KEY` (keep the `\n` escapes exactly as they appear in the
     JSON file — don't convert them to real line breaks)
4. Create a new Google Sheet (or reuse one) and **share it with the service account's
   `client_email` as an Editor**. This is the only permission step — there is no separate
   Sheets-API-level ACL beyond sharing the file itself.
5. Copy the spreadsheet ID from its URL (`https://docs.google.com/spreadsheets/d/<THIS>/edit`) →
   `GOOGLE_SHEET_ID`.

## 2. Sheet structure

Create four tabs in that spreadsheet, named exactly as below (case-sensitive), each with a header
row matching the columns listed. Column order matters — it's the single source of truth in
`functions/_lib/sheets-schema.ts`, and every reader/writer in the codebase depends on it.

### `Website Events`

```
Event ID | Event Name | Event Timestamp (IST) | Anonymous Visitor ID | Session ID | Page URL |
Page Title | Referrer URL | Device Category | Browser | Operating System | Country | City |
UTM Source | UTM Medium | UTM Campaign | UTM Term | UTM Content | Click Text | Click ID |
Click Classes | Scroll Percentage | Additional Event Properties | Is Synthetic
```

`Is Synthetic` is an addition beyond the original spec's column list — it's how test events
(§7) are reliably excluded from real dashboard numbers.

### `Early Access Leads`

```
Lead ID | Submission Timestamp (IST) | Name | Work Email | Role | Company |
Number of Employees | Current Method | Biggest Challenge | Landing Page |
UTM Source | UTM Medium | UTM Campaign | Lead Status
```

Edit `Lead Status` directly in this sheet — the dashboard's Leads tab shows it read-only. This
sheet is the one place in the whole system real names/emails are stored; they're never sent to
Website Events, GA4, or `window.dataLayer`.

### `Daily Summary`

```
Date | Total Visitors | Unique Visitors | Total Sessions | Page Views | CTA Clicks |
Product Demo Clicks | Form Starts | Successful Form Submissions | Form Errors |
Conversion Rate | Organic Traffic | Direct Traffic | Referral Traffic | Paid Traffic |
Other Traffic
```

You don't need to populate this yourself — the dashboard writes one row per date, fully
recomputed and overwritten (never incremented) each time that date's data is read, so it can
never double-count even if the same date is recomputed concurrently.

### `Configuration`

```
Key | Value
```

Also populated automatically (by `functions/_lib/config.ts`) the first time the dashboard's
Settings tab is saved. No action needed, and no secrets are ever stored here.

## 3. Environment variables

Set these as **Pages secrets** (never commit them, never put them in frontend code):

| Variable | Where it comes from |
|---|---|
| `GOOGLE_CLIENT_EMAIL` | Service account JSON, step 1.3 |
| `GOOGLE_PRIVATE_KEY` | Service account JSON, step 1.3 |
| `GOOGLE_SHEET_ID` | Spreadsheet URL, step 1.5 |
| `ADMIN_USERNAME` | Whatever you want the dashboard login username to be |
| `ADMIN_PASSWORD_HASH` | Output of `scripts/hash-admin-password.mjs` — see §4 |
| `SESSION_SECRET` | Any long random string, e.g. `node -e "console.log(crypto.randomUUID())"` |

For local development, copy `.dev.vars.example` to `.dev.vars` (gitignored) and fill in the same
values — `wrangler pages dev` reads secrets from there instead of the real Cloudflare secret
store.

## 4. Admin credential setup

There is no registration endpoint anywhere in this system — `ADMIN_USERNAME` /
`ADMIN_PASSWORD_HASH` are the only credentials that will ever exist.

```bash
node scripts/hash-admin-password.mjs
# prompts for a password, prints an ADMIN_PASSWORD_HASH value — paste that, not the password
```

Then set it as a secret:

```bash
wrangler pages secret put ADMIN_PASSWORD_HASH
# paste the printed hash when prompted
wrangler pages secret put ADMIN_USERNAME
wrangler pages secret put GOOGLE_CLIENT_EMAIL
wrangler pages secret put GOOGLE_PRIVATE_KEY
wrangler pages secret put GOOGLE_SHEET_ID
wrangler pages secret put SESSION_SECRET
```

To change the password later, re-run the script and `wrangler pages secret put` the new hash —
there's no in-dashboard way to change it, by design (keeps the attack surface to zero).

## 5. KV namespace & deployment

```bash
wrangler kv namespace create treqlio-app-kv
wrangler kv namespace create treqlio-app-kv --preview
```

Paste the two returned IDs into `wrangler.jsonc`'s `kv_namespaces[0].id` / `.preview_id`.

```bash
npm run pages:deploy
# = npm run build && wrangler pages deploy ./dist
```

Local development:

```bash
npm run pages:dev
# = npm run build && wrangler pages dev ./dist
```

## 6. Using the dashboard

- Visit `/admin/login/`, sign in with `ADMIN_USERNAME` / the password you hashed in §4.
- `/admin/` is otherwise unreachable without a valid session — `functions/admin/_middleware.ts`
  redirects unauthenticated requests before the page even loads, and every `/api/admin/*`
  endpoint independently rejects unauthenticated requests too.
- **Overview / Traffic / Behaviour / Funnel**: pick a date range (Today / 7d / 30d / 90d /
  custom), data refreshes automatically. The **Refresh** button forces an immediate recompute
  (bypassing the 5-minute cache) and shows a "last refreshed" timestamp.
- **Leads**: search by name/email/company, then **Export CSV** downloads the currently filtered
  set.
- **Settings**: toggle the public statistics section on/off for the live site, and edit its
  title/description. Disabled by default — nothing changes on the public site until you turn
  this on.

## 7. Generating test events before launch

From the dashboard page, open the browser console and run:

```js
await window.__treqlioSyntheticBurst()
```

This fires a full visitor → CTA → form-start → successful-submission sequence, tagged
`isSynthetic: true`, so it's excluded from every dashboard number by default (pass
`?includeSynthetic=true` on a dashboard API call to inspect synthetic rows deliberately). This
only exists in development builds (`import.meta.env.DEV`) — it's not shipped to production.

## 8. Troubleshooting failed event collection

- Every dashboard endpoint returns `{"error": "Unable to reach Google Sheets. Try again or check
  Configuration."}` on a Sheets API failure, and the frontend surfaces that message directly —
  check that the spreadsheet is still shared with the service account's `client_email`, and that
  `GOOGLE_SHEET_ID` is correct.
- `/api/events` and `/api/waitlist` never throw to the visitor — a tracking failure is swallowed
  client-side (`trackEvent` wraps everything in `try/catch`) and a waitlist save failure surfaces
  as a plain "please try again" message, not a crash. Check `wrangler tail` for the actual
  server-side error if submissions aren't showing up in the sheet.
- If login always returns a 500 instead of 401/200, `ADMIN_PASSWORD_HASH` is malformed — it must
  be exactly what `scripts/hash-admin-password.mjs` printed, not hand-edited.
- Rate limits (`429`): `/api/events` allows 120 requests/minute per IP, `/api/waitlist` allows 10
  per hour per IP, and login allows 10 attempts per 15 minutes per IP *and* per username. These
  reset automatically; there's no manual override.

## 9. Future migration from Google Sheets to a database

The four tabs map almost directly onto four tables (`events`, `leads`, `daily_summary`,
`config`), and `functions/_lib/sheets-schema.ts` already defines each one's exact column
order/types in one place — that file becomes the migration's schema reference. The swap is:

1. Replace `functions/_lib/sheets.ts`'s three primitives (`appendRows`, `getRange`,
   `updateRange`) with equivalents against the new store (e.g. D1) — every caller
   (`events.ts`, `waitlist.ts`, `aggregate.ts`, `config.ts`, `leads.ts`) goes through those three
   functions only, so nothing else needs to change.
2. Drop the Google auth module (`google-auth.ts`) and the `GOOGLE_*` secrets entirely.
3. `aggregate.ts`'s in-memory filtering/grouping (currently done in JS after reading rows) can
   move into SQL queries for better performance at scale — optional, not required for the swap
   to work.

Nothing in the frontend (`src/services/admin.ts`, the dashboard components) needs to change at
all, since they only ever talk to `/api/admin/*`.

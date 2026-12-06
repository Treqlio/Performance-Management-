# Treqlio registration Apps Script — setup & deployment

Companion to [Code.gs](Code.gs). This project is **not** built or deployed
by Vite/Wrangler — it's a separate Google Apps Script project you create
and deploy by hand (or with `clasp`), kept here only for version control.

## 1. Create the project

Must be done **while signed in as `hello@treqlio.com`** (the Workspace
account that owns/has edit access to the spreadsheet) — `GmailApp.sendEmail()`
always sends as the script's own executing identity, so this is what makes
the emails genuinely originate from that account rather than spoofing a
From header.

1. script.google.com → New project.
2. Paste in the contents of `Code.gs`.
3. Project Settings (gear icon) → Script Properties → add:
   - `SHARED_SECRET` — a long random string. Generate one with
     `node -e "console.log(crypto.randomUUID()+crypto.randomUUID())"` and
     use the **same exact value** for `APPS_SCRIPT_SHARED_SECRET` in
     Cloudflare (`wrangler pages secret put APPS_SCRIPT_SHARED_SECRET`).
   - `SPREADSHEET_ID` — the ID from the spreadsheet's URL
     (`https://docs.google.com/spreadsheets/d/<THIS>/edit`).

## 2. Deploy as a Web App

Deploy → New deployment → type **Web app** → Execute as **Me** → Who has
access **Anyone** → Deploy → copy the `/exec` URL.

Set that URL as `APPS_SCRIPT_URL` in Cloudflare
(`wrangler pages secret put APPS_SCRIPT_URL`).

**Every time you edit `Code.gs` and want the change live, you must create
a *new deployment version*** (Deploy → Manage deployments → edit → New
version) — saving the file alone does not update the live `/exec` URL's
behavior for most deployment configurations. If the URL ever changes,
update the Cloudflare secret to match.

## 3. (Optional) retry trigger

Triggers (clock icon, left sidebar) → Add Trigger → function
`retryFailedEmails` → Time-driven → Minutes timer → Every 15 minutes.

Without this, failed emails just sit in `Email Log` as `FAILED` until you
run `retryFailedEmails` manually from the editor.

## 4. Why the signature lives in the body, not a header

Apps Script's `doPost(e)` event object only exposes `e.postData.contents`
(raw body), `e.parameter`/`e.parameters` (query-string/form fields) and
`e.queryString` — **it has no access to custom HTTP headers** the caller
sent. That's a real, documented Apps Script limitation, not an oversight
here. So the Cloudflare side
([`functions/_lib/apps-script-client.ts`](../functions/_lib/apps-script-client.ts))
embeds `timestamp`, `nonce` and `signature` inside the JSON body itself
alongside a `payloadJson` string field, and `Code.gs` verifies the HMAC
over that exact string — never re-serializing the parsed object, which
would risk a key-order mismatch between the two different JS engines.

## 5. Why GmailApp, not MailApp

Both count against the same daily sending quota and both execute as the
script's account, but `GmailApp.sendEmail()` is the one documented to
behave like a native send from that Gmail mailbox (appears in that
account's own Sent folder, participates in Gmail's own delivery/signing
path) — which is what "visible in the Sent folder of hello@treqlio.com"
and "genuinely originate from the authorised account" require. This has
**not been confirmed by an actual live send in this session** (no Apps
Script access here) — the first real test should include checking
`hello@treqlio.com`'s Sent folder directly.

## 6. DNS / deliverability — what I actually checked

Public DNS for `treqlio.com`, queried today via Google's public DoH
resolver (no account access used or needed — these are public records):

- **MX**: `1 smtp.google.com` — confirms Google Workspace is the
  authoritative mail host for this domain.
- **SPF**: `v=spf1 include:dc-bdaca08905._spfm.treqlio.com ~all` — this
  does **not** directly `include:_spf.google.com`. The
  `_spfm.treqlio.com` pattern is characteristic of a registrar-managed
  SPF-flattening service (the DMARC report address below points at
  `onsecureserver.net`, a GoDaddy domain, which corroborates this). I
  cannot verify from outside what that macro expands to server-side, so
  I can't confirm it covers Google's sending ranges — it very likely
  does, since MX already points at Google, but **this is the one thing
  worth confirming with a real test send** (see below).
- **DMARC**: `v=DMARC1; p=quarantine; adkim=r; aspf=r; rua=mailto:dmarc_rua@onsecureserver.net;`
  — enforcement is active (`p=quarantine`, not `none`), with relaxed
  alignment. A message that fails both SPF and DKIM alignment will be
  quarantined (sent to spam), not delivered to inbox, and not bounced
  back to the sender in an obvious way.
- **DKIM**: not checked — the record lives at a per-selector subdomain
  (e.g. `google._domainkey.treqlio.com` or a custom selector) that isn't
  guessable from outside; Workspace's own admin console
  (Apps → Gmail → Authenticate email) is the place to confirm this is
  configured and active.

**Recommended first real test**: send one registration through the
deployed flow, then open the visitor confirmation email's "Show
original" (or equivalent headers view) and confirm `SPF=pass`,
`DKIM=pass`, `DMARC=pass`. Since GmailApp sends through Google's own
infrastructure for a domain whose MX is already Google, this should
pass — but it's a 2-minute check that removes the one real unknown here.

## 6b. Email status and retry schedule

`Email Log` rows use `Status` values `ACCEPTED` / `FAILED` / `EXHAUSTED`.
`ACCEPTED` means Gmail accepted the message for sending — never read it as
confirmed delivery. "Five attempts" means five TOTAL send attempts,
including the initial one made synchronously during registration — not
five retries on top of it. `retryFailedEmails` performs up to 4 further
numbered attempts, one per run, gated by each job's own `Next Retry At`:

| Attempt | When | Wait after failure, before the next attempt |
|---|---|---|
| 1 (initial) | Immediately, during registration | 15 minutes |
| 2 (retry 1) | 15 min after attempt 1 fails | 1 hour |
| 3 (retry 2) | 1 hr after attempt 2 fails | 6 hours |
| 4 (retry 3) | 6 hr after attempt 3 fails | 24 hours |
| 5 (retry 4) | 24 hr after attempt 4 fails | — (no further retry scheduled) |

If attempt 5 (retry 4) also fails, the job is marked `EXHAUSTED` and
`retryFailedEmails` stops touching it — no 48-hour retry is ever
scheduled. The full error history stays in `Email Log` for manual
investigation. Visitor-confirmation and internal-notification retries are
tracked and retried completely independently (separate rows, separate
attempt counters). If you want to notice an `EXHAUSTED` job sooner than by
opening the sheet, that would need a separate alerting step — not built
here, since none was requested.

## 6c. Duplicate-registration visitor experience

An already-registered email still returns success to the Cloudflare
Function (`{ok:true, stored:true, duplicate:true}`), but
`functions/api/waitlist.ts` now rewrites that into
`{ok:true, duplicate:true, message:"You're already on our early-access
list. We'll share updates with you as soon as they're ready."}`, and
`WaitlistForm` shows that message in place of the normal success copy. No
second row or second email pair is ever created — unchanged from before.

## 7. Quotas (Google's published Apps Script limits)

- `GmailApp`/`MailApp.sendEmail()` share **one daily quota**: 100
  emails/day on a consumer Google account, **1,500/day on Google
  Workspace** (which this account is, per the MX record). Two emails per
  registration = ~750 registrations/day ceiling on Workspace — not a
  near-term concern pre-launch, but worth knowing.
- Apps Script execution time: 30 minutes per execution on Workspace
  accounts (6 min on consumer) — far more than this script needs.
- Time-driven triggers: max 20 per script per user — the one retry
  trigger here is trivial.
- There is **no delivery guarantee or bounce webhook** from
  `GmailApp.sendEmail()` — "sent" means Gmail accepted it for delivery,
  not that the recipient's inbox received it. `Email Log`'s `Status`
  column reflects acceptance, not confirmed delivery, per the spec's own
  distinction.

## 8. What this script will NOT do

- It never deletes, reorders, or renames any column in `Early Access
  Leads` — it only appends rows, in the exact existing column order.
- It never creates `Early Access Leads` if missing (throws instead) —
  only `Email Log` is auto-created if absent.
- It never retries a Sheets write — only email sends are retried, via
  `retryFailedEmails`, and only by re-attempting the send (never by
  re-appending to `Early Access Leads`).

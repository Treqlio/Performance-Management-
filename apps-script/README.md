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
     use the **same exact value** for `APPS_SCRIPT_SHARED_SECRET` on the
     companion sync Worker, set from `workers/sync-worker/`
     (`wrangler secret put APPS_SCRIPT_SHARED_SECRET`) — see
     [`docs/analytics-dashboard.md`](../docs/analytics-dashboard.md). Since
     the KV → D1 migration, this is no longer a Pages secret.
   - `SPREADSHEET_ID` — the ID from the spreadsheet's URL
     (`https://docs.google.com/spreadsheets/d/<THIS>/edit`).
   - `DAILY_EMAIL_LIMIT` — optional. Leave unset to use the default of
     100 recipients/day (see §6e). Only add this if you deliberately
     want a different internal safety cap.

## 2. Deploy as a Web App

Deploy → New deployment → type **Web app** → Execute as **Me** → Who has
access **Anyone** → Deploy → copy the `/exec` URL.

Set that URL as `APPS_SCRIPT_URL` on the companion sync Worker, from
`workers/sync-worker/` (`wrangler secret put APPS_SCRIPT_URL`) — see
[`docs/analytics-dashboard.md`](../docs/analytics-dashboard.md). Since the
KV → D1 migration, this is no longer a Pages secret.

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
([`workers/sync-worker/src/apps-script-client.ts`](../workers/sync-worker/src/apps-script-client.ts) —
moved here from `functions/_lib/apps-script-client.ts` by the KV → D1
migration, logic unchanged)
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

`Email Log` rows use `Status` values `SENDING` / `ACCEPTED` / `FAILED` /
`QUOTA_DEFERRED` / `EXHAUSTED` / `UNCERTAIN`. `SENDING` is a durable marker
written before Gmail is ever called, so a job's "latest status" is never a
stale row from an earlier attempt while a new one is in flight (see §6f).
`ACCEPTED` means Gmail accepted the message for sending — never read it as
confirmed delivery. `QUOTA_DEFERRED` means the send was never even
attempted (daily quota exhausted — see §6e); it is distinct from a genuine
failure and does **not** consume any of the 5 attempts below. `UNCERTAIN`
means Gmail accepted the message (or raised an unrecognized exception) and
recording or confirming that outcome failed — like `SENDING`, it is never
auto-retried (see §6f) and needs
manual investigation.
"Five attempts" means five TOTAL send attempts, including the initial one
made synchronously during registration — not five retries on top of it.
`retryFailedEmails` performs up to 4 further numbered attempts, one per
run, gated by each job's own `Next Retry At`:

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
`{ok:true, duplicate:true, message:"This email address is already
registered."}`, and `WaitlistForm` shows that message in place of the
normal success copy. No second row or second email pair is ever created.

Matching is **trim + lowercase on both sides** (`checkExistingRegistration`
in `Code.gs` normalizes the incoming email AND every existing "Work
Email" cell before comparing, via a manual scan rather than
`TextFinder`) — so `Jane@Company.com`, `jane@company.com`, and
`  jane@company.com  ` are all treated as the same registration,
regardless of how the existing row happens to be capitalized or padded.

## 6g. Company email validation (personal-provider rejection)

Both `functions/_lib/validation.ts` (`isPersonalEmailDomain`, the
primary enforcement point — checked before Apps Script is ever called)
and `apps-script/Code.gs` (`isPersonalEmailDomain`, a defense-in-depth
repeat of the same check at the top of `processRegistration`, before the
registration lock or any Sheets access) reject a fixed denylist of
common personal/free email providers — Gmail, Yahoo (and its
country/alias domains), Outlook/Hotmail/Live/MSN, Rediffmail, iCloud/Me/
Mac, AOL, ProtonMail, GMX, Yandex, mail.com — with the exact message
`"Please use your official work email address."` Any other domain is
accepted without needing to match the submitter's company name. The two
lists are kept in sync by hand (same reasoning as the duplicated
`waitlistSchema` — Cloudflare and Apps Script can't share a module); a
rejection reaching the Apps Script check would mean the Cloudflare check
was somehow bypassed, which isn't expected in normal operation.

## 6d. Branded emails — logo embedding

Both templates embed the real `public/images/logo-full.png` asset — fetched
at send time from `https://treqlio.com/images/logo-full.png` (the live,
publicly-served copy of that exact file; verified byte-identical to the
repo copy, 212,308 bytes) via `UrlFetchApp.fetch(...).getBlob()`, then
attached as a **CID inline image** (`inlineImages: {logo: blob}` on
`GmailApp.sendEmail`, referenced as `<img src="cid:logo">` in the HTML).
CID embedding was chosen over a remote `<img src="https://...">` tag
because the image bytes travel with the email itself — it renders
immediately in Gmail and other clients without the "click to display
images" step a remote URL would trigger, and it isn't affected if the
public URL ever changes after the email was sent.

If the fetch fails for any reason (network hiccup, the production site
being briefly down, a non-200 response), `getLogoBlob()` returns `null`
rather than throwing, and both templates fall back to the original
plain-text "Treqlio" wordmark header — **a logo problem never blocks or
fails the actual registration email.** This fallback could not be
exercised live in this session (no Apps Script access here); it was
verified by direct code review of `getLogoBlob()`/`emailHeaderHtml()`, not
by forcing a real fetch failure.

## 6e. Daily email quota management

Treqlio enforces its **own internal safety cap** — `DEFAULT_DAILY_EMAIL_LIMIT
= 100` recipients/day, overridable via the `DAILY_EMAIL_LIMIT` Script
Property — deliberately set well under whatever Google's actual quota for
this account turns out to be (see §7; that real number varies by account
type and isn't something this script assumes). The cap counts **recipients
actually accepted by Gmail**, not attempts: both email types (internal
notification + visitor confirmation) draw from the same shared counter.

**Important — this counts recipients, not registrations.** Every normal
registration sends to **2** recipients (the visitor's own address, plus
the fixed `hello@treqlio.com` internal address). With the default limit of
100 recipients/day, that's a ceiling of **~50 complete registrations/day**
before the rest start deferring to the next IST day — not 100
registrations. Adjust `DAILY_EMAIL_LIMIT` with this 2:1 ratio in mind.

**How it works:**
- `reserveQuotaSlot()` is called before every single send attempt
  (including retries). It rolls the counter to 0 the first time it's
  touched on a new IST (`Asia/Kolkata`) calendar day, then reserves one
  slot if under the cap — all inside one `LockService` critical section,
  so two concurrent sends (e.g. two registrations landing at once, or an
  initial send racing the retry trigger) can never both slip past the
  limit.
- If the cap is already reached, **no Gmail call is made at all** — the
  job is logged `QUOTA_DEFERRED` with `Error Message = "DAILY_QUOTA_EXHAUSTED"`
  and `Next Retry At` set to the next IST day, 00:05, at the **same**
  attempt number (never incremented — the attempt was never actually
  tried). If recording that `QUOTA_DEFERRED` row itself fails,
  `deferForQuota` **never** falls back to a genuine-failure write — a
  quota deferral must never consume one of the 5 attempts or be markable
  `EXHAUSTED`, no matter which persistence layer ends up recording it,
  since Gmail was never even called. Instead it falls back to a durable
  Script Properties record (`recordPendingQuotaDeferral`, keyed by a
  stable `pendingQuotaDeferral:<Lead ID>|<Email Type>` string — a second
  write to the same key overwrites rather than accumulates).
  `retryFailedEmails` starts every run by calling
  `reconcilePendingQuotaDeferrals()`, which writes each pending record's
  proper `QUOTA_DEFERRED` row (restoring its *original* `Next Retry At`,
  not a new one) as soon as Email Log is writable again, and only
  deletes the pending record once that write is confirmed — or is
  already confirmed: `hasReconciledQuotaDeferralRow` checks Email Log
  for a matching row first, so if a previous reconciliation pass
  already wrote it but was interrupted before deleting the pending
  record, this pass skips straight to deleting it instead of appending
  a second row. `recordPendingQuotaDeferral` and
  `reconcilePendingQuotaDeferrals` share ONE consistent `LockService`
  discipline — each holds the script lock for its **entire** read (or
  read-check-write-delete) sequence on a key, never split across
  multiple acquisitions — so two concurrent executions reconciling the
  same key can't both append a row, and a concurrent
  `recordPendingQuotaDeferral()` replacing a key with a newer record
  (the job deferred again at a later attempt) can never have that newer
  record silently deleted by a reconciliation pass that read the older
  one: whichever acquires the lock first completes fully before the
  other proceeds. Neither function calls anything that itself acquires
  `LockService.getScriptLock()` — `logEmailAttempt`/
  `getOrCreateEmailLogSheet` use no locks at all — so this is never a
  nested/reentrant acquisition and cannot deadlock. This whole mechanism
  never calls Gmail, so it structurally cannot cause a duplicate send —
  at worst a stuck record is retried again next run with no side
  effect. If even the Script Properties fallback itself fails,
  `logOperationalError` surfaces it via `Logger.log` plus a best-effort
  persisted `operationalError:*` property — the job is still never
  marked `EXHAUSTED` or `FAILED` in this case; it is simply not yet
  durably recorded anywhere, which is the one irreducible outcome if
  every persistence layer is down simultaneously.
- Message preparation (fetching the logo, building the HTML) happens
  AFTER reservation but is wrapped in its own try/catch: if it throws
  for any reason, nothing was ever sent, so the slot is released and the
  job is classified as a genuine failure — exactly like a send-level
  error. A reserved slot can never be silently stranded by a
  preparation-time exception.
- **A durable `SENDING` marker is written BEFORE Gmail is ever called**
  (job identity + a send-start timestamp, via the existing `Attempted
  At` column). If that write itself fails, **Gmail is never called** —
  the slot is released and the job is classified as a genuine failure,
  exactly like a send-level error. This is what makes a job's "latest
  status" never a stale `FAILED`/`QUOTA_DEFERRED` row from an earlier
  attempt while this attempt is still in flight — see §6f.
- If a slot **was** reserved, preparation succeeded, and the `SENDING`
  marker was recorded, `GmailApp.sendEmail` is called in its own
  try/catch, separate from the log write that follows it. If `sendEmail`
  itself throws, the error is classified **conservatively**:
  - If it matches Google's own documented daily-quota-exhausted message
    (`isGoogleQuotaError` — looks for `"too many times for one day"`),
    the slot is released and it's treated exactly like our own cap:
    `QUOTA_DEFERRED`, same attempt number, next IST day. Best-effort text
    match; if Google ever changes that wording, such an error falls
    through to the next rule instead — still safe, only less precise.
    Checked against publicly reported real-world wording (not something
    this session can trigger live): the suffix varies by account/service
    — `"...for one day: email"` on consumer accounts, `"...: premium
    email"` on Workspace, `"...: gmail"` for other Gmail-service calls —
    but `"too many times for one day"` is the stable, documented part
    common to all of them, which is exactly why the match is scoped to
    that substring rather than the full message.
  - If it matches a **known, documented pre-send validation rejection**
    (`isKnownDefiniteRejection` — e.g. `"invalid email"`, `"invalid
    recipient"`), the slot is released and it goes through
    `recordFailureOrExhaustion` as a genuine failure — it **does**
    consume one of the 5 total attempts.
  - **Anything else is treated as `UNCERTAIN`, not a failure.** We do
    NOT assume every other exception proves the message was never
    accepted — the slot stays reserved and the job is never
    auto-retried. See §6f.
- **Only once `sendEmail` has returned without throwing** (Gmail has
  accepted the message) does the code overwrite `SENDING` with
  `ACCEPTED`. If *that* write itself fails, the outcome is `UNCERTAIN`
  instead — see §6f. The slot is deliberately **not** released and the
  job is **not** retried in this case either.
- `retryFailedEmails` now also picks up `QUOTA_DEFERRED` jobs (previously
  only `FAILED`), gated by the same `Next Retry At` check; `SENDING`,
  `UNCERTAIN`, and `EXHAUSTED` jobs are never picked up at all. A
  `FAILED` job advances to `attemptNumber + 1`; a `QUOTA_DEFERRED` job
  retries at the **same** `attemptNumber` — this is what keeps quota
  deferrals out of the 5-attempt budget entirely. Visitor and internal
  jobs remain fully independent, as before.
- **Concurrent processing of the same job**: before acting on any due
  job, `retryFailedEmails` calls `claimJob(jobKey)`, which returns a
  unique claim token (or `null` if another execution already holds an
  active claim). The claim itself — `{token, claimedAt, expiresAt}` — is
  stored in **Script Properties**, not `CacheService`: `CacheService` is
  documented best-effort and can evict an entry before its TTL, which
  would defeat the whole point of a lease, so a durable mechanism is
  used instead. The check-and-claim (and the matching
  check-token-and-release) are each wrapped in their own short
  `LockService` critical section for atomicity — **never held across
  the Gmail call itself**, so a slow send can't block other jobs'
  claims. `releaseJobClaim(jobKey, token)` only deletes the claim if
  `token` still matches what's stored, so a stale execution whose lease
  already expired (and was possibly re-claimed by a newer execution)
  can never release that newer claim out from under it. An abandoned
  claim (a crashed or timed-out execution that never releases) still
  self-expires after `JOB_CLAIM_LEASE_MS` (10 minutes, widened from an
  initial 5 to give more headroom above a realistic worst-case send) and
  becomes claimable again — no manual cleanup, no permanently stuck job.
- **Stale snapshot protection**: `retryFailedEmails` builds its list of
  due jobs from ONE read of the whole sheet at the start of the run. The
  claim above only stops a DIFFERENT execution from touching the same
  job concurrently — it says nothing about whether that initial snapshot
  is still accurate by the time this run actually gets to this job
  (e.g. another execution already handled it, released its claim, and
  this run only then picked the claim back up). So immediately after
  claiming a job, `getLatestEmailLogEntry(leadId, emailType)` re-reads
  that job's true current row directly, and the send proceeds only if
  it's still `FAILED` or `QUOTA_DEFERRED` AND still due — using that
  fresh read's own `attemptNumber`, not the original snapshot's. If
  another execution already resolved it in the meantime, this run sees
  that and skips it instead of sending a duplicate.

## 6f. Durable pre-send state and ambiguous outcomes (`SENDING` / `UNCERTAIN`)

Sending and logging are separate steps, each in its own try/catch, so
the system can tell apart distinct outcomes without ever risking a
duplicate send on an outcome it can't confirm:

1. **Definite failure before acceptance** — message preparation throws,
   the `SENDING` write itself throws (so Gmail is never even called), or
   `GmailApp.sendEmail` throws an error matching a known pre-send
   validation rejection. Nothing was sent in any of these; safe to
   release the quota slot and classify as a genuine failure (or a quota
   deferral).
2. **Successful acceptance, then a logging failure** — `sendEmail`
   returns normally, but the subsequent `ACCEPTED` write throws. Gmail
   already has the message, so this is logged `UNCERTAIN` (best-effort —
   see below), the quota slot stays reserved, and `retryFailedEmails`
   never touches `UNCERTAIN` jobs.
3. **An unrecognized exception from `sendEmail` itself** — anything that
   doesn't match the known quota or validation patterns above is
   deliberately treated the same as case 2: `UNCERTAIN`, slot kept,
   never auto-retried. We do not assume an unfamiliar error proves
   nothing was sent.
4. **An irreducible gap this design cannot close**: if the Apps Script
   *platform itself* interrupts execution between a successful send and
   the `ACCEPTED` write — with no exception ever reaching this code —
   no further row is written for that attempt. But because the
   `SENDING` row was already durably recorded *before* the send was even
   attempted, the job's latest status stays `SENDING`, not a stale
   `FAILED`/`QUOTA_DEFERRED` row — so `retryFailedEmails` still correctly
   never touches it. This is the concrete fix for the exact duplicate
   risk this hardening round was asked to close: previously, a lost
   `ACCEPTED`/`UNCERTAIN` write could leave an OLDER terminal row as the
   "latest" one, making the job look retryable again. Now it can't,
   because `SENDING` was written first and nothing else ever reaches the
   log without it already sitting there.

**Stale `SENDING` jobs**: `findStaleSendingJobs()` is a diagnostic-only
function (never called automatically, never used to trigger a resend) —
run it manually from the Apps Script editor to list jobs still at
`SENDING` after `STALE_SENDING_THRESHOLD_MS` (10 minutes, far longer than
any real send + log write should take). Each one needs a human to check
`hello@treqlio.com`'s Sent folder or the visitor's own inbox and decide
manually — this script will never auto-resend a `SENDING` (or
`UNCERTAIN`) job, since doing so could send a real duplicate if the
original attempt actually went through.

**We do not claim guaranteed exactly-once delivery.** Cases 2 and 3 above
are handled explicitly (marked `UNCERTAIN`, never auto-resent); case 4 is
documented as an open, unfixable platform limitation rather than papered
over — mitigated, not removed, by the `SENDING` marker ensuring it can
never look like a fresh, retryable job. If even the best-effort
`UNCERTAIN` log write also fails, there is genuinely
no durable record anywhere this script can write to — recovering from
that specific double-failure requires checking `hello@treqlio.com`'s Sent
folder or the visitor's own inbox directly; it is not something this
script can detect or alert on by itself.

## 7. Quotas (Google's published Apps Script limits)

- `GmailApp`/`MailApp.sendEmail()` share **one daily quota**: 100
  emails/day on a consumer Google account, **1,500/day on Google
  Workspace** (which this account is, per the MX record) — but Google's
  exact real quota per account can vary and change, which is exactly why
  Treqlio's own internal 100-recipient/day cap (§6e) exists as a
  deliberately conservative, self-imposed safety margin, with its own
  independent detection of Google's real quota being hit so nothing is
  silently lost either way.
- Apps Script execution time: 30 minutes per execution on Workspace
  accounts (6 min on consumer) — far more than this script needs.
- Time-driven triggers: max 20 per script per user — the one retry
  trigger here is trivial.
- `UrlFetchApp` (used to fetch the logo for CID embedding): 20,000
  calls/day on Workspace — negligible next to the email volume this
  system handles.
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

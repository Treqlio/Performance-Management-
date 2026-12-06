/**
 * Treqlio — Early Access Registration backend (Google Apps Script).
 *
 * Receives a signed registration payload from the Cloudflare Pages
 * Function at /api/waitlist (see functions/_lib/apps-script-client.ts),
 * stores it in the existing "Early Access Leads" tab, and sends two
 * branded (official Treqlio logo, inline CID-embedded) emails via
 * GmailApp from whichever Workspace account this project is deployed
 * under (must be hello@treqlio.com — see README.md). Sends are gated by
 * an internal daily recipient quota (see "Daily email quota management"
 * below); anything over the cap is deferred to the next IST day rather
 * than lost or treated as a delivery failure.
 *
 * This file is NOT part of the Vite/Cloudflare build. Copy it into a
 * standalone Apps Script project (script.google.com) or push it with
 * `clasp`. See apps-script/README.md for full deployment steps.
 *
 * Required Script Properties (Project Settings → Script Properties):
 *   SHARED_SECRET     - must exactly match APPS_SCRIPT_SHARED_SECRET in Cloudflare
 *   SPREADSHEET_ID    - the spreadsheet ID that already contains "Early Access Leads"
 *   DAILY_EMAIL_LIMIT - optional; overrides DEFAULT_DAILY_EMAIL_LIMIT below
 */

// ---- Configuration ---------------------------------------------------------

var LEADS_SHEET_NAME = "Early Access Leads";
var EMAIL_LOG_SHEET_NAME = "Email Log";

var LEADS_COLUMNS = [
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
];

var EMAIL_LOG_COLUMNS = [
  "Lead ID",
  "Email Type",
  "Recipient",
  "Status", // SENDING | ACCEPTED | FAILED | QUOTA_DEFERRED | EXHAUSTED |
            // UNCERTAIN — SENDING is a durable marker written BEFORE Gmail
            // is ever called (see attemptSend), so a job's "latest status"
            // is never a stale FAILED/QUOTA_DEFERRED row while a new
            // attempt is in flight. ACCEPTED means Gmail accepted the
            // message for sending, NOT that it was delivered.
            // QUOTA_DEFERRED means the send was never attempted at all
            // (daily quota exhausted) — see "Quota management" below.
            // UNCERTAIN means Gmail accepted the send (or raised an
            // unrecognized exception) and the outcome could not be
            // durably confirmed either way — like SENDING, never
            // auto-retried (that could send a real duplicate); both need
            // manual investigation — see recordAmbiguousOutcome and
            // findStaleSendingJobs.
  "Attempt Number",
  "Attempted At",
  "Next Retry At",
  "Error Message",
];

var REPLAY_WINDOW_MS = 5 * 60 * 1000; // 5 minutes
var INTERNAL_NOTIFICATION_RECIPIENT = "hello@treqlio.com";
var BRAND = { teal: "#194A50", amber: "#F2A92C" };
var LOGO_URL = "https://treqlio.com/images/logo-full.png";

// ---- Daily email quota management -------------------------------------
//
// Treqlio's own internal safety cap, DISTINCT from whatever Google's
// actual Gmail/Apps Script daily sending quota is for this account (that
// real limit varies by account type, isn't documented per-account, and
// can change — see isGoogleQuotaError below, which detects it
// independently). This cap exists purely so Treqlio stops itself well
// before ever risking Google's real limit, and defers the rest to the
// next day instead of losing them.
//
// QUOTA_DATE_IST / QUOTA_USED are Script Properties so the counter
// survives across separate executions. Every read-check-increment (and
// the matching release on a failed send) happens inside reserveQuotaSlot
// / releaseQuotaSlot's own short script-lock critical section, so two
// concurrent executions can never both slip past the limit.
// The limit counts RECIPIENTS, not registrations or messages: a single
// normal registration sends to 2 recipients (the visitor + the fixed
// hello@treqlio.com internal address), so the default of 100
// recipients/day caps out at ~50 complete registrations/day before
// the extra emails start deferring to the next IST day — not 100.
var DEFAULT_DAILY_EMAIL_LIMIT = 100;
var IST_TIMEZONE = "Asia/Kolkata";
var IST_OFFSET_MS = 5.5 * 60 * 60 * 1000; // India Standard Time has no DST.

function getDailyEmailLimit() {
  var configured = Number(PropertiesService.getScriptProperties().getProperty("DAILY_EMAIL_LIMIT"));
  return configured > 0 ? configured : DEFAULT_DAILY_EMAIL_LIMIT;
}

function todayIst() {
  return Utilities.formatDate(new Date(), IST_TIMEZONE, "yyyy-MM-dd");
}

/**
 * Reserves one recipient slot against today's (IST) counter before any
 * Gmail call is made. Rolls the counter to 0 the first time it's
 * touched on a new IST calendar day; never touches Email Log or Leads.
 * Returns { reserved:false } without incrementing if the cap is already
 * reached. The returned dateIst lets releaseQuotaSlot confirm it's
 * releasing the same day's slot it reserved, not a day that has since
 * rolled over.
 */
function reserveQuotaSlot() {
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var props = PropertiesService.getScriptProperties();
    var today = todayIst();
    var storedDate = props.getProperty("QUOTA_DATE_IST");
    var used = storedDate === today ? Number(props.getProperty("QUOTA_USED")) || 0 : 0;

    if (used >= getDailyEmailLimit()) {
      props.setProperty("QUOTA_DATE_IST", today);
      props.setProperty("QUOTA_USED", String(used));
      return { reserved: false, dateIst: today };
    }

    props.setProperty("QUOTA_DATE_IST", today);
    props.setProperty("QUOTA_USED", String(used + 1));
    return { reserved: true, dateIst: today };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Releases a slot reserved by reserveQuotaSlot() when the send it was
 * reserved for did NOT actually complete — so the counter tracks
 * successfully ACCEPTED recipients, not merely attempted sends. No-ops
 * if the IST day has since rolled over (vanishingly unlikely given this
 * runs milliseconds after the matching reservation, but correcting the
 * wrong day's counter would be worse than not correcting it at all).
 */
function releaseQuotaSlot(reservationDateIst) {
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var props = PropertiesService.getScriptProperties();
    if (props.getProperty("QUOTA_DATE_IST") !== reservationDateIst) return;
    var used = Number(props.getProperty("QUOTA_USED")) || 0;
    props.setProperty("QUOTA_USED", String(Math.max(0, used - 1)));
  } finally {
    lock.releaseLock();
  }
}

/**
 * Best-effort detection of Google's OWN daily sending quota being
 * exhausted (as opposed to a genuine per-recipient delivery problem).
 * GmailApp/MailApp document throwing an error containing this phrase
 * when the account's real daily quota is hit. If Google ever changes
 * this wording, such an error just falls through to the genuine-failure
 * path below instead — still safe, only slightly less precise.
 */
function isGoogleQuotaError(message) {
  var text = String(message || "").toLowerCase();
  return text.indexOf("too many times for one day") !== -1;
}

/** Next IST calendar day, 00:05 — a short buffer past midnight so the
 * 15-minute retry trigger's first pass after rollover reliably finds
 * the new day already in effect. IST has a fixed +5:30 UTC offset, so
 * shifting "now" by that offset and reading its UTC calendar fields is
 * an exact (not approximate) way to find IST's own midnight boundary. */
function nextIstMidnightPlusBuffer() {
  var shiftedNow = new Date(Date.now() + IST_OFFSET_MS);
  var shiftedMidnight = Date.UTC(shiftedNow.getUTCFullYear(), shiftedNow.getUTCMonth(), shiftedNow.getUTCDate());
  var shiftedNextMidnightPlusBuffer = shiftedMidnight + 24 * 60 * 60 * 1000 + 5 * 60 * 1000;
  return new Date(shiftedNextMidnightPlusBuffer - IST_OFFSET_MS);
}

// "Five attempts" = five TOTAL send attempts, including the initial
// synchronous one inside processRegistration (attemptNumber 0). So
// attemptNumber ranges 0..4 across the initial send plus up to 4
// retries performed by retryFailedEmails. RETRY_INTERVALS_MS[i] is how
// long to wait after attempt i fails before attempt i+1 is tried —
// index 3 (24h) is the wait before the 5th and final attempt
// (attemptNumber 4); there is no 48h entry, since nothing is scheduled
// after the 5th attempt fails — it goes straight to EXHAUSTED.
var MAX_TOTAL_ATTEMPTS = 5; // attemptNumber 0..4
var RETRY_INTERVALS_MS = [
  15 * 60 * 1000, // after attempt 1 (attemptNumber 0) fails, before attempt 2 (retry 1)
  60 * 60 * 1000, // after attempt 2 (retry 1) fails, before attempt 3 (retry 2)
  6 * 60 * 60 * 1000, // after attempt 3 (retry 2) fails, before attempt 4 (retry 3)
  24 * 60 * 60 * 1000, // after attempt 4 (retry 3) fails, before attempt 5 (retry 4)
];

// ---- Entry point ------------------------------------------------------------

function doPost(e) {
  try {
    var rawBody = e && e.postData && e.postData.contents;
    if (!rawBody) {
      return jsonResponse({ ok: false, stored: false, error: "Missing request body." });
    }

    var envelope = JSON.parse(rawBody);
    var validation = validateRequest(envelope);
    if (!validation.ok) {
      return jsonResponse({ ok: false, stored: false, error: validation.error });
    }

    var payload = JSON.parse(envelope.payloadJson);
    var result = processRegistration(payload);
    return jsonResponse(result);
  } catch (error) {
    return jsonResponse({
      ok: false,
      stored: false,
      error: String((error && error.message) || error),
    });
  }
}

// ---- Request authentication -------------------------------------------------

/**
 * Verifies the HMAC-SHA256 signature, the timestamp window and the
 * nonce. IMPORTANT: Apps Script's doPost(e) event object has NO access
 * to custom HTTP headers sent by the caller — only e.postData.contents,
 * e.parameter and e.queryString exist. So the signature, timestamp and
 * nonce all travel INSIDE the JSON body (see the Cloudflare-side
 * functions/_lib/apps-script-client.ts), never as headers.
 */
function validateRequest(envelope) {
  var secret = PropertiesService.getScriptProperties().getProperty("SHARED_SECRET");
  if (!secret) return { ok: false, error: "Server misconfigured: SHARED_SECRET not set." };

  if (!envelope) return { ok: false, error: "Malformed request envelope." };
  var timestamp = envelope.timestamp;
  var nonce = envelope.nonce;
  var signature = envelope.signature;
  var payloadJson = envelope.payloadJson;
  if (!timestamp || !nonce || !signature || !payloadJson) {
    return { ok: false, error: "Malformed request envelope." };
  }

  var age = Math.abs(Date.now() - Number(timestamp));
  if (isNaN(age) || age > REPLAY_WINDOW_MS) {
    return { ok: false, error: "Request timestamp outside allowed window." };
  }

  var cache = CacheService.getScriptCache();
  var nonceKey = "nonce:" + nonce;
  if (cache.get(nonceKey)) {
    return { ok: false, error: "Duplicate request (nonce already used)." };
  }

  var expectedSignature = computeHmac(secret, timestamp + "." + nonce + "." + payloadJson);
  if (!timingSafeEqual(expectedSignature, String(signature))) {
    return { ok: false, error: "Invalid signature." };
  }

  // Mark the nonce used only once the signature verifies, for the rest
  // of the replay window.
  cache.put(nonceKey, "1", Math.ceil(REPLAY_WINDOW_MS / 1000));

  return { ok: true };
}

function computeHmac(secret, message) {
  var rawHmac = Utilities.computeHmacSha256Signature(message, secret);
  var hex = "";
  for (var i = 0; i < rawHmac.length; i++) {
    var byte = rawHmac[i] & 0xff;
    hex += (byte < 16 ? "0" : "") + byte.toString(16);
  }
  return hex;
}

/** Equal-length comparison plus the timestamp window/nonce above makes a
 * timing attack on this endpoint impractical in practice; Apps Script
 * exposes no lower-level constant-time primitive than this. */
function timingSafeEqual(a, b) {
  if (a.length !== b.length) return false;
  var diff = 0;
  for (var i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

// ---- Registration validation (company email) ---------------------------
//
// Kept in sync by hand with functions/_lib/validation.ts's
// PERSONAL_EMAIL_DOMAINS — same reasoning as the LEADS_COLUMNS/schema
// duplication noted elsewhere: Cloudflare and Apps Script are separate
// runtimes that can't share a module. Cloudflare's own check (in
// functions/api/waitlist.ts) is the primary enforcement point and runs
// before Apps Script is ever called; this is a defense-in-depth repeat
// of the same rule, not the primary path — a rejection reaching this
// far would be an unexpected bypass of the Cloudflare check.
var PERSONAL_EMAIL_DOMAINS = {
  "gmail.com": true,
  "googlemail.com": true,
  "yahoo.com": true,
  "yahoo.co.in": true,
  "yahoo.co.uk": true,
  "yahoo.co.jp": true,
  "ymail.com": true,
  "rocketmail.com": true,
  "outlook.com": true,
  "hotmail.com": true,
  "hotmail.co.uk": true,
  "live.com": true,
  "live.co.uk": true,
  "msn.com": true,
  "rediffmail.com": true,
  "icloud.com": true,
  "me.com": true,
  "mac.com": true,
  "aol.com": true,
  "protonmail.com": true,
  "proton.me": true,
  "gmx.com": true,
  "gmx.net": true,
  "yandex.com": true,
  "yandex.ru": true,
  "mail.com": true,
};

function isPersonalEmailDomain(email) {
  var normalized = normalizeEmail(email);
  var atIndex = normalized.lastIndexOf("@");
  if (atIndex === -1) return false;
  var domain = normalized.slice(atIndex + 1);
  return PERSONAL_EMAIL_DOMAINS.hasOwnProperty(domain);
}

/** Used for BOTH the personal-domain check and duplicate-email matching
 * below, so "trim and lowercase before comparison" is applied exactly
 * the same way everywhere an email is compared. */
function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}

// ---- Registration processing -------------------------------------------------

function processRegistration(payload) {
  if (isPersonalEmailDomain(payload.email)) {
    // Nothing is saved and no emails are sent — this check runs before
    // the registration lock and before any Sheets access.
    return { ok: false, stored: false, error: "Please use your official work email address." };
  }

  var lock = LockService.getScriptLock();
  lock.waitLock(30000);

  var duplicate;
  try {
    duplicate = checkExistingRegistration(payload.leadId, payload.email);
    if (!duplicate.duplicate) {
      saveRegistration(payload);
    }
  } finally {
    lock.releaseLock();
  }

  if (duplicate.duplicate) {
    // Already stored (either this exact request was retried, or this
    // email already registered) — never send a second pair of emails.
    return { ok: true, stored: true, duplicate: true };
  }

  // Emails are attempted AFTER the lock is released and AFTER the row
  // is confirmed saved. Each is fully independent: one failing must
  // never block, retry, or roll back the other, or the Sheets write.
  // attemptNumber 0 = the initial, synchronous send — the 1st of 5 total
  // attempts (see MAX_TOTAL_ATTEMPTS/RETRY_INTERVALS_MS above).
  var internalResult = sendInternalNotification(payload, 0);
  var visitorResult = sendVisitorConfirmation(payload, 0);

  return {
    ok: true,
    stored: true,
    duplicate: false,
    internalEmail: internalResult.status,
    visitorEmail: visitorResult.status,
  };
}

/**
 * Duplicate prevention, two layers:
 *  1. Same Lead ID already present → the Cloudflare→Apps Script call
 *     was retried after an earlier attempt actually succeeded (e.g. the
 *     HTTP response was lost in transit, though the write completed).
 *     Treat as success, do nothing further.
 *  2. Same email already present under a DIFFERENT Lead ID → a visitor
 *     resubmitted the form. CURRENT POLICY: also treated as "already
 *     registered" (no second row, no duplicate emails). This is a
 *     policy decision, not dictated by the spec — change this function
 *     first if "always allow" or "update the existing row" is wanted.
 */
function checkExistingRegistration(leadId, email) {
  var sheet = getOrCreateLeadsSheet();
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return { duplicate: false };

  var leadIdColumn = sheet.getRange(2, 1, lastRow - 1, 1);
  var leadIdMatch = leadIdColumn.createTextFinder(leadId).matchEntireCell(true).findNext();
  if (leadIdMatch) return { duplicate: true, reason: "lead_id" };

  // Manual normalized scan rather than TextFinder: TextFinder's
  // matchCase(false) handles case but not whitespace, so a duplicate
  // submitted with stray leading/trailing spaces could slip past an
  // exact-cell match against a clean stored value. Normalizing BOTH
  // sides here (trim + lowercase) catches that regardless of how the
  // existing row happens to be stored.
  var emailColumnIndex = LEADS_COLUMNS.indexOf("Work Email") + 1;
  var emailValues = sheet.getRange(2, emailColumnIndex, lastRow - 1, 1).getValues();
  var normalizedTarget = normalizeEmail(email);
  for (var i = 0; i < emailValues.length; i++) {
    if (normalizeEmail(emailValues[i][0]) === normalizedTarget) {
      return { duplicate: true, reason: "email" };
    }
  }

  return { duplicate: false };
}

function saveRegistration(payload) {
  var sheet = getOrCreateLeadsSheet();
  var row = LEADS_COLUMNS.map(function (column) {
    switch (column) {
      case "Lead ID":
        return payload.leadId;
      case "Submission Timestamp (IST)":
        return payload.submittedAtIst;
      case "Name":
        return payload.name;
      case "Work Email":
        return payload.email;
      case "Role":
        return payload.role;
      case "Company":
        return payload.company || "";
      case "Number of Employees":
        return payload.companySize;
      case "Current Method":
        return payload.currentMethod;
      case "Biggest Challenge":
        return payload.biggestChallenge || "";
      case "Landing Page":
        return payload.landingPage || "";
      case "UTM Source":
        return payload.utmSource || "";
      case "UTM Medium":
        return payload.utmMedium || "";
      case "UTM Campaign":
        return payload.utmCampaign || "";
      case "Lead Status":
        return "New";
      default:
        return "";
    }
  });
  sheet.appendRow(row);
}

function getOrCreateLeadsSheet() {
  var ss = SpreadsheetApp.openById(getSpreadsheetId());
  var sheet = ss.getSheetByName(LEADS_SHEET_NAME);
  if (!sheet) {
    throw new Error(
      'Sheet "' + LEADS_SHEET_NAME + '" not found. It must already exist — this script never creates it.'
    );
  }
  ensureLeadsHeader(sheet);
  return sheet;
}

/**
 * Idempotently ensures row 1 of "Early Access Leads" is exactly the 14
 * approved column headers. No-ops if row 1 already matches. Otherwise,
 * if the sheet is completely empty, writes the header directly into row
 * 1; if real data already occupies row 1 (as it did before this
 * function existed), inserts a new row above everything instead of
 * overwriting it, so existing registrations are preserved untouched —
 * appendRow() always targets the true last row regardless of this.
 */
function ensureLeadsHeader(sheet) {
  var firstRow = sheet.getRange(1, 1, 1, LEADS_COLUMNS.length).getValues()[0];
  var alreadyCorrect = LEADS_COLUMNS.every(function (col, i) {
    return firstRow[i] === col;
  });
  if (alreadyCorrect) return;

  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, LEADS_COLUMNS.length).setValues([LEADS_COLUMNS]);
  } else {
    sheet.insertRowBefore(1);
    sheet.getRange(1, 1, 1, LEADS_COLUMNS.length).setValues([LEADS_COLUMNS]);
  }
  sheet.setFrozenRows(1);
}

function getSpreadsheetId() {
  var id = PropertiesService.getScriptProperties().getProperty("SPREADSHEET_ID");
  if (!id) throw new Error("Server misconfigured: SPREADSHEET_ID not set.");
  return id;
}

// ---- Email sending ------------------------------------------------------

/**
 * attemptNumber: 0 for the initial synchronous send, 1-4 for each
 * numbered retry performed by retryFailedEmails (5 total GENUINE send
 * attempts). On success, logs ACCEPTED (Gmail accepted the message —
 * not confirmation of delivery). On a real failure, either schedules
 * the next retry (FAILED + Next Retry At) or, once all 5 attempts are
 * used, logs EXHAUSTED and stops. A quota deferral (ours or Google's)
 * is NOT a failure and never advances attemptNumber — see attemptSend.
 */
function sendInternalNotification(payload, attemptNumber) {
  return attemptSend("INTERNAL_NOTIFICATION", INTERNAL_NOTIFICATION_RECIPIENT, payload, attemptNumber, function (logoBlob) {
    var html = internalEmailHtml(payload, logoBlob);
    return {
      subject: "New Early Access Registration – Treqlio",
      html: html,
      options: buildSendOptions(html, payload.email, "Treqlio Registrations", logoBlob),
    };
  });
}

function sendVisitorConfirmation(payload, attemptNumber) {
  return attemptSend("VISITOR_CONFIRMATION", payload.email, payload, attemptNumber, function (logoBlob) {
    var html = visitorEmailHtml(payload, logoBlob);
    return {
      subject: "You're on our list! | Treqlio",
      html: html,
      options: buildSendOptions(html, "hello@treqlio.com", "Team Treqlio", logoBlob),
    };
  });
}

/**
 * Shared send path for both email types:
 *  1. Reserve one daily-quota slot BEFORE ever calling Gmail, so two
 *     concurrent sends can never both slip past the limit.
 *  2. If the cap is already reached, defer — no Gmail call is made at
 *     all, nothing is released, attemptNumber is untouched.
 *  3. Prepare the message (template + logo). If THIS throws, nothing
 *     was ever sent — release the slot, classify as a definite failure.
 *  4. Write a durable SENDING marker (job identity + start timestamp)
 *     BEFORE Gmail is ever called. If THIS write itself fails, Gmail
 *     must never be called — release the slot, classify as a definite
 *     failure. This marker is what keeps a job's "latest status" from
 *     ever being a stale FAILED/QUOTA_DEFERRED row from an earlier
 *     attempt while this attempt is in flight — see "Durable pre-send
 *     state" in README.md for why that matters.
 *  5. Call GmailApp.sendEmail in its own try/catch. A thrown error is
 *     classified conservatively (see isGoogleQuotaError /
 *     isKnownDefiniteRejection below): only errors we can confidently
 *     recognize as pre-send rejections are treated as "definitely not
 *     sent" (release + genuine failure, or quota deferral). Anything
 *     unrecognized is AMBIGUOUS — we cannot prove Gmail didn't accept
 *     it, so the slot stays reserved and no retry is scheduled.
 *  6. Only once sendEmail returns WITHOUT throwing do we overwrite
 *     SENDING with ACCEPTED. If THAT write fails, the outcome is
 *     AMBIGUOUS for the same reason as step 5 — and because the
 *     SENDING marker from step 4 is still the latest row either way,
 *     retryFailedEmails still won't touch it.
 *
 * NOTE on exactly-once delivery: if this execution is interrupted by
 * the Apps Script platform itself between a successful sendEmail call
 * and the ACCEPTED write — with no exception ever reaching our code —
 * the job's latest row stays SENDING, which retryFailedEmails already
 * never auto-retries (see findStaleSendingJobs for how these are
 * surfaced for manual reconciliation instead). Apps Script has no
 * transactional send+log primitive and no delivery webhook; we do not
 * claim exactly-once delivery, only that nothing here auto-resends a
 * message whose fate is uncertain.
 */
function attemptSend(emailType, recipient, payload, attemptNumber, buildMessage) {
  var reservation = reserveQuotaSlot();
  if (!reservation.reserved) {
    return deferForQuota(payload.leadId, emailType, recipient, attemptNumber, "DAILY_QUOTA_EXHAUSTED");
  }

  var message;
  try {
    var logoBlob = getLogoBlob();
    message = buildMessage(logoBlob);
  } catch (prepError) {
    releaseQuotaSlot(reservation.dateIst);
    return recordFailureOrExhaustion(
      payload.leadId,
      emailType,
      recipient,
      attemptNumber,
      "Message preparation failed: " + String((prepError && prepError.message) || prepError)
    );
  }

  if (!tryLogEmailAttempt(payload.leadId, emailType, recipient, "SENDING", attemptNumber, "", "")) {
    // Could not durably record the pre-send state — Gmail must never
    // be called in that case. Nothing was sent, so this is a definite
    // failure, safe to release and classify normally.
    releaseQuotaSlot(reservation.dateIst);
    return recordFailureOrExhaustion(
      payload.leadId,
      emailType,
      recipient,
      attemptNumber,
      "Could not record pre-send state; Gmail was not called."
    );
  }

  try {
    GmailApp.sendEmail(recipient, message.subject, stripHtml(message.html), message.options);
  } catch (sendError) {
    var sendErrorMessage = String((sendError && sendError.message) || sendError);

    if (isGoogleQuotaError(sendErrorMessage)) {
      releaseQuotaSlot(reservation.dateIst);
      return deferForQuota(payload.leadId, emailType, recipient, attemptNumber, "DAILY_QUOTA_EXHAUSTED (Google): " + sendErrorMessage);
    }
    if (isKnownDefiniteRejection(sendErrorMessage)) {
      releaseQuotaSlot(reservation.dateIst);
      return recordFailureOrExhaustion(payload.leadId, emailType, recipient, attemptNumber, sendErrorMessage);
    }
    // Unrecognized exception: we cannot prove Gmail didn't still accept
    // the message before/while throwing. Conservatively ambiguous —
    // slot stays reserved, never auto-retried. The SENDING row from
    // above is still the job's latest status regardless of whether
    // this UNCERTAIN write itself succeeds.
    return recordAmbiguousOutcome(
      payload.leadId,
      emailType,
      recipient,
      attemptNumber,
      "Gmail raised an unrecognized exception during send; outcome cannot be confirmed: " + sendErrorMessage
    );
  }

  // Gmail has accepted the message. Overwrite the SENDING marker.
  if (tryLogEmailAttempt(payload.leadId, emailType, recipient, "ACCEPTED", attemptNumber, "", "")) {
    return { status: "accepted" };
  }
  return recordAmbiguousOutcome(
    payload.leadId,
    emailType,
    recipient,
    attemptNumber,
    "Gmail accepted the send, but logging ACCEPTED failed."
  );
}

/** logEmailAttempt wrapped so a logging failure is reported back to the
 * caller (as false) instead of propagating as an exception — used
 * wherever the caller must itself decide what a failed write means
 * (e.g. "Gmail must never be called" for the pre-send marker, or "this
 * is ambiguous, not a failure" for a post-send marker), rather than
 * treating every log failure identically. */
function tryLogEmailAttempt(leadId, emailType, recipient, status, attemptNumber, errorMessage, nextRetryAt) {
  try {
    logEmailAttempt(leadId, emailType, recipient, status, attemptNumber, errorMessage, nextRetryAt);
    return true;
  } catch (error) {
    return false;
  }
}

/**
 * Best-effort, narrow recognition of GmailApp.sendEmail errors that are
 * KNOWN, documented, PRE-SEND validation rejections — meaning Gmail's
 * sending infrastructure was never actually invoked, so it's safe to
 * treat as a definite, nothing-was-sent failure. Deliberately
 * conservative: anything NOT matched here falls through to
 * recordAmbiguousOutcome instead of being assumed safe, because wrongly
 * assuming "definitely not sent" risks a real duplicate on retry, which
 * is worse than a gap that needs manual reconciliation. If Google ever
 * changes this wording, such an error just falls through to the
 * ambiguous path — still safe, only less precise.
 */
function isKnownDefiniteRejection(message) {
  var text = String(message || "").toLowerCase();
  return (
    text.indexOf("invalid email") !== -1 ||
    text.indexOf("invalid recipient") !== -1 ||
    text.indexOf("recipient address required") !== -1
  );
}

/**
 * Logs an outcome that cannot be confirmed either way. Never releases
 * the quota slot (the safer assumption is that Gmail DID accept the
 * message) and never schedules a retry — retryFailedEmails excludes
 * UNCERTAIN (and SENDING) jobs entirely, since resending risks a real
 * duplicate far more than a logged gap risks a missed email. Attempts a
 * best-effort UNCERTAIN row for manual investigation; if even that
 * fails, the SENDING row already written before the send attempt
 * remains the job's latest status, which retryFailedEmails also never
 * auto-retries — so the job still can't be silently duplicated, even in
 * that worst case. See "Durable pre-send state" in README.md.
 */
function recordAmbiguousOutcome(leadId, emailType, recipient, attemptNumber, message) {
  tryLogEmailAttempt(leadId, emailType, recipient, "UNCERTAIN", attemptNumber, message, "");
  return { status: "uncertain", error: message };
}

/** Logs a QUOTA_DEFERRED row at the SAME attemptNumber (never
 * incremented — this attempt was never actually tried) with Next Retry
 * At set to the next IST day, so retryFailedEmails naturally picks it
 * back up once quota is available again, without consuming any of the
 * 5 genuine-failure attempts. */
/**
 * Logs QUOTA_DEFERRED. If Email Log itself isn't writable right now,
 * falls back to a durable Script Properties record instead — NEVER to
 * recordFailureOrExhaustion. A quota deferral must never consume one of
 * the 5 genuine delivery attempts or be markable EXHAUSTED, no matter
 * which persistence layer ends up recording it, since Gmail is never
 * even called on this path. See recordPendingQuotaDeferral /
 * reconcilePendingQuotaDeferrals for how the fallback is recovered.
 */
function deferForQuota(leadId, emailType, recipient, attemptNumber, reason) {
  var nextRetryAt = nextIstMidnightPlusBuffer();
  if (tryLogEmailAttempt(leadId, emailType, recipient, "QUOTA_DEFERRED", attemptNumber, reason, nextRetryAt)) {
    return { status: "deferred", nextRetryAt: nextRetryAt };
  }

  try {
    recordPendingQuotaDeferral(leadId, emailType, recipient, attemptNumber, reason, nextRetryAt);
  } catch (fallbackError) {
    // Both persistence layers failed. Surface this loudly rather than
    // silently losing the job or marking it EXHAUSTED/FAILED.
    logOperationalError(
      "deferForQuota: could not record QUOTA_DEFERRED for " + leadId + "|" + emailType +
        " in Email Log OR in the Script Properties fallback. Reason: " + reason +
        ". Fallback error: " + String((fallbackError && fallbackError.message) || fallbackError)
    );
  }
  // Either way, nothing was sent and no attempt was consumed — this is
  // still a deferral from the caller's point of view.
  return { status: "deferred", nextRetryAt: nextRetryAt };
}

/** Stable key per job (not appended) — a second write to the same key
 * overwrites rather than accumulates, so this can never itself produce
 * a duplicate pending record, and reconciliation always sees at most
 * one record per (Lead ID, Email Type). */
function pendingQuotaDeferralKey(leadId, emailType) {
  return "pendingQuotaDeferral:" + leadId + "|" + emailType;
}

/**
 * Shares ONE consistent LockService discipline with
 * reconcilePendingQuotaDeferrals: both hold the SAME script lock for
 * their entire operation on this key (not split into multiple
 * acquire/release sections), so the two can never interleave in a way
 * that loses or corrupts either one's view of the record. Whichever
 * acquires the lock first completes its full read-or-write before the
 * other proceeds — there is no window in which a newer record could be
 * overwritten mid-read or deleted by a reconciliation pass that read an
 * older value. Neither this function nor reconcilePendingQuotaDeferrals
 * calls anything that itself acquires LockService.getScriptLock()
 * (logEmailAttempt/getOrCreateEmailLogSheet do not use locks at all —
 * confirmed by inspection), so this is never a nested/reentrant
 * acquisition and cannot deadlock.
 */
function recordPendingQuotaDeferral(leadId, emailType, recipient, attemptNumber, reason, nextRetryAt) {
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var props = PropertiesService.getScriptProperties();
    props.setProperty(
      pendingQuotaDeferralKey(leadId, emailType),
      JSON.stringify({
        leadId: leadId,
        emailType: emailType,
        recipient: recipient,
        attemptNumber: attemptNumber,
        reason: reason,
        nextRetryAt: nextRetryAt.toISOString(),
      })
    );
  } finally {
    lock.releaseLock();
  }
}

/** True if Email Log already contains a QUOTA_DEFERRED row for this
 * exact (Lead ID, Email Type, Attempt Number) — i.e. a PREVIOUS
 * reconciliation pass already wrote it but was interrupted before
 * deleting the pending record. Used to make reconciliation idempotent:
 * never append a second row for a deferral that's already there. */
function hasReconciledQuotaDeferralRow(leadId, emailType, attemptNumber) {
  var sheet = getOrCreateEmailLogSheet();
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return false;
  var values = sheet.getRange(2, 1, lastRow - 1, EMAIL_LOG_COLUMNS.length).getValues();
  for (var i = 0; i < values.length; i++) {
    if (
      values[i][0] === leadId &&
      values[i][1] === emailType &&
      values[i][3] === "QUOTA_DEFERRED" &&
      Number(values[i][4]) === attemptNumber
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Reconciles pending quota-deferral fallback records (written when
 * Email Log itself wasn't writable at the time deferForQuota ran) back
 * into a proper QUOTA_DEFERRED row, now that it may be writable again —
 * restoring the ORIGINAL intended Next Retry At, not a new one. Called
 * at the top of retryFailedEmails() so reconciled jobs can be picked up
 * by that same run if already due.
 *
 * For each key, the read, idempotency check, log write, and delete all
 * happen inside ONE LockService critical section — the same lock
 * recordPendingQuotaDeferral uses for its write — so:
 *  - Two concurrent executions reconciling the SAME key can never both
 *    append a row: whichever gets the lock first deletes the record
 *    before the second one's (now-null) read, so the second is a no-op.
 *  - A concurrent recordPendingQuotaDeferral() replacing this key with a
 *    NEWER record (the job deferred again at a later attempt) can never
 *    have that newer record silently deleted by this pass: either it
 *    fully completes before reconciliation's lock acquisition (so
 *    reconciliation reads and reconciles the NEW record, correctly,
 *    atomically), or it blocks until reconciliation's own lock section
 *    (including its delete) has fully finished first.
 *  - If the Email Log write succeeds but execution is interrupted
 *    before the delete, the NEXT reconciliation pass finds
 *    hasReconciledQuotaDeferralRow() already true for that key and
 *    skips straight to deleting it — never appending a second row.
 *
 * This never calls Gmail, so none of the above can ever cause a
 * duplicate SEND — at worst a stuck record is retried again next run
 * with no side effect.
 */
function reconcilePendingQuotaDeferrals() {
  var props = PropertiesService.getScriptProperties();
  var keys = Object.keys(props.getProperties()).filter(function (key) {
    return key.indexOf("pendingQuotaDeferral:") === 0;
  });

  for (var i = 0; i < keys.length; i++) {
    var key = keys[i];
    var lock = LockService.getScriptLock();
    lock.waitLock(30000);
    try {
      var raw = props.getProperty(key); // re-read under the lock — may already be gone or replaced
      if (!raw) continue;

      var record;
      try {
        record = JSON.parse(raw);
      } catch (parseError) {
        logOperationalError("reconcilePendingQuotaDeferrals: corrupted pending record at " + key + " — left in place for manual inspection.");
        continue;
      }

      var alreadyWritten = hasReconciledQuotaDeferralRow(record.leadId, record.emailType, record.attemptNumber);
      var written =
        alreadyWritten ||
        tryLogEmailAttempt(
          record.leadId,
          record.emailType,
          record.recipient,
          "QUOTA_DEFERRED",
          record.attemptNumber,
          record.reason,
          new Date(record.nextRetryAt)
        );

      if (written) {
        props.deleteProperty(key); // only now — the row is confirmed present (written now, or already there)
      }
      // If still not written, leave it exactly as-is for the next run.
    } finally {
      lock.releaseLock();
    }
  }
}

/**
 * Last-resort surfacing for failures this script cannot recover from
 * automatically. Logger.log doesn't depend on Sheets at all, so it
 * keeps working even when Email Log itself is what's broken. Also
 * best-effort persisted under its own Script Properties namespace
 * (distinct from pendingQuotaDeferral: keys) so it outlives a single
 * execution's log output. This is NOT an alerting system — none is
 * built here, since none was requested — just the most durable channel
 * available without one. These entries are never auto-cleaned; clear
 * them manually from Project Settings -> Script Properties if they
 * accumulate.
 */
function logOperationalError(message) {
  Logger.log("OPERATIONAL ERROR: " + message);
  try {
    var props = PropertiesService.getScriptProperties();
    props.setProperty("operationalError:" + Date.now() + ":" + Utilities.getUuid(), message);
  } catch (error) {
    // Truly nothing more can be done — Logger.log above is the only
    // remaining record.
  }
}

/** Fetches the official logo for inline (CID) embedding. Returns null
 * on ANY failure (network, non-200, etc.) rather than throwing — a
 * logo problem must never block or fail the actual registration
 * email; callers fall back to a plain-text header when this is null. */
function getLogoBlob() {
  try {
    var response = UrlFetchApp.fetch(LOGO_URL, { muteHttpExceptions: true });
    if (response.getResponseCode() !== 200) return null;
    return response.getBlob().setName("logo");
  } catch (error) {
    return null;
  }
}

function buildSendOptions(html, replyTo, senderName, logoBlob) {
  var options = { htmlBody: html, replyTo: replyTo, name: senderName };
  if (logoBlob) options.inlineImages = { logo: logoBlob };
  return options;
}

/** Shared failure handling for genuine delivery failures only — quota
 * deferrals (ours or Google's) go through deferForQuota instead and
 * never reach here. Decides whether to schedule another retry or give
 * up, and logs exactly one row either way. attemptNumber is the
 * attempt that JUST failed (0..4, 5 total attempts including the
 * initial send) — if that was the 5th attempt (attemptNumber 4), there
 * is nothing left to schedule. */
function recordFailureOrExhaustion(leadId, emailType, recipient, attemptNumber, message) {
  if (attemptNumber >= MAX_TOTAL_ATTEMPTS - 1) {
    logEmailAttempt(leadId, emailType, recipient, "EXHAUSTED", attemptNumber, message, "");
    return { status: "exhausted", error: message };
  }
  var delayMs = RETRY_INTERVALS_MS[attemptNumber];
  var nextRetryAt = new Date(Date.now() + delayMs);
  logEmailAttempt(leadId, emailType, recipient, "FAILED", attemptNumber, message, nextRetryAt);
  return { status: "failed", error: message, nextRetryAt: nextRetryAt };
}

function stripHtml(html) {
  return html
    .replace(/<[^>]+>/g, "")
    .replace(/[ \t]+\n/g, "\n")
    .trim();
}

// ---- Email templates ------------------------------------------------------

/**
 * Shared branded header band used by both email templates. When
 * logoBlob is present, embeds it as a CID inline image (via the
 * matching inlineImages option set in buildSendOptions) at a fixed
 * display size with explicit width/height (most email clients ignore
 * CSS-only sizing) plus a max-width for mobile, and meaningful alt
 * text. When logoBlob is null (fetch failed), falls back to the
 * original plain-text wordmark — the email still sends either way.
 * extraLine is optional secondary text shown under the logo (used by
 * the internal notification email only).
 */
function emailHeaderHtml(logoBlob, extraLine) {
  // No fixed height attribute: a stated width plus height:auto (both in
  // the HTML attribute and in the inline style, for clients that honor
  // one but not the other) is what preserves the logo's real aspect
  // ratio — a fixed height alongside a fixed width would silently
  // distort it if that ratio is ever slightly off.
  var logoMarkup = logoBlob
    ? '<img src="cid:logo" width="160" alt="Treqlio" ' +
      'style="display:block;margin:0 auto;width:160px;max-width:55%;height:auto;border:0;" />'
    : '<span style="color:#ffffff;font-size:20px;font-weight:700;letter-spacing:0.02em;">Treqlio</span>';

  var extraMarkup = extraLine
    ? '<div style="color:#ffffff;font-size:14px;font-weight:600;margin-top:10px;">' + escapeHtml(extraLine) + "</div>"
    : "";

  return (
    '<div style="background:' +
    BRAND.teal +
    ';padding:26px 32px;text-align:center;">' +
    logoMarkup +
    extraMarkup +
    "</div>"
  );
}

function visitorEmailHtml(payload, logoBlob) {
  var fullName = (payload.name || "").trim();
  var firstName = fullName.split(/\s+/)[0] || fullName || "there";
  return (
    '<div style="font-family:Arial,Helvetica,sans-serif;background:#f6f6f4;padding:32px 16px;">' +
    '<div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e5e5e0;">' +
    emailHeaderHtml(logoBlob, null) +
    '<div style="padding:32px;color:#1f2a2c;line-height:1.6;font-size:15px;">' +
    "<p>Hi " +
    escapeHtml(firstName) +
    ",</p>" +
    "<p>Thank you for your interest in Treqlio!</p>" +
    "<p>We&rsquo;ve successfully received your request for early access.</p>" +
    "<p>Treqlio is being built to help organisations bring structure to employee KPIs, manage them more effectively, and track progress in one organised place.</p>" +
    "<p>We&rsquo;re working towards making KPI management simpler and more organised for growing teams.</p>" +
    "<p>We&rsquo;ll share the official product link and further updates with you as soon as they&rsquo;re ready.</p>" +
    "<p>Until then, stay tuned!</p>" +
    '<p style="margin-top:24px;">Warm regards,<br/><strong>Team Treqlio</strong><br/>' +
    '<a href="https://treqlio.com" style="color:' +
    BRAND.teal +
    ';">treqlio.com</a><br/>' +
    '<a href="mailto:hello@treqlio.com" style="color:' +
    BRAND.teal +
    ';">hello@treqlio.com</a>' +
    "</p>" +
    "</div>" +
    '<div style="background:#faf9f6;padding:16px 32px;text-align:center;">' +
    '<span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:' +
    BRAND.amber +
    ';"></span>' +
    "</div>" +
    "</div>" +
    "</div>"
  );
}

function internalEmailHtml(payload, logoBlob) {
  function row(label, value) {
    return (
      "<tr>" +
      '<td style="padding:6px 12px;color:#55605e;font-size:13px;white-space:nowrap;">' +
      escapeHtml(label) +
      "</td>" +
      '<td style="padding:6px 12px;color:#1f2a2c;font-size:13px;">' +
      escapeHtml(value || "—") +
      "</td>" +
      "</tr>"
    );
  }

  return (
    '<div style="font-family:Arial,Helvetica,sans-serif;background:#f6f6f4;padding:32px 16px;">' +
    '<div style="max-width:620px;margin:0 auto;background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e5e5e0;">' +
    emailHeaderHtml(logoBlob, "New Early Access Registration") +
    '<div style="padding:24px 16px;">' +
    '<table style="width:100%;border-collapse:collapse;">' +
    row("Lead ID", payload.leadId) +
    row("Name", payload.name) +
    row("Work Email", payload.email) +
    row("Role", payload.role) +
    row("Company", payload.company) +
    row("Number of Employees", payload.companySize) +
    row("Current Method", payload.currentMethod) +
    row("Biggest Challenge", payload.biggestChallenge) +
    row("Landing Page", payload.landingPage) +
    row("UTM Source", payload.utmSource) +
    row("UTM Medium", payload.utmMedium) +
    row("UTM Campaign", payload.utmCampaign) +
    row("Submission Timestamp (IST)", payload.submittedAtIst) +
    "</table>" +
    "</div>" +
    "</div>" +
    "</div>"
  );
}

function escapeHtml(value) {
  return String(value == null ? "" : value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// ---- Email Log --------------------------------------------------------------

function logEmailAttempt(leadId, emailType, recipient, status, attemptNumber, errorMessage, nextRetryAt) {
  var sheet = getOrCreateEmailLogSheet();
  sheet.appendRow([
    leadId,
    emailType,
    recipient,
    status,
    attemptNumber,
    new Date(),
    nextRetryAt || "",
    errorMessage || "",
  ]);
}

function getOrCreateEmailLogSheet() {
  var ss = SpreadsheetApp.openById(getSpreadsheetId());
  var sheet = ss.getSheetByName(EMAIL_LOG_SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(EMAIL_LOG_SHEET_NAME);
    sheet.appendRow(EMAIL_LOG_COLUMNS);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

/**
 * Scans backward from the end of Email Log (append-only, so the first
 * match found scanning backward is the true latest row) for one exact
 * (Lead ID, Email Type) job and returns its current status/attempt
 * number/next-retry-at, or null if that job has no rows at all. Used by
 * retryFailedEmails to re-check a job's REAL current state immediately
 * before sending — after claiming it, but right before acting — so a
 * snapshot read at the start of that run can never be the thing that
 * decides whether to send.
 */
function getLatestEmailLogEntry(leadId, emailType) {
  var sheet = getOrCreateEmailLogSheet();
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return null;
  var values = sheet.getRange(2, 1, lastRow - 1, EMAIL_LOG_COLUMNS.length).getValues();
  for (var i = values.length - 1; i >= 0; i--) {
    if (values[i][0] === leadId && values[i][1] === emailType) {
      return { status: values[i][3], attemptNumber: Number(values[i][4]) || 0, nextRetryAt: values[i][6] };
    }
  }
  return null;
}

// Longer than any real Gmail send + log write should ever take — a
// SENDING row older than this almost certainly means the execution
// that wrote it crashed or was interrupted before reaching
// ACCEPTED/UNCERTAIN/FAILED, not that a send is still genuinely
// in-flight.
var STALE_SENDING_THRESHOLD_MS = 10 * 60 * 1000;

/**
 * Diagnostic only — never called automatically, and never used to
 * trigger a resend. Run manually from the Apps Script editor (View ->
 * Executions after running it, or just check the Logger output) to
 * list jobs stuck at SENDING past STALE_SENDING_THRESHOLD_MS. Each one
 * needs a human to check hello@treqlio.com's Sent folder (or the
 * visitor's inbox) and decide manually what happened — this script
 * will never auto-resend a SENDING job, since doing so could send a
 * real duplicate if the original send actually went through.
 */
function findStaleSendingJobs() {
  var logSheet = getOrCreateEmailLogSheet();
  var lastRow = logSheet.getLastRow();
  if (lastRow < 2) return [];
  var values = logSheet.getRange(2, 1, lastRow - 1, EMAIL_LOG_COLUMNS.length).getValues();

  // Same append-only/latest-row-wins pattern as retryFailedEmails.
  var latestByJob = {};
  for (var i = 0; i < values.length; i++) {
    var key = values[i][0] + "|" + values[i][1];
    latestByJob[key] = { leadId: values[i][0], emailType: values[i][1], status: values[i][3], attemptedAt: values[i][5] };
  }

  var now = Date.now();
  var stale = [];
  for (var jobKey in latestByJob) {
    var job = latestByJob[jobKey];
    if (job.status !== "SENDING") continue;
    var attemptedAtMs = job.attemptedAt ? new Date(job.attemptedAt).getTime() : 0;
    if (now - attemptedAtMs > STALE_SENDING_THRESHOLD_MS) {
      stale.push(job);
    }
  }
  Logger.log("Stale SENDING jobs (%s): %s", stale.length, JSON.stringify(stale));
  return stale;
}

// ---- Retry ------------------------------------------------------------------

/**
 * Attach to a time-driven trigger from the Apps Script editor:
 * Triggers → Add Trigger → retryFailedEmails → Time-driven → Minutes
 * timer → Every 15 minutes (the shortest interval in RETRY_INTERVALS_MS
 * — this function itself checks each job's own Next Retry At, so
 * running it more often than that is harmless, it just no-ops for jobs
 * not yet due).
 *
 * First reconciles any pending quota-deferral fallback records (see
 * reconcilePendingQuotaDeferrals) back into proper QUOTA_DEFERRED rows,
 * so they can be picked up below in this same run if already due.
 *
 * Re-sends only the MOST RECENT row per (Lead ID, Email Type) job when
 * its status is FAILED or QUOTA_DEFERRED and its Next Retry At has
 * passed. A FAILED job advances to the next numbered attempt; a
 * QUOTA_DEFERRED job's attempt was never actually tried, so it's
 * retried at the SAME attempt number and never consumes the 5-attempt
 * budget. EXHAUSTED, ACCEPTED, SENDING, and UNCERTAIN jobs are all left
 * alone — SENDING and UNCERTAIN in particular are deliberately never
 * auto-retried, since Gmail may already have accepted that message (see
 * attemptSend / recordAmbiguousOutcome / findStaleSendingJobs). Each due
 * job is claimed via claimJob() before being touched, so an overlapping
 * trigger/manual run can't act on the same job twice. Never touches
 * Early Access Leads — no new registration row is ever created by this
 * function, and visitor/internal retries are tracked and retried
 * completely independently of each other.
 */
function retryFailedEmails() {
  // Recover any quota deferrals that couldn't be logged at the time
  // (Email Log unwritable) before anything else, so a now-writable
  // sheet can pick them up in this same run if already due. Must run
  // even when Email Log currently has zero data rows, so this comes
  // before the early-return below.
  reconcilePendingQuotaDeferrals();

  var logSheet = getOrCreateEmailLogSheet();
  var lastLogRow = logSheet.getLastRow();
  if (lastLogRow < 2) return;

  var logValues = logSheet.getRange(2, 1, lastLogRow - 1, EMAIL_LOG_COLUMNS.length).getValues();

  // Email Log is append-only and strictly chronological, so scanning
  // forward and overwriting a map entry per (Lead ID, Email Type)
  // leaves each entry holding that job's MOST RECENT attempt only —
  // older superseded rows are never acted on again.
  var latestByJob = {};
  for (var i = 0; i < logValues.length; i++) {
    var leadId = logValues[i][0];
    var emailType = logValues[i][1];
    latestByJob[leadId + "|" + emailType] = {
      leadId: leadId,
      emailType: emailType,
      status: logValues[i][3],
      attemptNumber: Number(logValues[i][4]) || 0,
      nextRetryAt: logValues[i][6],
    };
  }

  var leadsSheet = getOrCreateLeadsSheet();
  var lastLeadsRow = leadsSheet.getLastRow();
  if (lastLeadsRow < 2) return;
  var leadsValues = leadsSheet.getRange(2, 1, lastLeadsRow - 1, LEADS_COLUMNS.length).getValues();

  var now = new Date();

  for (var jobKey in latestByJob) {
    var job = latestByJob[jobKey];
    if (job.status !== "FAILED" && job.status !== "QUOTA_DEFERRED") continue; // ACCEPTED or EXHAUSTED — nothing to do
    if (!job.nextRetryAt || new Date(job.nextRetryAt) > now) continue; // not due yet

    // Claim this job before touching it — if another still-in-flight
    // execution (an overlapping trigger run, or a manual run alongside
    // one) already claimed it, skip it here rather than risk a double
    // send. See claimJob/releaseJobClaim.
    var claimToken = claimJob(jobKey);
    if (!claimToken) continue;
    try {
      // The claim only guarantees no OTHER execution acts on this job
      // concurrently — it says nothing about whether the `job` snapshot
      // above (read before any claim was held) is still accurate right
      // now. Re-read the actual latest row for this exact job and act
      // on THAT, not the snapshot, so a stale snapshot can never trigger
      // a duplicate send (e.g. another execution already handled this
      // job, released its claim, and this run picked the claim back up
      // after that — the snapshot would still say FAILED/QUOTA_DEFERRED
      // even though the fresh row now says ACCEPTED/EXHAUSTED/etc).
      var freshJob = getLatestEmailLogEntry(job.leadId, job.emailType);
      if (!freshJob) continue; // shouldn't happen, but nothing to act on
      if (freshJob.status !== "FAILED" && freshJob.status !== "QUOTA_DEFERRED") continue; // already resolved elsewhere
      if (!freshJob.nextRetryAt || new Date(freshJob.nextRetryAt) > now) continue; // no longer due

      var leadRow = null;
      for (var j = 0; j < leadsValues.length; j++) {
        if (leadsValues[j][0] === job.leadId) {
          leadRow = leadsValues[j];
          break;
        }
      }
      if (!leadRow) continue; // orphaned log row — nothing to retry against

      var payload = leadRowToPayload(leadRow);
      // FAILED = a genuine attempt just used up, advance to the next one.
      // QUOTA_DEFERRED = that attempt was never actually tried, so retry
      // it at the same number — this is what keeps deferrals out of the
      // 5-attempt budget. Uses freshJob (the just-reread state), not the
      // outer snapshot, for both the status check above and here.
      var attemptNumberToUse = freshJob.status === "FAILED" ? freshJob.attemptNumber + 1 : freshJob.attemptNumber;
      if (job.emailType === "INTERNAL_NOTIFICATION") {
        sendInternalNotification(payload, attemptNumberToUse);
      } else {
        sendVisitorConfirmation(payload, attemptNumberToUse);
      }
      // Appends a NEW Email Log row for this attempt — the previous row
      // is left in place as history, never overwritten.
    } finally {
      releaseJobClaim(jobKey, claimToken);
    }
  }
}

/**
 * Job-level lease, distinct from the quota lock: prevents two
 * executions (an overlapping trigger run, or a manual run alongside
 * one) from both acting on the SAME due (Lead ID, Email Type) job at
 * once. Backed by Script Properties, NOT CacheService — CacheService
 * is documented best-effort and can evict an entry before its TTL,
 * which would defeat the whole point of a lease. Script Properties are
 * durable and strongly read-after-write consistent within a script.
 *
 * Each claim is { token, claimedAt, expiresAt }:
 *  - token: a fresh UUID per claim, so releaseJobClaim can verify it's
 *    releasing the claim IT holds, not one a different, later execution
 *    took over after this one's lease expired (see releaseJobClaim).
 *  - expiresAt: if an execution crashes or times out before releasing,
 *    the claim self-expires and becomes claimable again — no manual
 *    cleanup, no permanently stuck job.
 *
 * The check-and-claim (and the check-token-and-release) are each
 * wrapped in their OWN short LockService critical section for atomicity
 * — never held across the Gmail call itself, so a slow send can't block
 * other jobs' claim attempts.
 */
var JOB_CLAIM_LEASE_MS = 10 * 60 * 1000; // comfortably longer than a send+log should ever take

function claimJob(jobKey) {
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var props = PropertiesService.getScriptProperties();
    var key = "claim:" + jobKey;
    var now = Date.now();
    var existing = parseClaim(props.getProperty(key));

    if (existing && existing.expiresAt > now) {
      return null; // still actively held by another execution
    }
    // No claim, or an expired one — safe to claim fresh either way.

    var token = Utilities.getUuid();
    props.setProperty(key, JSON.stringify({ token: token, claimedAt: now, expiresAt: now + JOB_CLAIM_LEASE_MS }));
    return token;
  } finally {
    lock.releaseLock();
  }
}

/** Only releases the claim if `token` matches the one currently stored
 * — so an execution whose lease already expired (and was possibly
 * re-claimed by someone else in the meantime) can never release a
 * newer execution's still-active claim out from under it. */
function releaseJobClaim(jobKey, token) {
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var props = PropertiesService.getScriptProperties();
    var key = "claim:" + jobKey;
    var existing = parseClaim(props.getProperty(key));
    if (!existing || existing.token !== token) return; // not ours to release
    props.deleteProperty(key);
  } finally {
    lock.releaseLock();
  }
}

function parseClaim(raw) {
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch (error) {
    return null; // corrupted entry — treated as absent, safely reclaimable
  }
}

function leadRowToPayload(row) {
  function get(name) {
    return row[LEADS_COLUMNS.indexOf(name)];
  }
  return {
    leadId: get("Lead ID"),
    name: get("Name"),
    email: get("Work Email"),
    role: get("Role"),
    company: get("Company"),
    companySize: get("Number of Employees"),
    currentMethod: get("Current Method"),
    biggestChallenge: get("Biggest Challenge"),
    landingPage: get("Landing Page"),
    utmSource: get("UTM Source"),
    utmMedium: get("UTM Medium"),
    utmCampaign: get("UTM Campaign"),
    submittedAtIst: get("Submission Timestamp (IST)"),
  };
}

// ---- HTTP response helper ----------------------------------------------------

function jsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

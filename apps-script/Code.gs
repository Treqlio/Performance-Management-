/**
 * Treqlio — Early Access Registration backend (Google Apps Script).
 *
 * Receives a signed registration payload from the Cloudflare Pages
 * Function at /api/waitlist (see functions/_lib/apps-script-client.ts),
 * stores it in the existing "Early Access Leads" tab, and sends two
 * emails via GmailApp from whichever Workspace account this project is
 * deployed under (must be hello@treqlio.com — see README.md).
 *
 * This file is NOT part of the Vite/Cloudflare build. Copy it into a
 * standalone Apps Script project (script.google.com) or push it with
 * `clasp`. See apps-script/README.md for full deployment steps.
 *
 * Required Script Properties (Project Settings → Script Properties):
 *   SHARED_SECRET   - must exactly match APPS_SCRIPT_SHARED_SECRET in Cloudflare
 *   SPREADSHEET_ID  - the spreadsheet ID that already contains "Early Access Leads"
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
  "Status", // ACCEPTED | FAILED | EXHAUSTED — ACCEPTED means Gmail accepted
            // the message for sending, NOT that it was delivered.
  "Attempt Number",
  "Attempted At",
  "Next Retry At",
  "Error Message",
];

var REPLAY_WINDOW_MS = 5 * 60 * 1000; // 5 minutes
var INTERNAL_NOTIFICATION_RECIPIENT = "hello@treqlio.com";
var BRAND = { teal: "#194A50", amber: "#F2A92C" };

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

// ---- Registration processing -------------------------------------------------

function processRegistration(payload) {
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

  var emailColumnIndex = LEADS_COLUMNS.indexOf("Work Email") + 1;
  var emailColumn = sheet.getRange(2, emailColumnIndex, lastRow - 1, 1);
  var emailMatch = emailColumn
    .createTextFinder(email)
    .matchEntireCell(true)
    .matchCase(false)
    .findNext();
  if (emailMatch) return { duplicate: true, reason: "email" };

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
  return sheet;
}

function getSpreadsheetId() {
  var id = PropertiesService.getScriptProperties().getProperty("SPREADSHEET_ID");
  if (!id) throw new Error("Server misconfigured: SPREADSHEET_ID not set.");
  return id;
}

// ---- Email sending ------------------------------------------------------

/**
 * attemptNumber: 0 for the initial synchronous send, 1-4 for each
 * numbered retry performed by retryFailedEmails (5 total attempts).
 * On success, logs ACCEPTED (Gmail accepted the message — not
 * confirmation of delivery). On failure, either schedules the next
 * retry (FAILED + Next Retry At) or, once all 5 attempts are used,
 * logs EXHAUSTED and stops.
 */
function sendInternalNotification(payload, attemptNumber) {
  try {
    var html = createEmailTemplate("internal", payload);
    GmailApp.sendEmail(INTERNAL_NOTIFICATION_RECIPIENT, "New Early Access Registration – Treqlio", stripHtml(html), {
      htmlBody: html,
      replyTo: payload.email,
      name: "Treqlio Registrations",
    });
    logEmailAttempt(payload.leadId, "INTERNAL_NOTIFICATION", INTERNAL_NOTIFICATION_RECIPIENT, "ACCEPTED", attemptNumber, "", "");
    return { status: "accepted" };
  } catch (error) {
    var message = String((error && error.message) || error);
    return recordFailureOrExhaustion(payload.leadId, "INTERNAL_NOTIFICATION", INTERNAL_NOTIFICATION_RECIPIENT, attemptNumber, message);
  }
}

function sendVisitorConfirmation(payload, attemptNumber) {
  try {
    var html = createEmailTemplate("visitor", payload);
    GmailApp.sendEmail(payload.email, "You're on our list! | Treqlio", stripHtml(html), {
      htmlBody: html,
      replyTo: "hello@treqlio.com",
      name: "Team Treqlio",
    });
    logEmailAttempt(payload.leadId, "VISITOR_CONFIRMATION", payload.email, "ACCEPTED", attemptNumber, "", "");
    return { status: "accepted" };
  } catch (error) {
    var message = String((error && error.message) || error);
    return recordFailureOrExhaustion(payload.leadId, "VISITOR_CONFIRMATION", payload.email, attemptNumber, message);
  }
}

/** Shared failure handling for both email jobs — decides whether to
 * schedule another retry or give up, and logs exactly one row either
 * way. attemptNumber is the attempt that JUST failed (0..4, 5 total
 * attempts including the initial send) — if that was the 5th attempt
 * (attemptNumber 4), there is nothing left to schedule. */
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

function createEmailTemplate(type, payload) {
  if (type === "visitor") return visitorEmailHtml(payload);
  if (type === "internal") return internalEmailHtml(payload);
  throw new Error("Unknown email template type: " + type);
}

function visitorEmailHtml(payload) {
  var fullName = (payload.name || "").trim();
  var firstName = fullName.split(/\s+/)[0] || fullName || "there";
  return (
    '<div style="font-family:Arial,Helvetica,sans-serif;background:#f6f6f4;padding:32px 16px;">' +
    '<div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e5e5e0;">' +
    '<div style="background:' +
    BRAND.teal +
    ';padding:28px 32px;">' +
    '<span style="color:#ffffff;font-size:20px;font-weight:700;letter-spacing:0.02em;">Treqlio</span>' +
    "</div>" +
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

function internalEmailHtml(payload) {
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
    '<div style="background:' +
    BRAND.teal +
    ';padding:20px 32px;">' +
    '<span style="color:#ffffff;font-size:16px;font-weight:700;">New Early Access Registration</span>' +
    "</div>" +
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

// ---- Retry ------------------------------------------------------------------

/**
 * Attach to a time-driven trigger from the Apps Script editor:
 * Triggers → Add Trigger → retryFailedEmails → Time-driven → Minutes
 * timer → Every 15 minutes (the shortest interval in RETRY_INTERVALS_MS
 * — this function itself checks each job's own Next Retry At, so
 * running it more often than that is harmless, it just no-ops for jobs
 * not yet due).
 *
 * Re-sends only the MOST RECENT row per (Lead ID, Email Type) job when
 * its status is FAILED and its Next Retry At has passed, incrementing
 * the attempt number and scheduling (or exhausting) the next one via
 * recordFailureOrExhaustion. EXHAUSTED and ACCEPTED jobs are left
 * alone. Never touches Early Access Leads — no new registration row is
 * ever created by this function, and visitor/internal retries are
 * tracked and retried completely independently of each other.
 */
function retryFailedEmails() {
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
    if (job.status !== "FAILED") continue; // ACCEPTED or EXHAUSTED — nothing to do
    if (!job.nextRetryAt || new Date(job.nextRetryAt) > now) continue; // not due yet

    var leadRow = null;
    for (var j = 0; j < leadsValues.length; j++) {
      if (leadsValues[j][0] === job.leadId) {
        leadRow = leadsValues[j];
        break;
      }
    }
    if (!leadRow) continue; // orphaned log row — nothing to retry against

    var payload = leadRowToPayload(leadRow);
    var nextAttemptNumber = job.attemptNumber + 1;
    if (job.emailType === "INTERNAL_NOTIFICATION") {
      sendInternalNotification(payload, nextAttemptNumber);
    } else {
      sendVisitorConfirmation(payload, nextAttemptNumber);
    }
    // Appends a NEW Email Log row for this attempt — the previous
    // FAILED row is left in place as history, never overwritten.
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

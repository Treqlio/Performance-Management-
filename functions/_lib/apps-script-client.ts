import type { Env } from "./env";

/**
 * Sends a validated registration to the Apps Script Web App that now
 * owns storage (Early Access Leads + Email Log tabs) and email sending
 * for registrations — see apps-script/Code.gs. This replaces the direct
 * appendRows()/google-auth.ts path that waitlist.ts used previously;
 * events.ts, public-stats.ts and the admin dashboard are unaffected and
 * keep using google-auth.ts directly.
 *
 * Apps Script's doPost(e) event object has NO access to custom HTTP
 * headers sent by the caller — only e.postData.contents, e.parameter
 * and e.queryString are available. So the signature, timestamp and
 * nonce all travel INSIDE the JSON body below, not as headers. The
 * signature covers the payloadJson string byte-for-byte, so Apps Script
 * never has to re-serialize the object (which could reorder keys and
 * break verification) — it just compares the exact string.
 */

export interface RegistrationPayload {
  leadId: string;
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
  submittedAtIst: string;
}

export interface AppsScriptResult {
  ok: boolean;
  stored: boolean;
  duplicate?: boolean;
  // Matches Code.gs's actual attemptSend/recordFailureOrExhaustion/
  // deferForQuota return statuses. Not currently branched on by
  // functions/api/waitlist.ts — corrected here for accuracy only, no
  // behavior change.
  internalEmail?: "accepted" | "failed" | "exhausted" | "deferred";
  visitorEmail?: "accepted" | "failed" | "exhausted" | "deferred";
  error?: string;
}

const REQUEST_TIMEOUT_MS = 15_000;

async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message));
  return Array.from(new Uint8Array(signature))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

export async function sendRegistrationToAppsScript(
  env: Env,
  payload: RegistrationPayload
): Promise<AppsScriptResult> {
  const timestamp = Date.now();
  const nonce = crypto.randomUUID();
  const payloadJson = JSON.stringify(payload);
  const signature = await hmacSha256Hex(
    env.APPS_SCRIPT_SHARED_SECRET,
    `${timestamp}.${nonce}.${payloadJson}`
  );

  const body = JSON.stringify({ timestamp, nonce, signature, payloadJson });

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetch(env.APPS_SCRIPT_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timeout);
  }

  const text = await response.text();
  let parsed: AppsScriptResult;
  try {
    parsed = JSON.parse(text) as AppsScriptResult;
  } catch {
    // Apps Script returns an HTML error page (not JSON) if it crashes
    // outside doPost's own try/catch — e.g. a bad deployment URL/config.
    throw new Error(`Apps Script returned a non-JSON response (status ${response.status})`);
  }

  if (!response.ok || !parsed.ok) {
    throw new Error(parsed.error ?? `Apps Script responded with status ${response.status}`);
  }

  return parsed;
}

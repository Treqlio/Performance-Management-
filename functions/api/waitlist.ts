import type { Env } from "../_lib/env";
import { errorResponse, jsonResponse } from "../_lib/json";
import { waitlistSchema, isPersonalEmailDomain } from "../_lib/validation";
import { checkRateLimit } from "../_lib/db-rate-limit";
import { cacheResponseBody, getCachedResponseBody } from "../_lib/db-cache";
import { formatIst, getRequestIp } from "../_lib/identity";
import { insertLead } from "../_lib/db-leads";

interface WaitlistRequestBody {
  name: string;
  email: string;
  role: string;
  companySize: string;
  currentMethod: string;
  company: string;
  biggestChallenge: string;
  biggestChallengeOther: string;
  landingPage?: string;
  utm?: {
    source?: string;
    medium?: string;
    campaign?: string;
  };
}

type SuccessBody = { ok: true; duplicate?: boolean; message?: string };

const ALREADY_REGISTERED_MESSAGE = "This email address is already registered.";

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const ip = getRequestIp(request);
  const idempotencyKey = request.headers.get("Idempotency-Key");

  if (idempotencyKey) {
    // getCachedResponseBody fails open internally (treats a D1 error as
    // a cache miss) — this is a replay convenience, not a security
    // control; the authoritative duplicate-registration protection is
    // the leads.email_normalized UNIQUE constraint below, which still
    // runs regardless.
    const cached = await getCachedResponseBody<SuccessBody>(
      env,
      `dedupe:waitlist:${idempotencyKey}`
    );
    if (cached) return jsonResponse(cached);
  }

  const rateLimitResult = await checkRateLimit(env, `ratelimit:waitlist:${ip}`, {
    limit: 10,
    windowSeconds: 60 * 60,
  });
  if (rateLimitResult.status === "limited") {
    return errorResponse(
      "Too many submissions from this network. Please try again later.",
      429
    );
  }
  if (rateLimitResult.status === "unavailable") {
    // Fail CLOSED, same policy as the KV-era hotfix: do not create a
    // lead, do not enqueue a sync, do not send registration emails.
    return errorResponse(
      "We're experiencing high load. Please try again in a few minutes.",
      503,
      { retryAfterSeconds: 60, quotaExhausted: rateLimitResult.quotaExceeded }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("Invalid request body.", 400);
  }

  const parsed = waitlistSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse(
      parsed.error.issues[0]?.message ?? "Please check the form and try again.",
      400
    );
  }

  const input = parsed.data;
  const extra = body as WaitlistRequestBody;

  if (isPersonalEmailDomain(input.email)) {
    return errorResponse("Please use your official work email address.", 400);
  }

  const leadId = crypto.randomUUID();
  const biggestChallenge =
    input.biggestChallenge === "other" && input.biggestChallengeOther
      ? input.biggestChallengeOther
      : input.biggestChallenge;

  let insertResult: { duplicate: boolean };
  try {
    // D1 is now the system of record: the row is durably saved here,
    // synchronously, before the browser gets a response. Delivery to
    // Google Sheets/email (via the existing Apps Script Web App) is
    // handed off asynchronously below — a Sheets/email problem can
    // never prevent or roll back this save.
    insertResult = await insertLead(env, {
      id: leadId,
      submittedAtIst: formatIst(new Date()),
      name: input.name,
      email: input.email,
      role: input.role,
      company: input.company,
      companySize: input.companySize,
      currentMethod: input.currentMethod,
      biggestChallenge,
      landingPage: typeof extra.landingPage === "string" ? extra.landingPage : "",
      utmSource: extra.utm?.source ?? "",
      utmMedium: extra.utm?.medium ?? "",
      utmCampaign: extra.utm?.campaign ?? "",
      ageConfirmed: input.ageConfirmed,
      termsVersion: input.termsVersion,
      privacyVersion: input.privacyVersion,
    });
  } catch (error) {
    console.error("Failed to save waitlist registration to D1", error);
    return errorResponse(
      "We couldn't save your submission. Please try again in a moment.",
      503
    );
  }

  if (!insertResult.duplicate) {
    try {
      // Best-effort: a failed enqueue only delays delivery to Apps
      // Script — the lead is already durably saved above regardless,
      // and it stays sync_status='pending' until the companion sync
      // worker's cron sweep (workers/sync-worker) picks it up.
      await env.LEAD_SYNC_QUEUE.send({ leadId });
    } catch (error) {
      console.error("Failed to enqueue lead for Apps Script sync", error);
    }
  }

  const responseBody: SuccessBody = insertResult.duplicate
    ? { ok: true, duplicate: true, message: ALREADY_REGISTERED_MESSAGE }
    : { ok: true };
  if (idempotencyKey) {
    // cacheResponseBody fails open internally — the registration already
    // succeeded above regardless of whether this write succeeds; a
    // failure here only means a retried identical request might attempt
    // insertLead again, which the UNIQUE constraint absorbs as a duplicate.
    await cacheResponseBody(env, `dedupe:waitlist:${idempotencyKey}`, responseBody, 24 * 60 * 60);
  }

  return jsonResponse(responseBody);
};

import type { Env } from "../_lib/env";
import { errorResponse, jsonResponse } from "../_lib/json";
import { waitlistSchema, isPersonalEmailDomain } from "../_lib/validation";
import { checkRateLimit } from "../_lib/rate-limit";
import { cacheResponseBody, getCachedResponseBody } from "../_lib/dedupe";
import { formatIst, getRequestIp } from "../_lib/identity";
import { sendRegistrationToAppsScript, type RegistrationPayload } from "../_lib/apps-script-client";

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
    // getCachedResponseBody fails open internally (treats a KV error as
    // a cache miss) — this is a replay convenience, not a security
    // control; the authoritative duplicate-registration protection is
    // Apps Script's own email-based check, which still runs regardless.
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
    // Fail CLOSED, per explicit approval: do not call Apps Script, do
    // not create a lead, do not send registration emails.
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
  const registrationPayload: RegistrationPayload = {
    leadId,
    submittedAtIst: formatIst(new Date()),
    name: input.name,
    email: input.email,
    role: input.role,
    company: input.company,
    companySize: input.companySize,
    currentMethod: input.currentMethod,
    biggestChallenge:
      input.biggestChallenge === "other" && input.biggestChallengeOther
        ? input.biggestChallengeOther
        : input.biggestChallenge,
    landingPage: typeof extra.landingPage === "string" ? extra.landingPage : "",
    utmSource: extra.utm?.source ?? "",
    utmMedium: extra.utm?.medium ?? "",
    utmCampaign: extra.utm?.campaign ?? "",
  };

  let appsScriptResult;
  try {
    // Storage + both notification emails now happen inside the Apps
    // Script Web App (apps-script/Code.gs) — it returns ok:true as long
    // as the row was saved, even if one or both emails failed, so a
    // visitor is never shown an error because of an email problem.
    appsScriptResult = await sendRegistrationToAppsScript(env, registrationPayload);
  } catch (error) {
    console.error("Failed to forward waitlist registration to Apps Script", error);
    return errorResponse(
      "We couldn't save your submission. Please try again in a moment.",
      503
    );
  }

  const responseBody: SuccessBody = appsScriptResult.duplicate
    ? { ok: true, duplicate: true, message: ALREADY_REGISTERED_MESSAGE }
    : { ok: true };
  if (idempotencyKey) {
    // cacheResponseBody fails open internally — the registration already
    // succeeded above regardless of whether this write succeeds; a
    // failure here only means a retried identical request might call
    // Apps Script again, which its own duplicate-email check absorbs.
    await cacheResponseBody(env, `dedupe:waitlist:${idempotencyKey}`, responseBody, 24 * 60 * 60);
  }

  return jsonResponse(responseBody);
};

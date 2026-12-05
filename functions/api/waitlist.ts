import type { Env } from "../_lib/env";
import { errorResponse, jsonResponse } from "../_lib/json";
import { waitlistSchema } from "../_lib/validation";
import { checkRateLimit } from "../_lib/rate-limit";
import { cacheResponseBody, getCachedResponseBody } from "../_lib/dedupe";
import { formatIst, getRequestIp } from "../_lib/identity";
import { appendRows } from "../_lib/sheets";
import { LEADS_COLUMNS, SHEET_NAMES, rowFromColumns } from "../_lib/sheets-schema";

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

type SuccessBody = { ok: true };

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const ip = getRequestIp(request);
  const idempotencyKey = request.headers.get("Idempotency-Key");

  if (idempotencyKey) {
    const cached = await getCachedResponseBody<SuccessBody>(
      env,
      `dedupe:waitlist:${idempotencyKey}`
    );
    if (cached) return jsonResponse(cached);
  }

  const allowed = await checkRateLimit(env, `ratelimit:waitlist:${ip}`, {
    limit: 10,
    windowSeconds: 60 * 60,
  });
  if (!allowed) {
    return errorResponse(
      "Too many submissions from this network. Please try again later.",
      429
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

  const leadId = crypto.randomUUID();
  const row = rowFromColumns(LEADS_COLUMNS, {
    "Lead ID": leadId,
    "Submission Timestamp (IST)": formatIst(new Date()),
    Name: input.name,
    "Work Email": input.email,
    Role: input.role,
    Company: input.company,
    "Number of Employees": input.companySize,
    "Current Method": input.currentMethod,
    "Biggest Challenge":
      input.biggestChallenge === "other" && input.biggestChallengeOther
        ? input.biggestChallengeOther
        : input.biggestChallenge,
    "Landing Page": typeof extra.landingPage === "string" ? extra.landingPage : "",
    "UTM Source": extra.utm?.source ?? "",
    "UTM Medium": extra.utm?.medium ?? "",
    "UTM Campaign": extra.utm?.campaign ?? "",
    "Lead Status": "New",
  });

  try {
    await appendRows(env, SHEET_NAMES.leads, [row]);
  } catch (error) {
    console.error("Failed to append waitlist lead", error);
    return errorResponse(
      "We couldn't save your submission. Please try again in a moment.",
      503
    );
  }

  const responseBody: SuccessBody = { ok: true };
  if (idempotencyKey) {
    await cacheResponseBody(env, `dedupe:waitlist:${idempotencyKey}`, responseBody, 24 * 60 * 60);
  }

  return jsonResponse(responseBody);
};

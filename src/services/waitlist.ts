import { privacyVersion, termsVersion } from "@/content/legal";
import type { WaitlistInput } from "@/validations/waitlist";
import { getUtmParams } from "@/utils/utm-persistence";
import { backoffDelayMs, delay, hasRetryAfter } from "@/utils/retry-backoff";

const RETRY_BASE_DELAY_MS = 300;
const RETRY_MAX_DELAY_MS = 1000;

export class WaitlistSubmissionError extends Error {
  readonly reason: "server" | "network";

  constructor(message: string, reason: "server" | "network") {
    super(message);
    this.reason = reason;
  }
}

export interface WaitlistSubmissionResult {
  /** True when this email was already registered — the server did not
   * create another lead row or send another pair of emails, so the UI
   * should show a distinct "already on the list" message rather than
   * the normal first-time success copy. */
  duplicate: boolean;
  /** Server-provided message to show instead of the default success
   * copy, set only when `duplicate` is true. */
  message?: string;
}

/**
 * Submits an early-access application (name, work email, company, role, company
 * size, current KPI-tracking method, and an optional free-text challenge) to
 * /api/waitlist, which appends it to the "Early Access Leads" Google Sheet
 * tab server-side. The versions of the Terms and Privacy Policy shown to the
 * visitor go with it, and the server records when. UTM/landing-page attribution is attached here (not part
 * of WaitlistInput itself, so the form's own fields/shape never change).
 *
 * An Idempotency-Key is generated once per call and reused across the one
 * retry below, so a transient failure followed by a retry can't create two
 * lead rows for the same submission.
 */
export async function submitWaitlistRequest(
  input: WaitlistInput
): Promise<WaitlistSubmissionResult> {
  const idempotencyKey = crypto.randomUUID();
  const body = {
    ...input,
    termsVersion,
    privacyVersion,
    landingPage: window.location.pathname,
    utm: getUtmParams(),
  };

  const attempt = () =>
    fetch("/api/waitlist", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Idempotency-Key": idempotencyKey,
      },
      body: JSON.stringify(body),
    });

  // Idempotency-Key is reused unchanged across the retry below (never
  // regenerated), so a retried request after a lost response is
  // recognized server-side as the same logical submission.
  let response: Response;
  try {
    response = await attempt();
    // Never retry a permanent client error (4xx), and never retry at
    // all if the server set Retry-After — that's our own backend
    // explicitly saying "I'm fail-closed on KV right now, don't pile
    // on" (see functions/api/waitlist.ts), not an ordinary blip.
    if (!response.ok && response.status >= 500 && !hasRetryAfter(response)) {
      await delay(backoffDelayMs(0, RETRY_BASE_DELAY_MS, RETRY_MAX_DELAY_MS));
      response = await attempt();
    }
  } catch {
    try {
      await delay(backoffDelayMs(0, RETRY_BASE_DELAY_MS, RETRY_MAX_DELAY_MS));
      response = await attempt();
    } catch {
      throw new WaitlistSubmissionError(
        "We couldn't reach the server. Check your connection and try again.",
        "network"
      );
    }
  }

  if (!response.ok) {
    const message = await response
      .json()
      .then((data: { error?: string }) => data.error)
      .catch(() => undefined);
    throw new WaitlistSubmissionError(
      message ?? "Something went wrong. Please try again.",
      "server"
    );
  }

  const successBody = await response
    .json()
    .then((data: { duplicate?: boolean; message?: string }) => data)
    .catch(() => ({}) as { duplicate?: boolean; message?: string });

  return {
    duplicate: successBody.duplicate === true,
    message: successBody.message,
  };
}

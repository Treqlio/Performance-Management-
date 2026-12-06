import type { WaitlistInput } from "@/validations/waitlist";
import { getUtmParams } from "@/utils/utm-persistence";

export class WaitlistSubmissionError extends Error {}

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
 * tab server-side. UTM/landing-page attribution is attached here (not part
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

  let response: Response;
  try {
    response = await attempt();
    if (!response.ok && response.status >= 500) {
      response = await attempt();
    }
  } catch {
    try {
      response = await attempt();
    } catch {
      throw new WaitlistSubmissionError(
        "We couldn't reach the server. Check your connection and try again."
      );
    }
  }

  if (!response.ok) {
    const message = await response
      .json()
      .then((data: { error?: string }) => data.error)
      .catch(() => undefined);
    throw new WaitlistSubmissionError(
      message ?? "Something went wrong. Please try again."
    );
  }

  const successBody = await response
    .json()
    .then((data: { duplicate?: boolean; message?: string }) => data)
    .catch(() => ({}) as { duplicate?: boolean; message?: string });

  return { duplicate: successBody.duplicate === true, message: successBody.message };
}

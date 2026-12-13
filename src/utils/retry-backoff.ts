/**
 * Full-jitter exponential backoff: a random delay between 0 and
 * min(maxMs, baseMs * 2^attempt). Full jitter (not just +/- a percent)
 * is deliberate — it spreads out concurrent retries from many
 * independent visitors/batches instead of having them all retry in
 * lockstep at the same moments, which is what actually causes retry
 * amplification against a struggling backend.
 *
 * `attempt` is 0-based: 0 is the delay before the FIRST retry (i.e.
 * after the initial attempt has already failed once).
 */
export function backoffDelayMs(attempt: number, baseMs: number, maxMs: number): number {
  const ceiling = Math.min(maxMs, baseMs * 2 ** attempt);
  return Math.random() * ceiling;
}

export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * True if the response carries a Retry-After header — our backend only
 * sets this on a deliberate fail-closed response (KV-backed rate
 * limiting unavailable), as opposed to an ordinary transient 5xx. When
 * present, callers should stop retrying immediately rather than
 * applying their normal backoff — the server has explicitly said it's
 * degraded, and retrying into that is what causes amplification.
 */
export function hasRetryAfter(response: Response): boolean {
  return response.headers.get("Retry-After") !== null;
}

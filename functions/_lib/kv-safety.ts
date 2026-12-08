import type { Env } from "./env";

/**
 * Best-effort classification of a caught KV error as the documented
 * daily-write-quota-exceeded case vs. anything else (network blip,
 * internal KV error, etc.). This is for LOGGING/diagnostics only —
 * callers must treat ANY caught KV error the same way for control
 * flow (their own fail-open/fail-closed policy), never only the ones
 * that happen to match this message text. If Cloudflare ever changes
 * the wording, an unrecognized error still goes through the same
 * catch/handle path, just logged as "quotaExceeded=false".
 */
export function isKvQuotaExceeded(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /limit exceeded/i.test(message);
}

/**
 * Logs enough to diagnose a KV failure without ever including the
 * value being read/written, or any request-identifying detail (IP,
 * username, email, token). `keyPrefix` must be a caller-supplied safe
 * category (e.g. "login-attempts:ip"), never the full key — see
 * safeKeyPrefix() in rate-limit.ts for the convention this follows.
 *
 * This is the minimal incident-hotfix version: it logs to the
 * platform's own console only. The full Operational Log (Sheets-based,
 * KV-independent persistence of these events) is a separate, already
 * implemented but not-yet-approved Phase 2/3 change — out of scope for
 * this hotfix by explicit instruction. Swapping it in later only means
 * adding a call here; no caller of logKvFailure needs to change.
 */
export async function logKvFailure(
  _env: Env,
  operation: string,
  keyPrefix: string,
  error: unknown
): Promise<void> {
  const quotaExceeded = isKvQuotaExceeded(error);
  const message = error instanceof Error ? error.message : String(error);
  console.error(`KV failure [${operation}] key=${keyPrefix} quotaExceeded=${quotaExceeded}: ${message}`);
}

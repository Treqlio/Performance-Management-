import type { Env } from "./env";

/**
 * Best-effort classification of a caught D1 error as a write/read quota
 * exhaustion case vs. anything else. For LOGGING/diagnostics only —
 * callers must treat ANY caught D1 error the same way for control flow
 * (their own fail-open/fail-closed policy), never only the ones that
 * happen to match this text. The exact wording D1 uses for a quota error
 * is unverified against a real/low-quota instance as of this writing;
 * an unrecognized error still goes through the same catch/handle path,
 * just logged as "quotaExceeded=false" — this never gates behavior.
 */
export function isD1QuotaExceeded(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /limit exceeded|quota exceeded|too many/i.test(message);
}

/**
 * Logs enough to diagnose a D1 failure without ever including the value
 * being read/written, or any request-identifying detail (IP, username,
 * email, token). `keyPrefix` must be a caller-supplied safe category
 * (e.g. "login-attempts:ip"), never the full key.
 */
export async function logD1Failure(
  _env: Env,
  operation: string,
  keyPrefix: string,
  error: unknown
): Promise<void> {
  const quotaExceeded = isD1QuotaExceeded(error);
  const message = error instanceof Error ? error.message : String(error);
  console.error(`D1 failure [${operation}] key=${keyPrefix} quotaExceeded=${quotaExceeded}: ${message}`);
}

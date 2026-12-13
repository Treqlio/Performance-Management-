import type { Env } from "./env";
import { getDb, nowMs } from "./db";
import { isD1QuotaExceeded, logD1Failure } from "./d1-safety";

interface RateLimitOptions {
  /** Max requests allowed within the window. */
  limit: number;
  /** Window length in seconds. */
  windowSeconds: number;
}

export type RateLimitOutcome =
  | { status: "allowed" }
  | { status: "limited" }
  /** D1 itself failed, not a normal rate-limit rejection. quotaExceeded
   * is a best-effort classification for logging/response purposes only —
   * callers must handle `true` and `false` identically for control flow
   * (see _lib/d1-safety.ts). */
  | { status: "unavailable"; quotaExceeded: boolean };

const ALLOWED: RateLimitOutcome = { status: "allowed" };
const LIMITED: RateLimitOutcome = { status: "limited" };

/** Logs only a safe category (e.g. "login-attempts:user"), never the
 * full key, which may embed an IP, username, or other identifier. */
function safeKeyPrefix(key: string): string {
  return key.split(":").slice(0, 2).join(":");
}

/**
 * A single atomic UPSERT fixed-window counter in D1 — unlike KV's
 * get-then-put (which had a non-atomic window where concurrent requests
 * right at the boundary could slip through), this is one statement that
 * SQLite executes atomically, so that race no longer exists.
 *
 * Returns "unavailable" — rather than throwing — if the underlying D1
 * call fails for ANY reason. Callers decide their own fail-open/
 * fail-closed policy based on this outcome; the failure is never
 * silently swallowed, and it is never treated differently depending on
 * whether it happened to match the known quota-exceeded error text (see
 * _lib/d1-safety.ts — that classification is for logging only).
 */
export async function checkRateLimit(
  env: Env,
  key: string,
  { limit, windowSeconds }: RateLimitOptions
): Promise<RateLimitOutcome> {
  const now = nowMs();

  try {
    const result = await getDb(env)
      .prepare(
        `INSERT INTO rate_limit_counters (key, count, window_started_at, window_seconds)
         VALUES (?1, 1, ?2, ?3)
         ON CONFLICT(key) DO UPDATE SET
           count = CASE
             WHEN ?2 - rate_limit_counters.window_started_at >= rate_limit_counters.window_seconds * 1000
             THEN 1
             ELSE rate_limit_counters.count + 1
           END,
           window_started_at = CASE
             WHEN ?2 - rate_limit_counters.window_started_at >= rate_limit_counters.window_seconds * 1000
             THEN ?2
             ELSE rate_limit_counters.window_started_at
           END,
           window_seconds = ?3
         RETURNING count`
      )
      .bind(key, now, windowSeconds)
      .first<{ count: number }>();

    const count = result?.count ?? 1;
    return count > limit ? LIMITED : ALLOWED;
  } catch (error) {
    await logD1Failure(env, "rate-limit:upsert", safeKeyPrefix(key), error);
    return { status: "unavailable", quotaExceeded: isD1QuotaExceeded(error) };
  }
}

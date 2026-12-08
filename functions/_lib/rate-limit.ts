import type { Env } from "./env";
import { isKvQuotaExceeded, logKvFailure } from "./kv-safety";

interface RateLimitOptions {
  /** Max requests allowed within the window. */
  limit: number;
  /** Window length in seconds. */
  windowSeconds: number;
}

export type RateLimitOutcome =
  | { status: "allowed" }
  | { status: "limited" }
  /** The KV store itself failed, not a normal rate-limit rejection.
   * quotaExceeded is a best-effort classification for logging/response
   * purposes only — callers must handle `true` and `false` identically
   * for control flow (see _lib/kv-safety.ts). */
  | { status: "unavailable"; quotaExceeded: boolean };

const ALLOWED: RateLimitOutcome = { status: "allowed" };
const LIMITED: RateLimitOutcome = { status: "limited" };

/** Logs only a safe category (e.g. "login-attempts:user"), never the
 * full key, which may embed an IP, username, or other identifier. */
function safeKeyPrefix(key: string): string {
  return key.split(":").slice(0, 2).join(":");
}

/**
 * A basic fixed-window counter in KV. Not atomic (KV has no increment
 * primitive) so a handful of concurrent requests right at the boundary can
 * slip through — acceptable for "basic rate limiting / spam protection" on
 * a pre-launch marketing site, not meant to withstand a determined attacker.
 *
 * Returns "unavailable" — rather than throwing — if the underlying KV
 * get/put call fails for ANY reason (daily write-quota exhaustion or
 * otherwise). Callers decide their own fail-open/fail-closed policy
 * based on this outcome; the failure is never silently swallowed, and
 * it is never treated differently depending on whether it happened to
 * match the known quota-exceeded error text (see _lib/kv-safety.ts —
 * that classification is for logging only).
 */
export async function checkRateLimit(
  env: Env,
  key: string,
  { limit, windowSeconds }: RateLimitOptions
): Promise<RateLimitOutcome> {
  let current: string | null;
  try {
    current = await env.APP_KV.get(key);
  } catch (error) {
    await logKvFailure(env, "rate-limit:get", safeKeyPrefix(key), error);
    return { status: "unavailable", quotaExceeded: isKvQuotaExceeded(error) };
  }

  const count = current ? Number.parseInt(current, 10) : 0;
  if (count >= limit) return LIMITED;

  try {
    await env.APP_KV.put(key, String(count + 1), { expirationTtl: windowSeconds });
  } catch (error) {
    await logKvFailure(env, "rate-limit:put", safeKeyPrefix(key), error);
    return { status: "unavailable", quotaExceeded: isKvQuotaExceeded(error) };
  }

  return ALLOWED;
}

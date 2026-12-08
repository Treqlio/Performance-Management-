import type { Env } from "./env";
import { logKvFailure } from "./kv-safety";

/**
 * Stores an arbitrary small JSON response under `key` for later replay.
 * Fails OPEN by design: every current caller (waitlist idempotency,
 * dashboard/public-stats/config caches) treats caching as a pure
 * optimization, never a security or correctness control, so a KV
 * failure here is logged and swallowed rather than propagated — the
 * caller's own fresh computation or registration flow still completes.
 */
export async function cacheResponseBody(
  env: Env,
  key: string,
  body: unknown,
  ttlSeconds: number
): Promise<void> {
  try {
    await env.APP_KV.put(key, JSON.stringify(body), { expirationTtl: ttlSeconds });
  } catch (error) {
    await logKvFailure(env, "cache:put", key.split(":").slice(0, 2).join(":"), error);
  }
}

/** Fails OPEN the same way: a GET failure (or a corrupted stored value)
 * is treated identically to a cache miss — the caller falls through to
 * computing fresh data, never to stale or broken data. */
export async function getCachedResponseBody<T>(
  env: Env,
  key: string
): Promise<T | null> {
  let raw: string | null;
  try {
    raw = await env.APP_KV.get(key);
  } catch (error) {
    await logKvFailure(env, "cache:get", key.split(":").slice(0, 2).join(":"), error);
    return null;
  }
  if (!raw) return null;

  try {
    return JSON.parse(raw) as T;
  } catch (error) {
    await logKvFailure(env, "cache:parse", key.split(":").slice(0, 2).join(":"), error);
    return null;
  }
}

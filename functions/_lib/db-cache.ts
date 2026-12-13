import type { Env } from "./env";
import { getDb, nowMs } from "./db";
import { logD1Failure } from "./d1-safety";

/**
 * Stores an arbitrary small JSON response under `key` for later replay.
 * Fails OPEN by design: every current caller (waitlist idempotency,
 * dashboard caches) treats caching as a pure optimization, never a
 * security or correctness control, so a D1 failure here is logged and
 * swallowed rather than propagated — the caller's own fresh computation
 * or registration flow still completes.
 */
export async function cacheResponseBody(
  env: Env,
  key: string,
  body: unknown,
  ttlSeconds: number
): Promise<void> {
  try {
    const expiresAt = nowMs() + ttlSeconds * 1000;
    await getDb(env)
      .prepare(
        `INSERT INTO response_cache (key, body, expires_at)
         VALUES (?1, ?2, ?3)
         ON CONFLICT(key) DO UPDATE SET body = ?2, expires_at = ?3`
      )
      .bind(key, JSON.stringify(body), expiresAt)
      .run();
  } catch (error) {
    await logD1Failure(env, "cache:put", key.split(":").slice(0, 2).join(":"), error);
  }
}

/** Fails OPEN the same way: a read failure (or a corrupted/expired
 * stored value) is treated identically to a cache miss — the caller
 * falls through to computing fresh data, never to stale or broken data. */
export async function getCachedResponseBody<T>(
  env: Env,
  key: string
): Promise<T | null> {
  let row: { body: string; expires_at: number } | null;
  try {
    row = await getDb(env)
      .prepare(`SELECT body, expires_at FROM response_cache WHERE key = ?1`)
      .bind(key)
      .first<{ body: string; expires_at: number }>();
  } catch (error) {
    await logD1Failure(env, "cache:get", key.split(":").slice(0, 2).join(":"), error);
    return null;
  }
  if (!row) return null;
  if (row.expires_at < nowMs()) return null;

  try {
    return JSON.parse(row.body) as T;
  } catch (error) {
    await logD1Failure(env, "cache:parse", key.split(":").slice(0, 2).join(":"), error);
    return null;
  }
}

/** Best-effort invalidation — used by dashboard/refresh.ts. A failure
 * here only means viewers may see a stale cached value for up to its
 * own TTL; it never affects the caller's own fresh response. */
export async function deleteCachedResponseBody(env: Env, key: string): Promise<void> {
  try {
    await getDb(env).prepare(`DELETE FROM response_cache WHERE key = ?1`).bind(key).run();
  } catch (error) {
    await logD1Failure(env, "cache:delete", key.split(":").slice(0, 2).join(":"), error);
  }
}

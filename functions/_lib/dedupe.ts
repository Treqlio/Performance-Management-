import type { Env } from "./env";

/**
 * Returns true if `key` has already been marked within the last `ttlSeconds`
 * (the caller should skip processing), and marks it as seen either way.
 * Used for event-id and waitlist idempotency-key dedupe.
 */
export async function hasSeenAndMark(
  env: Env,
  key: string,
  ttlSeconds: number
): Promise<boolean> {
  const existing = await env.APP_KV.get(key);
  if (existing !== null) return true;

  await env.APP_KV.put(key, "1", { expirationTtl: ttlSeconds });
  return false;
}

/** Stores an arbitrary small JSON response under `key` for later replay. */
export async function cacheResponseBody(
  env: Env,
  key: string,
  body: unknown,
  ttlSeconds: number
): Promise<void> {
  await env.APP_KV.put(key, JSON.stringify(body), { expirationTtl: ttlSeconds });
}

export async function getCachedResponseBody<T>(
  env: Env,
  key: string
): Promise<T | null> {
  const raw = await env.APP_KV.get(key);
  return raw ? (JSON.parse(raw) as T) : null;
}

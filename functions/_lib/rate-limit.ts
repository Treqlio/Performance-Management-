import type { Env } from "./env";

interface RateLimitOptions {
  /** Max requests allowed within the window. */
  limit: number;
  /** Window length in seconds. */
  windowSeconds: number;
}

/**
 * A basic fixed-window counter in KV. Not atomic (KV has no increment
 * primitive) so a handful of concurrent requests right at the boundary can
 * slip through — acceptable for "basic rate limiting / spam protection" on
 * a pre-launch marketing site, not meant to withstand a determined attacker.
 * Returns true if the request should be ALLOWED.
 */
export async function checkRateLimit(
  env: Env,
  key: string,
  { limit, windowSeconds }: RateLimitOptions
): Promise<boolean> {
  const current = await env.APP_KV.get(key);
  const count = current ? Number.parseInt(current, 10) : 0;

  if (count >= limit) return false;

  await env.APP_KV.put(key, String(count + 1), { expirationTtl: windowSeconds });
  return true;
}

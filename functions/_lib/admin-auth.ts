import type { Env } from "./env";
import { checkRateLimit, type RateLimitOutcome } from "./db-rate-limit";
import { createSession, destroySession, verifySession, type SessionRecord } from "./db-sessions";

export const SESSION_TTL_SECONDS = 8 * 60 * 60; // 8 hours
export const SESSION_COOKIE_NAME = "treqlio_admin_session";

export { createSession, destroySession, verifySession, type SessionRecord };

function fromBase64(value: string): Uint8Array {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function timingSafeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

// Cloudflare Workers' crypto.subtle.deriveBits rejects PBKDF2 calls above
// 100,000 iterations (throws NotSupportedError) — this is a hard platform
// ceiling, not a tunable choice. scripts/hash-admin-password.mjs must never
// generate a hash above this; keep the two values in sync by hand.
const MAX_PBKDF2_ITERATIONS = 100_000;

async function derivePbkdf2(
  password: string,
  salt: Uint8Array,
  iterations: number
): Promise<Uint8Array> {
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"]
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations, hash: "SHA-256" },
    keyMaterial,
    256
  );
  return new Uint8Array(bits);
}

/**
 * Stored format: "pbkdf2$<iterations>$<saltBase64>$<hashBase64>" — produced
 * offline by scripts/hash-admin-password.mjs and set via
 * `wrangler pages secret put ADMIN_PASSWORD_HASH`. There is no endpoint
 * that creates or changes this; it only ever comes from that script.
 */
export async function verifyPassword(
  password: string,
  storedHash: string
): Promise<boolean> {
  const parts = storedHash.split("$");
  if (parts.length !== 4 || parts[0] !== "pbkdf2") return false;

  const iterations = Number.parseInt(parts[1], 10);
  if (!Number.isFinite(iterations) || iterations <= 0) return false;

  if (iterations > MAX_PBKDF2_ITERATIONS) {
    // This hash was generated with more iterations than this runtime can
    // ever derive (see MAX_PBKDF2_ITERATIONS above) — no password will
    // ever verify against it here. Fail as invalid-credentials instead of
    // letting deriveBits throw and crash the request with a 500. Fixing
    // this requires regenerating ADMIN_PASSWORD_HASH via
    // scripts/hash-admin-password.mjs (now capped at 100,000) and setting
    // it with `wrangler pages secret put ADMIN_PASSWORD_HASH` — never
    // automatically, since that needs the real admin password.
    console.error(
      `ADMIN_PASSWORD_HASH uses ${iterations} PBKDF2 iterations, exceeding the ${MAX_PBKDF2_ITERATIONS} this runtime supports. Regenerate it with scripts/hash-admin-password.mjs.`
    );
    return false;
  }

  const salt = fromBase64(parts[2]);
  const expected = fromBase64(parts[3]);
  const actual = await derivePbkdf2(password, salt, iterations);

  return timingSafeEqual(actual, expected);
}

export function readSessionCookie(request: Request): string | null {
  const header = request.headers.get("Cookie");
  if (!header) return null;
  const match = header
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${SESSION_COOKIE_NAME}=`));
  return match ? match.slice(SESSION_COOKIE_NAME.length + 1) : null;
}

export function sessionCookieHeader(token: string): string {
  return `${SESSION_COOKIE_NAME}=${token}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=${SESSION_TTL_SECONDS}`;
}

export function clearSessionCookieHeader(): string {
  return `${SESSION_COOKIE_NAME}=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0`;
}

/**
 * Caps login attempts per-IP and per-username independently (defends
 * against both a single attacker and distributed credential stuffing).
 * Fails CLOSED: if either check can't be performed ("unavailable" —
 * the D1 store itself is the thing that failed, not a normal rate
 * limit), the overall result is "unavailable" and the caller must
 * refuse the login attempt without ever checking the password.
 *
 * Short-circuits on the IP check alone being "limited" or
 * "unavailable" — this IP is already being refused either way, so the
 * username counter doesn't need to be touched for it. This does not
 * weaken the username-based protection: a distributed attack (many
 * IPs, one username) is caught because each of those IPs reaches this
 * point under its OWN (not-yet-limited) IP check, so the username
 * counter still accumulates across them exactly as before.
 */
export async function checkLoginRateLimit(
  env: Env,
  ip: string,
  username: string
): Promise<RateLimitOutcome> {
  const ipResult = await checkRateLimit(env, `login-attempts:ip:${ip}`, {
    limit: 10,
    windowSeconds: 15 * 60,
  });
  if (ipResult.status !== "allowed") return ipResult;

  return checkRateLimit(env, `login-attempts:user:${username}`, {
    limit: 10,
    windowSeconds: 15 * 60,
  });
}

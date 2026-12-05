import type { Env } from "./env";
import { checkRateLimit } from "./rate-limit";

const SESSION_TTL_SECONDS = 8 * 60 * 60; // 8 hours
export const SESSION_COOKIE_NAME = "treqlio_admin_session";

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

  const salt = fromBase64(parts[2]);
  const expected = fromBase64(parts[3]);
  const actual = await derivePbkdf2(password, salt, iterations);

  return timingSafeEqual(actual, expected);
}

interface SessionRecord {
  username: string;
  createdAt: number;
  expiresAt: number;
}

export async function createSession(env: Env, username: string): Promise<string> {
  const token = crypto.randomUUID() + crypto.randomUUID();
  const now = Date.now();
  const record: SessionRecord = {
    username,
    createdAt: now,
    expiresAt: now + SESSION_TTL_SECONDS * 1000,
  };
  await env.APP_KV.put(`session:${token}`, JSON.stringify(record), {
    expirationTtl: SESSION_TTL_SECONDS,
  });
  return token;
}

export async function verifySession(
  env: Env,
  token: string | null
): Promise<SessionRecord | null> {
  if (!token) return null;
  const raw = await env.APP_KV.get(`session:${token}`);
  if (!raw) return null;
  const record = JSON.parse(raw) as SessionRecord;
  if (record.expiresAt < Date.now()) return null;
  return record;
}

export async function destroySession(env: Env, token: string): Promise<void> {
  await env.APP_KV.delete(`session:${token}`);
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

/** Caps login attempts per-IP and per-username independently (defends
 * against both a single attacker and distributed credential stuffing). */
export async function checkLoginRateLimit(
  env: Env,
  ip: string,
  username: string
): Promise<boolean> {
  const ipOk = await checkRateLimit(env, `login-attempts:ip:${ip}`, {
    limit: 10,
    windowSeconds: 15 * 60,
  });
  const userOk = await checkRateLimit(env, `login-attempts:user:${username}`, {
    limit: 10,
    windowSeconds: 15 * 60,
  });
  return ipOk && userOk;
}

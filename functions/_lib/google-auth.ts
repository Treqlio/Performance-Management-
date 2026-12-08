import type { Env } from "./env";

const TOKEN_KV_KEY = "google:access_token";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const SCOPE = "https://www.googleapis.com/auth/spreadsheets";

function base64UrlEncode(bytes: ArrayBuffer | Uint8Array): string {
  const buffer = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let binary = "";
  for (const byte of buffer) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlEncodeJson(value: unknown): string {
  return base64UrlEncode(new TextEncoder().encode(JSON.stringify(value)));
}

function pemToPkcs8(pem: string): ArrayBuffer {
  // GOOGLE_PRIVATE_KEY arrives with literal "\n" sequences (from .dev.vars /
  // `wrangler secret put`), not real newlines — normalize before stripping
  // the PEM header/footer.
  const normalized = pem.replace(/\\n/g, "\n");
  const base64 = normalized
    .replace(/-----BEGIN PRIVATE KEY-----/, "")
    .replace(/-----END PRIVATE KEY-----/, "")
    .replace(/\s+/g, "");
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer;
}

async function signAssertion(env: Env): Promise<string> {
  const header = { alg: "RS256", typ: "JWT" };
  const nowSeconds = Math.floor(Date.now() / 1000);
  const claims = {
    iss: env.GOOGLE_CLIENT_EMAIL,
    scope: SCOPE,
    aud: TOKEN_URL,
    iat: nowSeconds,
    exp: nowSeconds + 3600,
  };
  const unsigned = `${base64UrlEncodeJson(header)}.${base64UrlEncodeJson(claims)}`;

  const key = await crypto.subtle.importKey(
    "pkcs8",
    pemToPkcs8(env.GOOGLE_PRIVATE_KEY),
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signature = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    key,
    new TextEncoder().encode(unsigned)
  );

  return `${unsigned}.${base64UrlEncode(signature)}`;
}

interface CachedToken {
  accessToken: string;
  expiresAt: number;
}

/**
 * Always performs a fresh JWT-sign + token exchange — no KV read or
 * write at all. Exported specifically so callers that must not depend
 * on KV (currently only _lib/operational-log.ts, which exists to
 * record KV failures and would be circular if it used the cached path
 * below) can still get a valid Sheets API token. Ordinary Sheets access
 * should keep using getGoogleAccessToken, not this — this skips the
 * cache entirely, so calling it on every request would be wasteful.
 *
 * Kept in this incident hotfix even though nothing in the hotfix's own
 * active code path calls it: _lib/operational-log.ts (an excluded,
 * untouched Phase 2/3 file left exactly as the user's uncommitted work
 * had it) still imports this export, and removing it would break that
 * file's compilation even though its content wasn't modified.
 */
export async function fetchFreshGoogleAccessToken(env: Env): Promise<string> {
  const assertion = await signAssertion(env);
  const response = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
  });

  if (!response.ok) {
    throw new Error(
      `Google token exchange failed (${response.status}): ${await response.text()}`
    );
  }

  const body = (await response.json()) as { access_token: string; expires_in: number };
  return body.access_token;
}

/**
 * Narrows `unknown` (whatever KV.get + JSON.parse happened to produce) to
 * a genuinely usable CachedToken. A `JSON.parse` that merely succeeds
 * doesn't guarantee the shape — e.g. corrupted/partial KV data, or a
 * stray value some other code path wrote under this key — so this is
 * checked explicitly rather than trusted via a type assertion. Anything
 * that fails this check is treated exactly like a cache miss.
 */
function isValidCachedToken(value: unknown): value is CachedToken {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as CachedToken).accessToken === "string" &&
    (value as CachedToken).accessToken.length > 0 &&
    typeof (value as CachedToken).expiresAt === "number" &&
    Number.isFinite((value as CachedToken).expiresAt)
  );
}

/**
 * Returns a bearer token for the Sheets API, reusing a cached one from KV
 * when it still has enough life left so most requests don't pay for a
 * fresh JWT sign + token exchange.
 *
 * KV is treated as a pure optimization here, never a requirement: if
 * reading the cache fails (KV unavailable, daily quota exhausted, or a
 * corrupted stored value), this proceeds exactly as if there were no
 * cache at all — it never aborts, and it never reuses a value it
 * couldn't fully validate. If writing the freshly obtained token back
 * to the cache then also fails, that failure is swallowed (logged,
 * never the token itself) and the token — which is already valid and
 * already in hand — is still returned. Only a genuine Google
 * authentication/token-exchange failure (bad credentials, network
 * failure, non-OK response) is left to propagate unchanged; nothing
 * here catches or rewrites that error.
 */
export async function getGoogleAccessToken(env: Env): Promise<string> {
  let cached: CachedToken | null = null;
  try {
    const cachedRaw = await env.APP_KV.get(TOKEN_KV_KEY);
    if (cachedRaw) {
      const parsed = JSON.parse(cachedRaw);
      if (isValidCachedToken(parsed)) cached = parsed;
      // else: malformed/corrupted cache data — treated as a cache miss,
      // never used as a fallback. No error is thrown for this case; it's
      // handled identically to "nothing was cached".
    }
  } catch (error) {
    console.error(
      "Google access-token cache read failed, fetching a fresh token instead: " +
        (error instanceof Error ? error.message : String(error))
    );
  }
  if (cached && cached.expiresAt > Date.now() + 60_000) {
    return cached.accessToken;
  }

  // Everything below is the real Google authentication path. Its errors
  // are never caught here — they propagate to the caller unchanged.
  const assertion = await signAssertion(env);
  const response = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
  });

  if (!response.ok) {
    throw new Error(
      `Google token exchange failed (${response.status}): ${await response.text()}`
    );
  }

  const body = (await response.json()) as { access_token: string; expires_in: number };
  const expiresAt = Date.now() + body.expires_in * 1000;

  try {
    await env.APP_KV.put(
      TOKEN_KV_KEY,
      JSON.stringify({ accessToken: body.access_token, expiresAt } satisfies CachedToken),
      { expirationTtl: Math.max(body.expires_in - 60, 60) }
    );
  } catch (error) {
    // Caching is an optimization, not a requirement for authentication —
    // a successfully obtained token is still valid and usable even if KV
    // can't store it for next time. Never log the token itself.
    console.error(
      "Google access-token cache write failed (token already obtained and still returned): " +
        (error instanceof Error ? error.message : String(error))
    );
  }

  return body.access_token;
}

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
 * Returns a bearer token for the Sheets API, reusing a cached one from KV
 * when it still has enough life left so most requests don't pay for a
 * fresh JWT sign + token exchange.
 */
export async function getGoogleAccessToken(env: Env): Promise<string> {
  const cachedRaw = await env.APP_KV.get(TOKEN_KV_KEY);
  if (cachedRaw) {
    const cached = JSON.parse(cachedRaw) as CachedToken;
    if (cached.expiresAt > Date.now() + 60_000) return cached.accessToken;
  }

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

  await env.APP_KV.put(
    TOKEN_KV_KEY,
    JSON.stringify({ accessToken: body.access_token, expiresAt } satisfies CachedToken),
    { expirationTtl: Math.max(body.expires_in - 60, 60) }
  );

  return body.access_token;
}

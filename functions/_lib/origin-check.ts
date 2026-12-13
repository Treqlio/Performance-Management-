/**
 * Defense-in-depth for state-changing admin endpoints, on top of (not
 * instead of) the session cookie's existing SameSite=Strict attribute,
 * which is already the primary, currently-effective CSRF defense (it
 * stops the browser from attaching the cookie to any cross-site
 * request at all, in every current evergreen browser). This only adds
 * a rejection path for an Origin header that is PRESENT and WRONG.
 *
 * Exact-match allowlist only — never a wildcard, never "accept
 * whatever Origin was sent":
 *  - Production: the single literal origin the site is actually served
 *    from (confirmed via the canonical <link> tags in every HTML entry
 *    point and the live DNS/MX records checked earlier in this
 *    project — all non-www).
 *  - Preview deployments: matched by the FIXED hostname suffix
 *    Cloudflare itself assigns to THIS Pages project
 *    ("performance-management-2h0.pages.dev", confirmed via
 *    `wrangler pages deployment list`) — not a general *.pages.dev
 *    wildcard, which would also accept any other Cloudflare customer's
 *    Pages project. An attacker cannot register their own subdomain
 *    under this specific project's suffix.
 *  - Local dev: only ever allowed when the incoming REQUEST itself also
 *    arrived at localhost/127.0.0.1 — so this relaxed rule can never
 *    apply to a request actually reaching the real deployed site.
 */

const PRODUCTION_ORIGIN = "https://treqlio.com";
const PREVIEW_HOSTNAME_SUFFIX = ".performance-management-2h0.pages.dev";

function isLocalDevRequest(request: Request): boolean {
  try {
    const host = new URL(request.url).hostname;
    return host === "localhost" || host === "127.0.0.1";
  } catch {
    return false;
  }
}

function isAllowedOrigin(origin: string, request: Request): boolean {
  if (origin === PRODUCTION_ORIGIN) return true;

  let originUrl: URL;
  try {
    originUrl = new URL(origin);
  } catch {
    return false;
  }

  if (originUrl.protocol === "https:" && originUrl.hostname.endsWith(PREVIEW_HOSTNAME_SUFFIX)) {
    return true;
  }

  if (
    isLocalDevRequest(request) &&
    originUrl.protocol === "http:" &&
    (originUrl.hostname === "localhost" || originUrl.hostname === "127.0.0.1")
  ) {
    return true;
  }

  return false;
}

/**
 * True if the request's Origin header (when present) matches one of
 * the allowed environments above. An ABSENT Origin header is allowed
 * through — some legitimate same-site requests omit it (this varies by
 * browser/request type), and SameSite=Strict is doing the real
 * protective work regardless of whether this header happens to be
 * present; this function only ever adds a rejection for a header that
 * IS present and does NOT match.
 */
export function hasValidOrigin(request: Request): boolean {
  const origin = request.headers.get("Origin");
  if (!origin) return true;
  return isAllowedOrigin(origin, request);
}

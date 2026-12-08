import type { Env } from "../../_lib/env";
import { errorResponse, jsonResponse } from "../../_lib/json";
import { loginSchema } from "../../_lib/validation";
import { getRequestIp } from "../../_lib/identity";
import {
  checkLoginRateLimit,
  createSession,
  sessionCookieHeader,
  verifyPassword,
} from "../../_lib/admin-auth";

// Excluded by path in functions/api/admin/_middleware.ts (it issues a
// session, so it can't require one first). There is no registration
// endpoint anywhere: ADMIN_USERNAME/ADMIN_PASSWORD_HASH are the only
// credentials that will ever exist, set via `wrangler pages secret put`
// from scripts/hash-admin-password.mjs's output.
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const ip = getRequestIp(request);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("Invalid request body.", 400);
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) return errorResponse("Invalid credentials.", 400);

  const { username, password } = parsed.data;

  const rateLimitResult = await checkLoginRateLimit(env, ip, username);
  if (rateLimitResult.status === "limited") {
    return errorResponse("Too many attempts. Try again later.", 429);
  }
  if (rateLimitResult.status === "unavailable") {
    // Fail CLOSED — brute-force protection could not be verified, so the
    // password is never checked and no session is ever created here.
    return errorResponse(
      "Login is temporarily unavailable. Please try again shortly.",
      503,
      { retryAfterSeconds: 60, quotaExhausted: rateLimitResult.quotaExceeded }
    );
  }

  const isValidUsername = username === env.ADMIN_USERNAME;
  const isValidPassword = await verifyPassword(password, env.ADMIN_PASSWORD_HASH);

  if (!isValidUsername || !isValidPassword) {
    return errorResponse("Invalid credentials.", 401);
  }

  const token = await createSession(env, username);
  if (!token) {
    // The session could not be durably recorded — do not claim success
    // or set a cookie for a session that doesn't really exist.
    return errorResponse(
      "Login is temporarily unavailable. Please try again shortly.",
      503,
      { retryAfterSeconds: 60 }
    );
  }

  return jsonResponse(
    { ok: true },
    { headers: { "Set-Cookie": sessionCookieHeader(token) } }
  );
};

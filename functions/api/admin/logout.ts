import type { Env } from "../../_lib/env";
import { jsonResponse } from "../../_lib/json";
import { clearSessionCookieHeader, destroySession, readSessionCookie } from "../../_lib/admin-auth";

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const token = readSessionCookie(request);
  if (token) await destroySession(env, token);

  return jsonResponse(
    { ok: true },
    { headers: { "Set-Cookie": clearSessionCookieHeader() } }
  );
};

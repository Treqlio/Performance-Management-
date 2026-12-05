import type { Env } from "../../_lib/env";
import { jsonResponse } from "../../_lib/json";
import { readSessionCookie, verifySession } from "../../_lib/admin-auth";

// Not behind _middleware.ts's hard 401 — the dashboard shell calls this to
// find out WHETHER it's authenticated (so it can redirect itself), so it
// needs to receive `{authenticated: false}` rather than a blanket 401.
export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const token = readSessionCookie(request);
  const session = await verifySession(env, token);

  if (!session) return jsonResponse({ authenticated: false });
  return jsonResponse({ authenticated: true, username: session.username });
};

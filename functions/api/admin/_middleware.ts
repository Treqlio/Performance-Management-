import type { Env } from "../../_lib/env";
import { errorResponse } from "../../_lib/json";
import { readSessionCookie, verifySession } from "../../_lib/admin-auth";

// A Pages Functions `_middleware.ts` applies to every route in its own
// directory too, not just subdirectories — so login/logout/session (which
// must each be reachable without an existing session, and manage their own
// auth logic directly) are excluded by path here. Everything else under
// /api/admin/* (dashboard data, leads, config) is gated, independently of
// admin/_middleware.ts — defense in depth, so an API consumer that never
// loaded the dashboard page still can't call these.
const PUBLIC_PATHS = ["/api/admin/login", "/api/admin/logout", "/api/admin/session"];

export const onRequest: PagesFunction<Env> = async (context) => {
  const { pathname } = new URL(context.request.url);
  if (PUBLIC_PATHS.includes(pathname)) return context.next();

  const token = readSessionCookie(context.request);
  const session = await verifySession(context.env, token);
  if (!session) return errorResponse("Unauthorized", 401);

  context.data.admin = { username: session.username };
  return context.next();
};

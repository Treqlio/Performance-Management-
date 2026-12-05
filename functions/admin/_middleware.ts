import type { Env } from "../_lib/env";
import { readSessionCookie, verifySession } from "../_lib/admin-auth";

// Gates the admin PAGE itself — runs ahead of Pages serving the static
// admin/index.html bundle, so an unauthenticated visitor never even
// receives the dashboard's JS, not just a page that happens to redirect
// client-side. /admin/login/ is excluded or no one could reach the login
// page at all.
export const onRequest: PagesFunction<Env> = async (context) => {
  const url = new URL(context.request.url);
  if (url.pathname.startsWith("/admin/login")) {
    return context.next();
  }

  const token = readSessionCookie(context.request);
  const session = await verifySession(context.env, token);
  if (!session) {
    return Response.redirect(new URL("/admin/login/", url).toString(), 302);
  }

  return context.next();
};

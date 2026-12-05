import type { Env } from "./_lib/env";
import { errorResponse } from "./_lib/json";

// Runs ahead of every function in functions/**. Any route that throws
// (a bad env var, an unexpected Sheets API shape, etc.) still gets a JSON
// error response instead of Cloudflare's default HTML error page — the
// marketing site itself never depends on this, only /api/* and /admin/*.
export const onRequest: PagesFunction<Env> = async (context) => {
  try {
    return await context.next();
  } catch (error) {
    console.error("Unhandled error in Pages Function", error);
    return errorResponse("Internal error", 500);
  }
};

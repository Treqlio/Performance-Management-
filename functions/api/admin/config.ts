import type { Env } from "../../_lib/env";
import { errorResponse, jsonResponse } from "../../_lib/json";
import { adminConfigSchema } from "../../_lib/validation";
import { readConfig, writeConfig } from "../../_lib/db-config";
import { hasValidOrigin } from "../../_lib/origin-check";

// Reads D1 directly on every request — no caching layer, per the
// explicit requirement to avoid introducing another mandatory external
// cache for configuration.
export const onRequestGet: PagesFunction<Env> = async ({ env }) => {
  const config = await readConfig(env);
  return jsonResponse(config);
};

export const onRequestPatch: PagesFunction<Env> = async ({ request, env }) => {
  // Defense-in-depth on top of SameSite=Strict (see _lib/origin-check.ts).
  if (!hasValidOrigin(request)) {
    return errorResponse("Invalid request origin.", 403);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("Invalid request body.", 400);
  }

  const parsed = adminConfigSchema.safeParse(body);
  if (!parsed.success) return errorResponse("Invalid configuration values.", 400);

  try {
    await writeConfig(env, parsed.data);
  } catch (error) {
    console.error("config write failed", error);
    return errorResponse("Unable to reach the database. Try again.", 502);
  }

  const config = await readConfig(env);
  return jsonResponse(config);
};

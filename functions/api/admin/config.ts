import type { Env } from "../../_lib/env";
import { errorResponse, jsonResponse } from "../../_lib/json";
import { adminConfigSchema } from "../../_lib/validation";
import { readConfig, writeConfig } from "../../_lib/config";

const CACHE_KEY = "config:snapshot";

export const onRequestGet: PagesFunction<Env> = async ({ env }) => {
  const cached = await env.APP_KV.get(CACHE_KEY);
  if (cached) return jsonResponse(JSON.parse(cached));

  const config = await readConfig(env);
  await env.APP_KV.put(CACHE_KEY, JSON.stringify(config), { expirationTtl: 120 });
  return jsonResponse(config);
};

export const onRequestPatch: PagesFunction<Env> = async ({ request, env }) => {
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
    return errorResponse("Unable to reach Google Sheets. Try again.", 502);
  }

  await env.APP_KV.delete(CACHE_KEY);
  const config = await readConfig(env);
  return jsonResponse(config);
};

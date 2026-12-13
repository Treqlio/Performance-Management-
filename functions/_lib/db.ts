import type { Env } from "./env";

export function getDb(env: Env): D1Database {
  return env.DB;
}

export function nowMs(): number {
  return Date.now();
}

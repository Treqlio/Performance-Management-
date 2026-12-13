import type { Env } from "./env";
import { getDb, nowMs } from "./db";
import { logD1Failure } from "./d1-safety";

const SESSION_TTL_SECONDS = 8 * 60 * 60; // 8 hours

export interface SessionRecord {
  username: string;
  createdAt: number;
  expiresAt: number;
}

/** Returns null (rather than throwing) if the session can't be durably
 * recorded — callers must treat that as "login did not complete" and
 * never set a session cookie or report success in that case. */
export async function createSession(env: Env, username: string): Promise<string | null> {
  const token = crypto.randomUUID() + crypto.randomUUID();
  const now = nowMs();
  const expiresAt = now + SESSION_TTL_SECONDS * 1000;

  try {
    await getDb(env)
      .prepare(
        `INSERT INTO admin_sessions (token, username, created_at, expires_at) VALUES (?1, ?2, ?3, ?4)`
      )
      .bind(token, username, now, expiresAt)
      .run();
  } catch (error) {
    await logD1Failure(env, "session:insert", "session", error);
    return null;
  }
  return token;
}

/** Fails CLOSED: any D1 error, or an expired record, is treated
 * identically to "no valid session" — never as "assume authenticated". */
export async function verifySession(
  env: Env,
  token: string | null
): Promise<SessionRecord | null> {
  if (!token) return null;

  let row: { username: string; created_at: number; expires_at: number } | null;
  try {
    row = await getDb(env)
      .prepare(`SELECT username, created_at, expires_at FROM admin_sessions WHERE token = ?1`)
      .bind(token)
      .first<{ username: string; created_at: number; expires_at: number }>();
  } catch (error) {
    await logD1Failure(env, "session:select", "session", error);
    return null;
  }
  if (!row) return null;
  if (row.expires_at < nowMs()) return null;

  return { username: row.username, createdAt: row.created_at, expiresAt: row.expires_at };
}

/** Best-effort: if the delete itself fails, the cookie is still cleared
 * client-side by the caller regardless, so the browser forgets the
 * session either way; the D1 row simply becomes an expired, never-again-
 * valid record until it's eventually reaped. */
export async function destroySession(env: Env, token: string): Promise<void> {
  try {
    await getDb(env).prepare(`DELETE FROM admin_sessions WHERE token = ?1`).bind(token).run();
  } catch (error) {
    await logD1Failure(env, "session:delete", "session", error);
  }
}

import type { Env } from "./env";

/** Must match the daily entry in wrangler.toml's [triggers] crons. */
export const RETENTION_CRON = "30 21 * * *";

/**
 * Deletes what the Privacy Policy ("How long we keep information" in
 * src/content/legal.ts) says we stop keeping. Change both together.
 *
 * - Rate-limit counters hold IP addresses (and admin usernames) in `key`.
 *   The 90 days run from the start of the address's latest window.
 * - `date_key` is a date in IST, so the cutoff is too (UTC + 330 minutes).
 *
 * Registrations aren't deleted here. A failure is thrown on purpose: the
 * run then shows as failed in Cloudflare, and the next day's run catches up.
 */
export const DELETE_OLD_IP_COUNTERS = `DELETE FROM rate_limit_counters
WHERE window_started_at < unixepoch('now', '-90 days') * 1000`;

export const DELETE_OLD_EVENTS = `DELETE FROM events
WHERE date_key < date('now', '+330 minutes', '-14 months')`;

export async function deleteExpiredRecords(env: Env): Promise<void> {
  const [counters, events] = await env.DB.batch([
    env.DB.prepare(DELETE_OLD_IP_COUNTERS),
    env.DB.prepare(DELETE_OLD_EVENTS),
  ]);
  console.log(
    `retention: deleted ${counters.meta.changes} rate-limit counters, ${events.meta.changes} events`
  );
}

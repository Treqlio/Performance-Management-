import type { Env, LeadSyncMessage } from "./env";
import { sendRegistrationToAppsScript, type RegistrationPayload } from "./apps-script-client";
import { deleteExpiredRecords, RETENTION_CRON } from "./retention";

const MAX_SYNC_ATTEMPTS = 5;
const SWEEP_BATCH_SIZE = 50;

interface LeadRow {
  id: string;
  submitted_at_ist: string;
  name: string;
  email: string;
  role: string;
  company: string;
  company_size: string;
  current_method: string;
  biggest_challenge: string;
  landing_page: string;
  utm_source: string;
  utm_medium: string;
  utm_campaign: string;
  sync_status: string;
  sync_attempts: number;
}

function toPayload(row: LeadRow): RegistrationPayload {
  return {
    leadId: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    company: row.company,
    companySize: row.company_size,
    currentMethod: row.current_method,
    biggestChallenge: row.biggest_challenge,
    landingPage: row.landing_page,
    utmSource: row.utm_source,
    utmMedium: row.utm_medium,
    utmCampaign: row.utm_campaign,
    submittedAtIst: row.submitted_at_ist,
  };
}

/**
 * Delivers one lead to the existing Apps Script Web App (Sheets write +
 * both registration emails — unchanged). Idempotent: a lead already
 * 'synced' or already exhausted ('failed') is skipped, so a duplicate
 * queue message or an overlapping sweep can never re-trigger Apps
 * Script's duplicate-registration emails for the same lead twice.
 * Apps Script's own (leadId, email) duplicate check is still a second,
 * independent backstop against that regardless.
 */
async function syncOneLead(env: Env, leadId: string): Promise<void> {
  const row = await env.DB.prepare(
    `SELECT id, submitted_at_ist, name, email, role, company, company_size,
            current_method, biggest_challenge, landing_page, utm_source,
            utm_medium, utm_campaign, sync_status, sync_attempts
     FROM leads WHERE id = ?1`
  )
    .bind(leadId)
    .first<LeadRow>();

  if (!row) {
    console.error(`syncOneLead: lead ${leadId} not found`);
    return;
  }
  if (row.sync_status === "synced" || row.sync_status === "failed") return;

  try {
    await sendRegistrationToAppsScript(env, toPayload(row));
    await env.DB.prepare(
      `UPDATE leads SET sync_status = 'synced', last_synced_at = ?1, last_sync_error = NULL WHERE id = ?2`
    )
      .bind(Date.now(), leadId)
      .run();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const nextAttempts = row.sync_attempts + 1;
    const nextStatus = nextAttempts >= MAX_SYNC_ATTEMPTS ? "failed" : "pending";
    console.error(`syncOneLead: delivery failed for ${leadId} (attempt ${nextAttempts}): ${message}`);
    await env.DB.prepare(
      `UPDATE leads SET sync_status = ?1, sync_attempts = ?2, last_sync_error = ?3 WHERE id = ?4`
    )
      .bind(nextStatus, nextAttempts, message.slice(0, 500), leadId)
      .run();
  }
}

async function sweepPendingLeads(env: Env): Promise<void> {
  const result = await env.DB.prepare(
    `SELECT id FROM leads WHERE sync_status = 'pending' ORDER BY created_at ASC LIMIT ?1`
  )
    .bind(SWEEP_BATCH_SIZE)
    .all<{ id: string }>();

  for (const { id } of result.results) {
    await syncOneLead(env, id);
  }
}

async function cleanupExpiredCache(env: Env): Promise<void> {
  try {
    await env.DB.prepare(`DELETE FROM response_cache WHERE expires_at < ?1`).bind(Date.now()).run();
  } catch (error) {
    console.error("cleanupExpiredCache failed", error);
  }
}

export default {
  async queue(batch: MessageBatch<LeadSyncMessage>, env: Env): Promise<void> {
    for (const message of batch.messages) {
      try {
        await syncOneLead(env, message.body.leadId);
      } catch (error) {
        // syncOneLead itself never throws (delivery failures are caught
        // and recorded in D1) — this only catches something going wrong
        // with the D1 read/write around it. Still ack: the lead stays
        // sync_status='pending' either way, so the next cron sweep
        // (every 5 minutes) picks it back up rather than relying on the
        // queue's own retry for a problem the queue can't fix either.
        console.error(`queue handler: unexpected error syncing ${message.body.leadId}`, error);
      } finally {
        message.ack();
      }
    }
  },

  async scheduled(event: ScheduledEvent, env: Env): Promise<void> {
    if (event.cron === RETENTION_CRON) return deleteExpiredRecords(env);
    await sweepPendingLeads(env);
    await cleanupExpiredCache(env);
  },
};

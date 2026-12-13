-- D1 becomes the source of truth for registrations. Mirrors the 14
-- "Early Access Leads" Sheets columns exactly, plus outbox-sync tracking
-- columns used by the companion sync worker (workers/sync-worker) to
-- deliver each row to the existing Apps Script Web App (Google Sheets +
-- email sending), which is unchanged.
CREATE TABLE leads (
  id TEXT PRIMARY KEY,
  submitted_at_ist TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  email_normalized TEXT NOT NULL,
  role TEXT NOT NULL,
  company TEXT NOT NULL,
  company_size TEXT NOT NULL,
  current_method TEXT NOT NULL,
  biggest_challenge TEXT NOT NULL,
  landing_page TEXT NOT NULL DEFAULT '',
  utm_source TEXT NOT NULL DEFAULT '',
  utm_medium TEXT NOT NULL DEFAULT '',
  utm_campaign TEXT NOT NULL DEFAULT '',
  lead_status TEXT NOT NULL DEFAULT 'New',
  sync_status TEXT NOT NULL DEFAULT 'pending' CHECK (sync_status IN ('pending', 'synced', 'failed')),
  sync_attempts INTEGER NOT NULL DEFAULT 0,
  last_synced_at INTEGER,
  last_sync_error TEXT,
  UNIQUE (email_normalized)
);

CREATE INDEX idx_leads_submitted_at ON leads (submitted_at_ist);
CREATE INDEX idx_leads_sync_status ON leads (sync_status, created_at);

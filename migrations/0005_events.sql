-- D1 becomes the sole store for website events. Mirrors all 24 original
-- "Website Events" Sheets columns for full parity. event_id is UNIQUE so
-- a retried ingestion batch is deduped atomically at write time via
-- INSERT OR IGNORE (functions/_lib/db-events.ts), replacing the previous
-- read-time JS dedup in functions/_lib/aggregate.ts.
CREATE TABLE events (
  event_id TEXT PRIMARY KEY,
  event_name TEXT NOT NULL,
  event_timestamp_ist TEXT NOT NULL,
  date_key TEXT NOT NULL,
  visitor_id TEXT NOT NULL,
  session_id TEXT NOT NULL,
  page_url TEXT NOT NULL,
  page_title TEXT NOT NULL DEFAULT '',
  referrer_url TEXT NOT NULL DEFAULT '',
  device_category TEXT NOT NULL DEFAULT '',
  browser TEXT NOT NULL DEFAULT '',
  operating_system TEXT NOT NULL DEFAULT '',
  country TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT '',
  utm_source TEXT NOT NULL DEFAULT '',
  utm_medium TEXT NOT NULL DEFAULT '',
  utm_campaign TEXT NOT NULL DEFAULT '',
  utm_term TEXT NOT NULL DEFAULT '',
  utm_content TEXT NOT NULL DEFAULT '',
  click_text TEXT NOT NULL DEFAULT '',
  click_id TEXT NOT NULL DEFAULT '',
  click_classes TEXT NOT NULL DEFAULT '',
  scroll_percentage TEXT NOT NULL DEFAULT '',
  additional_properties TEXT NOT NULL DEFAULT '',
  is_synthetic INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX idx_events_date_key ON events (date_key);
CREATE INDEX idx_events_date_visitor ON events (date_key, visitor_id);

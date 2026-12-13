-- Ports the "Daily Summary" Sheets tab's 16-column shape. Upserted via a
-- single INSERT ... ON CONFLICT(date_key) DO UPDATE statement
-- (functions/_lib/db-daily-summary.ts), replacing the previous
-- find-row-then-update-or-append Sheets logic.
CREATE TABLE daily_summary (
  date_key TEXT PRIMARY KEY,
  total_visitors INTEGER NOT NULL,
  unique_visitors INTEGER NOT NULL,
  total_sessions INTEGER NOT NULL,
  page_views INTEGER NOT NULL,
  cta_clicks INTEGER NOT NULL,
  product_demo_clicks INTEGER NOT NULL,
  form_starts INTEGER NOT NULL,
  successful_form_submissions INTEGER NOT NULL,
  form_errors INTEGER NOT NULL,
  conversion_rate REAL NOT NULL,
  organic_traffic INTEGER NOT NULL,
  direct_traffic INTEGER NOT NULL,
  referral_traffic INTEGER NOT NULL,
  paid_traffic INTEGER NOT NULL,
  other_traffic INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

-- Generalized cache for waitlist idempotency replay and dashboard-section
-- caching only. public-stats/config read admin_config/leads directly on
-- every request with no cache layer (see functions/_lib/db-config.ts).
CREATE TABLE response_cache (
  key TEXT PRIMARY KEY,
  body TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);

CREATE INDEX idx_response_cache_expires_at ON response_cache (expires_at);

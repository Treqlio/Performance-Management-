-- Persistent application configuration. Read directly on every request
-- with no caching layer (functions/_lib/db-config.ts), per the explicit
-- requirement to avoid introducing another mandatory external cache.
CREATE TABLE admin_config (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

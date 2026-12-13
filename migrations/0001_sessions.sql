-- Admin sessions. Replaces KV's `session:<token>` keys (functions/_lib/admin-auth.ts).
CREATE TABLE admin_sessions (
  token TEXT PRIMARY KEY,
  username TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);

CREATE INDEX idx_admin_sessions_expires_at ON admin_sessions (expires_at);

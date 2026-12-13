-- One generalized fixed-window counter table for every rate-limit caller
-- (login-attempts:ip/user, ratelimit:events, ratelimit:waitlist). Replaces
-- KV's non-atomic get-then-put counters (functions/_lib/rate-limit.ts).
CREATE TABLE rate_limit_counters (
  key TEXT PRIMARY KEY,
  count INTEGER NOT NULL DEFAULT 0,
  window_started_at INTEGER NOT NULL,
  window_seconds INTEGER NOT NULL
);

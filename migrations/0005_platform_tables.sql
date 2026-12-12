-- Platform tables the measurement kit and the Studio inbox read, plus the
-- Worker's own rate-limit and webhook-dedupe stores.
CREATE TABLE IF NOT EXISTS shipsite_contact_messages (
  id TEXT PRIMARY KEY,
  path TEXT NOT NULL,
  payload TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS shipsite_events (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  path TEXT NOT NULL,
  props TEXT NOT NULL,
  occurred_at TEXT NOT NULL,
  sid TEXT
);

CREATE INDEX IF NOT EXISTS shipsite_events_name_idx ON shipsite_events(name, occurred_at);

-- Fixed-window rate limiting (backend contract per-route limits).
CREATE TABLE IF NOT EXISTS rate_limits (
  bucket TEXT PRIMARY KEY,
  window_start INTEGER NOT NULL,
  count INTEGER NOT NULL DEFAULT 0
);

-- Webhook and Worker-event idempotency (order_id + event is deduped here so
-- a replayed webhook never double-counts a purchase).
CREATE TABLE IF NOT EXISTS event_dedupe (
  key TEXT PRIMARY KEY,
  created_at TEXT NOT NULL
);

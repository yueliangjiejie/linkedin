-- Cloud rewrite input/output (paid lane only). Kept 7 days, then deleted by
-- the Worker's cron ([triggers] in wrangler.toml); only the buyer's own
-- session can read them back through /api/auth/me-adjacent surfaces.
CREATE TABLE IF NOT EXISTS generations (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  mode TEXT NOT NULL,
  task TEXT NOT NULL,
  section TEXT NOT NULL DEFAULT '',
  input_text TEXT NOT NULL,
  output_text TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS generations_created_idx ON generations(created_at);

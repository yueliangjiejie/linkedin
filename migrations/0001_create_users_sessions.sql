-- Users and sessions for the site's own Google sign-in (backend contract
-- data_stores). Free scoring never touches any of this: a visitor who only
-- scores and rewrites on-device has no row here.
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  google_sub TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL,
  tier TEXT NOT NULL DEFAULT 'free',
  provider_customer_id TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  expires_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions(user_id);

-- One-time OAuth state values (CSRF); created by /api/auth/google/start,
-- deleted on use, and swept when older than an hour at lookup time.
CREATE TABLE IF NOT EXISTS oauth_states (
  state TEXT PRIMARY KEY,
  created_at TEXT NOT NULL
);

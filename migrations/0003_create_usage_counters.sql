-- Monthly usage counters at the two levels the backend contract names.
-- visitor_key = '' rows hold the signed-in account's monthly allowance;
-- user_id = '' rows are reserved for anonymous visitor counters (the free
-- lane runs in the browser and never creates them today). Rolling 2 months.
CREATE TABLE IF NOT EXISTS usage_counters (
  visitor_key TEXT NOT NULL DEFAULT '',
  user_id TEXT NOT NULL DEFAULT '',
  period TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (visitor_key, user_id, period)
);

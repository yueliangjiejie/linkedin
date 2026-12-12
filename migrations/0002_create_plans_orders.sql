-- Tier entitlements the pricing contract fixes. /api/pay/plan reads this
-- table; the numbers here are the ones every page and the checkout charge.
CREATE TABLE IF NOT EXISTS plans (
  tier TEXT NOT NULL,
  billing_period TEXT NOT NULL,
  generation_allowance INTEGER NOT NULL,
  seats INTEGER NOT NULL DEFAULT 1,
  price_usd REAL NOT NULL,
  PRIMARY KEY (tier, billing_period)
);

INSERT INTO plans (tier, billing_period, generation_allowance, seats, price_usd) VALUES
  ('free', 'monthly', 0, 1, 0),
  ('pro', 'monthly', 200, 1, 9),
  ('pro', 'annual', 200, 1, 90),
  ('team', 'monthly', 600, 3, 29),
  ('team', 'annual', 600, 3, 290)
ON CONFLICT(tier, billing_period) DO UPDATE SET
  generation_allowance = excluded.generation_allowance,
  seats = excluded.seats,
  price_usd = excluded.price_usd;

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  tier TEXT NOT NULL,
  billing_period TEXT NOT NULL,
  status TEXT NOT NULL,
  provider_order_id TEXT UNIQUE,
  provider_session_id TEXT,
  provider_customer_id TEXT,
  provider_subscription_id TEXT,
  provider_payment_id TEXT,
  amount_usd REAL,
  currency TEXT,
  kept_back TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS orders_user_idx ON orders(user_id);

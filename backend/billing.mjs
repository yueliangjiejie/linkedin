// Tier entitlements and the buyer's current state, read from the plans and
// orders tables the migrations seed. The pricing contract's numbers are the
// single source of truth; the constants below are only the fallback that
// keeps the routes' declared shapes when the table is missing.

export const TIER_IDS = ["free", "pro", "team"];
export const TIER_ALLOWANCE = { free: 0, pro: 200, team: 600 };
export const TIER_SEATS = { free: 1, pro: 1, team: 3 };
export const TIER_PRICE = { free: 0, pro: 9, team: 29 };
export const ANNUAL_PRICE = { pro: 90, team: 290 };

export async function planRows(env) {
  try {
    const { results } = await env.DB.prepare(
      "SELECT tier, billing_period, generation_allowance, seats, price_usd FROM plans"
    ).all();
    if (results && results.length) return results;
  } catch {
    // Fresh database mid-migration: fall back to the constants.
  }
  return null;
}

export async function allowanceFor(env, tier) {
  const rows = await planRows(env);
  if (rows) {
    const monthly = rows.find((row) => row.tier === tier && row.billing_period === "monthly");
    if (monthly) return monthly.generation_allowance;
  }
  return TIER_ALLOWANCE[tier] ?? 0;
}

// The buyer's active tier. A paid tier stays active until its bought period
// ends (a renewal webhook refreshes the order's created_at). Expiry only ends
// new access: generations already produced stay readable for their own
// 7-day window and nothing the buyer downloaded is touched.
export async function activeTier(env, user) {
  // Waffo review access expires independently of subscriptions and never creates an order.
  if (user?.userId && user.googleSub && user.sessionId?.startsWith("verified_") &&
      env.WAFFO_REVIEW_EMAIL && user.email?.toLowerCase() === env.WAFFO_REVIEW_EMAIL &&
      Date.parse(env.WAFFO_REVIEW_UNTIL) > Date.now()) {
    return { tier: "team", expiresAt: env.WAFFO_REVIEW_UNTIL };
  }
  if (!user || !user.userId || !user.tier || user.tier === "free") return { tier: "free", expiresAt: null };
  const row = await env.DB.prepare(
    `SELECT tier, billing_period, created_at FROM orders
     WHERE user_id = ?1 AND status = 'paid' ORDER BY created_at DESC LIMIT 1`
  ).bind(user.userId).first();
  if (!row) return { tier: "free", expiresAt: null };
  const days = row.billing_period === "annual" ? 371 : 32;
  const expiresAt = new Date(new Date(row.created_at).getTime() + days * 86400000).toISOString();
  if (Date.now() > new Date(expiresAt).getTime()) {
    await env.DB.prepare("UPDATE users SET tier = 'free' WHERE id = ?1").bind(user.userId).run();
    return { tier: "free", expiresAt };
  }
  return { tier: row.tier, expiresAt };
}

export function periodFor(date = new Date()) {
  return date.toISOString().slice(0, 7);
}

export async function monthlyUsed(env, userId) {
  const row = await env.DB.prepare(
    "SELECT count FROM usage_counters WHERE visitor_key = '' AND user_id = ?1 AND period = ?2"
  ).bind(userId, periodFor()).first();
  return row ? row.count : 0;
}

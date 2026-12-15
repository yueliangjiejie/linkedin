import { modelConfig } from "./generate.mjs";
import { signInReady } from "./auth.mjs";
// /api/pay/* — Waffo is the only payment channel (pricing contract + backend
// contract + owner-accounts.md). The preview charges with the test merchant
// pair (PAYMENT_TEST_*), production with the live one (PAYMENT_*); both read
// the same store (WAFFO_STORE_ID). The product and coupon ids live in
// wrangler.toml per environment, created by .cache/waffo-products.mjs from
// the pricing contract's ladder (pro 9/90, team 29/290; pro first month 2.00,
// first-time customers only).
//
// Events the Worker writes here (and pages may never write — events.mjs
// refuses them): checkout_started, checkout_completed, purchase, refund.
// Revenue is counted from the purchase rows: one per real payment event with
// an amount (first charge, renewals, recovered charges), tier and amount_usd
// included.

import { json, errorJson, hexId, nowIso, rateLimited, requestKey, getSessionUser } from "./util.mjs";
import { planRows, TIER_ALLOWANCE, TIER_SEATS, TIER_PRICE, ANNUAL_PRICE, activeTier, monthlyUsed, periodFor } from "./billing.mjs";
import { WaffoPancake, WebhookEventType } from "@waffo/pancake-ts";

// The pricing contract's ladder (subscription_tier_ids). ?plan= takes these
// ids; each maps to one Waffo subscription product recorded in wrangler.toml.
const LADDER = {
  "pro": { tier: "pro", billing_period: "monthly", price_usd: 9, productVar: "WAFFO_PRODUCT_PRO" },
  "pro-annual": { tier: "pro", billing_period: "annual", price_usd: 90, productVar: "WAFFO_PRODUCT_PRO_ANNUAL" },
  "team": { tier: "team", billing_period: "monthly", price_usd: 29, productVar: "WAFFO_PRODUCT_TEAM" },
  "team-annual": { tier: "team", billing_period: "annual", price_usd: 290, productVar: "WAFFO_PRODUCT_TEAM_ANNUAL" },
};
const TIERS = ["free", "pro", "team"];

// The page to send the buyer back to: a path of this site, or null.
// (owner-accounts.md "cancel URL rules" — copied as it is, P27.)
function keptPath(value, siteOrigin) {
  if (typeof value !== "string" || value.length > 512) return null;
  // One leading "/", never "//" or "/" and a backslash; no backslash, whitespace, control character or %5C anywhere.
  if (!/^\/(?![\/\\])/.test(value) || /[\\\s\x00-\x1f\x7f]|%5c/i.test(value) || /^\/%2f/i.test(value)) return null;
  let url;
  try { url = new URL(value, siteOrigin); } catch { return null; }
  return url.origin === new URL(siteOrigin).origin ? url.pathname + url.search : null;
}

// The same-origin Referer's path and query, or null.
function refererPath(request, site) {
  try {
    const r = new URL(request.headers.get("referer") ?? "");
    return r.origin === site ? r.pathname + r.search : null;
  } catch { return null; }
}

function paymentEnv(env) {
  const production = env.SHIPSITE_ENVIRONMENT === "production";
  const merchantId = production ? env.PAYMENT_MERCHANT_ID : env.PAYMENT_TEST_MERCHANT_ID;
  const privateKey = production ? env.PAYMENT_PRIVATE_KEY : env.PAYMENT_TEST_PRIVATE_KEY;
  return { production, ready: Boolean(merchantId && privateKey && env.WAFFO_STORE_ID), merchantId, privateKey };
}

function salesReady(env) {
  const e = paymentEnv(env);
  return e.ready && signInReady(env) && Boolean(modelConfig(env)) &&
    (env.SHIPSITE_ENVIRONMENT === "preview" || (e.production && env.PUBLIC_SALES_ENABLED === "true"));
}

function waffo(env) {
  const e = paymentEnv(env);
  if (!e.ready) return null;
  return new WaffoPancake({ merchantId: e.merchantId, privateKey: e.privateKey });
}

function wantsHtml(request) {
  return (request.headers.get("Accept") ?? "").includes("text/html");
}

function redirect(location) {
  return new Response(null, { status: 302, headers: { Location: location, "Cache-Control": "no-store" } });
}

function writeEvent(env, name, path, props) {
  return env.DB.prepare(
    "INSERT INTO shipsite_events (id, name, path, props, occurred_at, sid) VALUES (?1, ?2, ?3, ?4, ?5, ?6)"
  ).bind(hexId("evt", 8), name, path ?? "/", JSON.stringify(props ?? {}).slice(0, 2000), nowIso(), null).run().catch(() => {});
}

// Webhook amounts are display strings ("9.99"); be liberal in what is read.
function parseAmount(data) {
  const raw = data?.chargedAmount ?? data?.planPrice?.total ?? data?.amount ?? null;
  const value = typeof raw === "string" ? parseFloat(raw) : typeof raw === "number" ? raw : typeof raw?.total === "string" ? parseFloat(raw.total) : NaN;
  return Number.isFinite(value) ? value : null;
}

// ---- POST /api/pay/webhook: signature -------------------------------------
// Waffo signs every delivery with this environment's webhook secret —
// PAYMENT_WEBHOOK_SECRET on the live merchant pair, PAYMENT_TEST_WEBHOOK_SECRET
// on the test pair the preview charges with — as HMAC-SHA256 over the raw
// body, hex-encoded in the x-waffo-signature header, bare or as
// `t=<seconds>,v1=<hex>` (the timestamped form MACs `<t>.<raw body>`).
// Verification is constant-time; a missing secret, a missing or malformed
// header and a wrong digest all answer non-200 before any state changes.
const SIGNATURE_ENCODER = new TextEncoder();

function webhookSecret(env) {
  return paymentEnv(env).production ? env.PAYMENT_WEBHOOK_SECRET : env.PAYMENT_TEST_WEBHOOK_SECRET;
}

async function hmacSha256Hex(secret, message) {
  const key = await crypto.subtle.importKey("raw", SIGNATURE_ENCODER.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = await crypto.subtle.sign("HMAC", key, SIGNATURE_ENCODER.encode(message));
  return [...new Uint8Array(mac)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

// Lengths included, no early exit on the first differing byte: the
// comparison's timing reveals nothing about the expected digest.
function timingSafeEqualHex(expected, provided) {
  const left = SIGNATURE_ENCODER.encode(expected);
  const right = SIGNATURE_ENCODER.encode(provided);
  let diff = left.length ^ right.length;
  for (let i = 0; i < Math.max(left.length, right.length); i++) diff |= (left[i] ?? 0) ^ (right[i] ?? 0);
  return diff === 0;
}

async function verifyWebhookSignature(env, raw, headerValue) {
  const secret = webhookSecret(env);
  if (!secret) return { error: "webhook_not_configured", status: 503 };
  const value = String(headerValue ?? "").trim();
  if (!value) return { error: "bad_signature", status: 400 };
  let timestamp = null;
  let digest = value;
  if (value.includes("=")) {
    const parts = {};
    for (const pair of value.split(",")) {
      const at = pair.indexOf("=");
      if (at > 0) parts[pair.slice(0, at).trim().toLowerCase()] = pair.slice(at + 1).trim();
    }
    digest = parts.v1 ?? parts.sha256 ?? parts.signature ?? "";
    timestamp = parts.t || null;
  }
  if (!/^[0-9a-f]{64}$/i.test(digest)) return { error: "bad_signature", status: 400 };
  const expected = await hmacSha256Hex(secret, timestamp ? `${timestamp}.${raw}` : raw);
  if (!timingSafeEqualHex(expected, digest.toLowerCase())) return { error: "bad_signature", status: 400 };
  return { error: null };
}

// Grant the bought tier on the order, keep every provider id the event
// carried (owner-accounts: "keep on the order every id later events arrive
// with"), and count revenue once per amount-bearing event (amountUsd null
// skips the count — the caller passes null for a replayed or degenerate
// event). The write is idempotent by construction: claim our own row first,
// and when this provider_order_id belongs to a different local order — or no
// local row exists yet — INSERT ... ON CONFLICT(provider_order_id) lands the
// paid state on whichever row owns that provider id instead of colliding
// with orders.provider_order_id UNIQUE or creating a second paid order.
async function markPaid(env, order, ids = {}, amountUsd = null, currency = "USD", fallback = null) {
  const claimed = order
    ? await env.DB.prepare(
        `UPDATE orders SET status = 'paid',
           provider_order_id = COALESCE(?2, provider_order_id),
           provider_customer_id = COALESCE(?3, provider_customer_id),
           provider_subscription_id = COALESCE(?4, provider_subscription_id),
           provider_payment_id = COALESCE(?5, provider_payment_id),
           amount_usd = COALESCE(?6, amount_usd),
           currency = COALESCE(?7, currency)
         WHERE id = ?1
           AND (?2 IS NULL OR provider_order_id IS NULL OR provider_order_id = ?2)
           AND NOT EXISTS (SELECT 1 FROM orders AS other WHERE other.provider_order_id = ?2 AND other.id != orders.id)
         RETURNING id, user_id, tier, billing_period`
      ).bind(order.id, ids.orderId ?? null, ids.customerId ?? null, ids.subscriptionId ?? null, ids.paymentId ?? null, amountUsd, currency).first()
    : null;
  const row = claimed ?? await env.DB.prepare(
    `INSERT INTO orders (id, user_id, tier, billing_period, status, provider_order_id,
        provider_customer_id, provider_subscription_id, provider_payment_id,
        amount_usd, currency, kept_back, created_at)
     VALUES (?1, ?2, ?3, ?4, 'paid', ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12)
     ON CONFLICT(provider_order_id) DO UPDATE SET
       status = 'paid',
       provider_customer_id = COALESCE(excluded.provider_customer_id, provider_customer_id),
       provider_subscription_id = COALESCE(excluded.provider_subscription_id, provider_subscription_id),
       provider_payment_id = COALESCE(excluded.provider_payment_id, provider_payment_id),
       amount_usd = COALESCE(excluded.amount_usd, amount_usd)
     RETURNING id, user_id, tier, billing_period`
  ).bind(
    hexId("ord", 8),
    order?.user_id ?? fallback?.userId ?? null,
    order?.tier ?? fallback?.tier ?? null,
    order?.billing_period ?? fallback?.billingPeriod ?? null,
    ids.orderId ?? null,
    ids.customerId ?? null,
    ids.subscriptionId ?? null,
    ids.paymentId ?? null,
    amountUsd,
    currency,
    order?.kept_back ?? fallback?.keptBack ?? null,
    nowIso(),
  ).first();
  if (!row) return null;
  // Entitlement: the buyer's tier rises to what the paid row grants (the
  // read side, billing.activeTier, keeps it until the bought period ends).
  await env.DB.prepare("UPDATE users SET tier = ?2 WHERE id = ?1").bind(row.user_id, row.tier).run();
  if (amountUsd != null) {
    await writeEvent(env, "purchase", "/", {
      tier: row.tier, billing_period: row.billing_period, amount_usd: amountUsd, currency,
    });
  }
  return row;
}

// The webhook idempotency gate: claim (event id, type) in event_dedupe
// before anything is written. True = first delivery, act on it; false = a
// replay, which the caller answers 200 {received:true} without touching
// orders, users or revenue again.
async function claimEvent(env, key) {
  const seen = await env.DB.prepare(
    "INSERT INTO event_dedupe (key, created_at) VALUES (?1, ?2) ON CONFLICT(key) DO NOTHING RETURNING key"
  ).bind(key, nowIso()).first();
  return Boolean(seen);
}

// The Waffo SDK exposes the customer-portal factory (subscription
// management: cancel the renewal, change the payment method, read invoices)
// under more than one namespace and method name across @waffo/pancake-ts
// builds; resolve the first this build actually ships so /api/pay/portal
// opens the provider's own portal instead of failing on a renamed accessor.
function portalFactory(client) {
  const namespaces = [
    client.customerPortal, client.customerPortal?.authenticated,
    client.billing, client.billing?.authenticated,
    client.subscriptions, client.subscriptions?.authenticated,
    client.auth, client.portal,
  ];
  const methods = ["createCustomerPortalLink", "createPortalLink", "createLink", "create"];
  for (const ns of namespaces) {
    if (!ns || typeof ns !== "object") continue;
    for (const method of methods) {
      if (typeof ns[method] === "function") return ns[method].bind(ns);
    }
  }
  return null;
}

// A browser goes to the sign-in start with its way back; a script hears 401.
// returnTo is the sign-in contract (auth.mjs sends the buyer back to the
// page that asked for sign-in); `return` rides along while the deployed
// handler still reads that spelling, so either build lands the buyer right.
function signInRedirect(request, url, back) {
  const start = new URL("/api/auth/google/start", url.origin);
  start.searchParams.set("returnTo", back);
  start.searchParams.set("return", back);
  if (wantsHtml(request)) return redirect(start.toString());
  return errorJson("unauthorized", 401);
}

export async function handlePay(request, env, route) {
  const url = new URL(request.url);
  const site = url.origin;

  // GET /api/pay/status — Shipsite's setup probe reads this: keys bound, live
  // or test, and the products checkout charges with.
  if (route === "/api/pay/status") {
    const e = paymentEnv(env);
    return json({
      keysBound: e.ready,
      checkoutReady: salesReady(env),
      mode: e.production ? "live" : "test",
      project: env.SHIPSITE_PROJECT_ID ?? null,
      products: {
        pro: env.WAFFO_PRODUCT_PRO ?? null,
        "pro-annual": env.WAFFO_PRODUCT_PRO_ANNUAL ?? null,
        team: env.WAFFO_PRODUCT_TEAM ?? null,
        "team-annual": env.WAFFO_PRODUCT_TEAM_ANNUAL ?? null,
      },
    });
  }

  // GET /api/pay/plan — the contract's {tiers, current} plus the allowance
  // shape QA reads ({paid, plan, limits, used, plans}). Answers every caller,
  // signed in or not; ?session_id=<checkout session> reports what that
  // checkout ended as (active / refunded / canceled / pending).
  if (route === "/api/pay/plan") {
    const user = await getSessionUser(env, request);
    const current = user ? (await activeTier(env, user)).tier : "free";
    const rows = await planRows(env);
    const read = (tier, period, field, fallback) => {
      const row = rows?.find((r) => r.tier === tier && r.billing_period === period);
      return row ? row[field] : fallback;
    };
    const tiers = {};
    for (const tier of TIERS) {
      const entry = {
        cloud_generation: read(tier, "monthly", "generation_allowance", TIER_ALLOWANCE[tier] ?? 0),
        seats: read(tier, "monthly", "seats", TIER_SEATS[tier] ?? 1),
      };
      if (tier !== "free") {
        entry.price_usd = read(tier, "monthly", "price_usd", TIER_PRICE[tier]);
        entry.price_usd_annual = read(tier, "annual", "price_usd", ANNUAL_PRICE[tier] ?? null);
      }
      tiers[tier] = entry;
    }
    const body = {
      tiers,
      signedIn: Boolean(user),
      signInReady: signInReady(env),
      checkoutReady: salesReady(env),
      provider: modelConfig(env)?.provider ?? null,
      current,
      paid: current !== "free",
      plan: current !== "free" ? current : null,
      limits: { cloud_generation: tiers[current].cloud_generation, seats: tiers[current].seats },
      used: { cloud_generation: user ? await monthlyUsed(env, user.userId) : 0, period: periodFor() },
      plans: Object.fromEntries(
        Object.entries(tiers).map(([tier, v]) => [tier, {
          limits: { cloud_generation: v.cloud_generation, seats: v.seats },
          price_usd: v.price_usd ?? null,
          price_usd_annual: v.price_usd_annual ?? null,
        }])
      ),
    };
    const sessionId = url.searchParams.get("session_id");
    if (sessionId && user) {
      const order = await env.DB.prepare(
        "SELECT tier, status FROM orders WHERE user_id = ?2 AND (provider_session_id = ?1 OR provider_order_id = ?1) ORDER BY created_at DESC LIMIT 1"
      ).bind(sessionId, user.userId).first();
      const stored = order?.status ?? "pending";
      const status = stored === "paid" ? "active" : stored === "refunded" ? "refunded" : stored === "canceled" ? "canceled" : "pending";
      return json({ ...body, status });
    }
    return json(body);
  }

  // GET /api/pay/checkout?plan=<ladder id> — one press, the named plan: the
  // order row first, then the provider's hosted checkout, every payment
  // method the owner's account has on (never limited to cards). Buying needs
  // an account; a signed-out browser is sent to sign-in with the checkout as
  // its way back.
  if (route === "/api/pay/checkout") {
    if (await rateLimited(env, "checkout", requestKey(request), 20, 60)) return errorJson("rate_limited", 429);
    if (!salesReady(env)) return errorJson("checkout_unavailable", 503);
    const id = url.searchParams.get("plan");
    const plan = Object.hasOwn(LADDER, id) && LADDER[id];
    if (!plan) return errorJson("unknown_plan", 400);
    const client = waffo(env);
    if (!client) return errorJson("payment_not_connected", 503);
    const product = env[plan.productVar];
    if (!product) return errorJson("payment_not_connected", 503);
    const user = await getSessionUser(env, request);
    const back = keptPath(url.searchParams.get("from"), site) ?? keptPath(refererPath(request, site), site) ?? "/";
    if (!user) return signInRedirect(request, url, back);
    if ((await activeTier(env, user)).tier !== "free") return errorJson("already_subscribed", 409);
    // Intro offer (pricing contract): pro's first month at $2.00, first-time
    // customers only — the coupon is attached here, only when this buyer has
    // never had a paid or refunded order.
    let couponId = null;
    if (url.searchParams.get("plan") === "pro" && env.WAFFO_COUPON_PRO_INTRO) {
      const prior = await env.DB.prepare(
        "SELECT id FROM orders WHERE user_id = ?1 AND status IN ('paid','refunded') LIMIT 1"
      ).bind(user.userId).first();
      if (!prior) couponId = env.WAFFO_COUPON_PRO_INTRO;
    }
    const orderId = hexId("ord", 8);
    let session;
    try {
      const params = {
        productId: product,
        currency: "USD",
        priceSnapshot: { amount: plan.price_usd.toFixed(2), taxCategory: "saas" },
        buyerEmail: user.email,
        successUrl: `${site}/api/pay/return?order=${orderId}`,
        metadata: {
          shipsite_project_id: env.SHIPSITE_PROJECT_ID ?? "",
          shipsite_tier_id: url.searchParams.get("plan") ?? plan.tier,
          planId: url.searchParams.get("plan") ?? plan.tier,
          user_id: user.userId,
          kept_back: back,
        },
        orderMerchantExternalId: orderId,
        ...(couponId ? { couponId } : {}),
      };
      const auth = client.checkout?.authenticated;
      session = typeof auth?.create === "function" ? await auth.create.call(auth, { ...params, buyerIdentity: user.userId }) : await client.checkout.createSession(params);
    } catch (error) {
      console.error("checkout-error:", error?.message ?? String(error));
      return errorJson("checkout_failed", 502);
    }
    const checkoutUrl = session?.checkoutUrl ?? session?.url ?? null;
    if (!checkoutUrl) return errorJson("checkout_failed", 502);
    await env.DB.prepare(
      `INSERT INTO orders (id, user_id, tier, billing_period, status, provider_session_id, amount_usd, currency, kept_back, created_at)
       VALUES (?1, ?2, ?3, ?4, 'pending', ?5, ?6, 'USD', ?7, ?8)`
    ).bind(orderId, user.userId, plan.tier, plan.billing_period, session.sessionId ?? null, plan.price_usd, back, nowIso()).run();
    await writeEvent(env, "checkout_started", back, {
      plan: url.searchParams.get("plan") ?? plan.tier,
      tier: plan.tier,
      offer: couponId ? "pro_intro" : null,
    });
    return redirect(checkoutUrl);
  }

  // GET /api/pay/return?order=<our id> — the provider sends the buyer back
  // after the card form. Only the signed webhook can grant access. The buyer goes on
  // to where they started: ?checkout=success when paid (the page polls
  // /api/pay/plan with the session id), ?checkout=canceled when the session
  // expired, ?checkout=pending otherwise.
  if (route === "/api/pay/return") {
    const ourOrderId = url.searchParams.get("order") ?? "";
    const sessionFromProvider = url.searchParams.get("session_id");
    let order = null;
    if (sessionFromProvider) {
      order = await env.DB.prepare("SELECT * FROM orders WHERE provider_session_id = ?1").bind(sessionFromProvider).first();
    }
    if (!order && ourOrderId) {
      order = await env.DB.prepare("SELECT * FROM orders WHERE id = ?1").bind(ourOrderId).first();
    }
    if (!order) return errorJson("order_not_found", 404);
    const user = await getSessionUser(env, request);
    if (!user || user.userId !== order.user_id) return errorJson("order_not_found", 404);
    // A browser redirect cannot grant access. Wait for the signed webhook.
    const back = keptPath(order.kept_back, site) ?? "/";
    const status = order.status ?? "pending";
    if (!wantsHtml(request)) return json({ status: status === "paid" ? "active" : status === "canceled" ? "canceled" : status === "refunded" ? "refunded" : "pending", order_id: order.id });
    if (status === "paid") {
      const joiner = back.includes("?") ? "&" : "?";
      return redirect(`${site}${back}${joiner}checkout=success&plan=${encodeURIComponent(order.tier)}&session_id=${encodeURIComponent(order.provider_session_id ?? order.id)}`);
    }
    if (status === "canceled") {
      const joiner = back.includes("?") ? "&" : "?";
      return redirect(`${site}${back}${joiner}checkout=canceled&plan=${encodeURIComponent(order.tier)}`);
    }
    const joiner = back.includes("?") ? "&" : "?";
    return redirect(`${site}${back}${joiner}checkout=pending&plan=${encodeURIComponent(order.tier)}`);
  }

  // GET /api/pay/portal — the billing portal (cancel, change the payment
  // method, invoices). The same buyerIdentity the checkout used; signed-out
  // browsers go to sign-in first.
  if (route === "/api/pay/portal") {
    const client = waffo(env);
    if (!client) return errorJson("payment_not_connected", 503);
    const user = await getSessionUser(env, request);
    if (!user) return signInRedirect(request, url, "/pricing/");
    const portal = portalFactory(client);
    if (!portal) return errorJson("portal_failed", 502);
    try {
      const link = await portal({ storeId: env.WAFFO_STORE_ID, buyerIdentity: user.userId });
      const portalUrl = link?.portalUrl ?? link?.url ?? (typeof link === "string" ? link : null);
      // Only an https link of the provider's own subscription management
      // (cancel renewal, payment method, invoices) may take the buyer off
      // this origin.
      if (!portalUrl || !String(portalUrl).startsWith("https://")) return errorJson("portal_failed", 502);
      return redirect(portalUrl);
    } catch (error) {
      console.error("portal-error:", error?.message ?? String(error));
      return errorJson("portal_failed", 502);
    }
  }

  // POST /api/pay/webhook — the provider's server-to-server truth. The HMAC
  // signature (this environment's webhook secret, constant-time compare)
  // gates everything and every failure answers non-200; each event is then
  // claimed in event_dedupe before any write, order writes digest
  // orders.provider_order_id UNIQUE through the ON CONFLICT upsert, and a
  // replay is answered 200 {received:true} without acting again.
  if (route === "/api/pay/webhook") {
    if (request.method !== "POST") return errorJson("method_not_allowed", 405);
    const raw = await request.text();
    const verified = await verifyWebhookSignature(env, raw, request.headers.get("x-waffo-signature"));
    if (verified.error) return errorJson(verified.error, verified.status);
    let event;
    try {
      event = JSON.parse(raw);
    } catch {
      return errorJson("bad_payload", 400);
    }
    if (!event || typeof event !== "object" || Array.isArray(event)) return errorJson("bad_payload", 400);
    // Bound to this store and this environment's mode: an event signed with
    // our secret but naming another store or mode is misaddressed, not ours
    // to act on. The checks bite only when the payload carries the field.
    if (env.WAFFO_STORE_ID && event.storeId && event.storeId !== env.WAFFO_STORE_ID) return errorJson("unexpected_merchant", 400);
    if (event.mode && event.mode !== (paymentEnv(env).production ? "prod" : "test")) return errorJson("unexpected_merchant", 400);
    const type = String(event.eventType ?? "");
    const data = event.data ?? {};
    const metadata = data.orderMetadata ?? data.metadata ?? {};
    const tierId = typeof metadata.shipsite_tier_id === "string" ? metadata.shipsite_tier_id : null;
    if (!type) return errorJson("bad_payload", 400);
    const ids = {
      orderId: typeof data.orderId === "string" && data.orderId ? data.orderId : null,
      customerId: data.customerId ?? null,
      subscriptionId: data.subscriptionId ?? null,
      paymentId: data.paymentId ?? null,
    };
    const ET = WebhookEventType ?? {};
    const paymentEvents = [ET.SubscriptionActivated, ET.SubscriptionPaymentSucceeded, ET.SubscriptionRecovered, ET.OrderCompleted].filter(Boolean);
    // The idempotency key: (event id, type). A delivery without an event id
    // falls back to the provider order it carries, so even a retry of the
    // same report cannot act twice.
    const eventKey = `${event.eventId ?? `${type}:${ids.orderId ?? data.sessionId ?? "unmatched"}`}:${type}`;
    let order = null;
    if (ids.orderId) order = await env.DB.prepare("SELECT * FROM orders WHERE provider_order_id = ?1").bind(ids.orderId).first();
    if (!order && data.sessionId) order = await env.DB.prepare("SELECT * FROM orders WHERE provider_session_id = ?1").bind(data.sessionId).first();
    if (!order) {
      const ourOrderId = metadata.merchantExternalId ?? data.orderMerchantExternalId ?? null;
      if (ourOrderId) order = await env.DB.prepare("SELECT * FROM orders WHERE id = ?1").bind(ourOrderId).first();
    }
    if (metadata.shipsite_project_id && metadata.shipsite_project_id !== env.SHIPSITE_PROJECT_ID) return errorJson("wrong_project", 400);
    // A paid event for a provider order this site has no row for (the
    // checkout's own INSERT lost a race with D1): record it straight from
    // the signed metadata — one upserted row, the buyer promoted — so a
    // real payment never lands as nothing. Anything else unknown has no
    // local side to act on.
    if (!order) {
      const ladder = tierId && LADDER[tierId] ? LADDER[tierId] : null;
      if (paymentEvents.includes(type) && typeof metadata.user_id === "string" && metadata.user_id && ladder) {
        if (!(await claimEvent(env, eventKey))) return json({ received: true });
        await markPaid(env, null, ids, parseAmount(data), data.currency ?? "USD", {
          userId: metadata.user_id,
          tier: ladder.tier,
          billingPeriod: ladder.billing_period,
          keptBack: keptPath(metadata.kept_back, site) ?? "/",
        });
      }
      return json({ received: true });
    }
    if (data.merchantProvidedBuyerIdentity && data.merchantProvidedBuyerIdentity !== order.user_id) return errorJson("wrong_buyer", 400);
    if (order.status === "refunded") return json({ received: true });
    // Idempotency gate: past this line exactly once per (event id, type).
    if (!(await claimEvent(env, eventKey))) return json({ received: true });
    if (paymentEvents.includes(type)) {
      const firstPaid = order.status !== "paid";
      const amount = parseAmount(data);
      const currency = data.currency ?? "USD";
      // Revenue once per real charge: an already-paid order counts again
      // only when the event carries a payment id this order has not seen
      // (a renewal or recovered charge). A replayed or degenerate event —
      // no new payment id — refreshes the provider ids and skips the count.
      const countsAgain = !firstPaid && ids.paymentId && order.provider_payment_id !== ids.paymentId;
      await markPaid(env, order, ids, firstPaid || countsAgain ? amount : null, currency);
      if (firstPaid) {
        await writeEvent(env, "checkout_completed", order.kept_back ?? "/", {
          plan: tierId ?? order.tier,
          funnel: "checkout_success",
          amount_usd: amount,
        });
      }
    } else if (type === ET.SubscriptionRenewed) {
      // The bought period rolled forward: the buyer's access extends with it
      // (billing.mjs reads the order's created_at as its start).
      await env.DB.prepare("UPDATE orders SET created_at = ?2 WHERE id = ?1").bind(order.id, nowIso()).run();
    } else if (type === ET.RefundSucceeded) {
      await env.DB.prepare("UPDATE orders SET status = 'refunded' WHERE id = ?1").bind(order.id).run();
      await writeEvent(env, "refund", "/", {
        tier: tierId ?? order.tier, amount_usd: parseAmount(data), currency: data.currency ?? "USD",
      });
      // What the buyer keeps is what their still-active orders grant; a
      // refunded order stops granting at once (P47).
      const other = await env.DB.prepare(
        "SELECT tier FROM orders WHERE user_id = ?1 AND status = 'paid' AND id != ?2 ORDER BY created_at DESC LIMIT 1"
      ).bind(order.user_id, order.id).first();
      await env.DB.prepare("UPDATE users SET tier = ?2 WHERE id = ?1").bind(order.user_id, other?.tier ?? "free").run();
    } else if (type === ET.CheckoutExpired) {
      await env.DB.prepare("UPDATE orders SET status = 'canceled' WHERE id = ?1 AND status = 'pending'").bind(order.id).run();
    } else if (type === ET.SubscriptionCanceled || type === ET.SubscriptionCanceling || type === ET.SubscriptionPastDue || type === ET.SubscriptionPlanChanged) {
      // Canceling keeps access until the bought period ends (billing.mjs
      // expiry); past due follows the provider's own retries. A plan change
      // moves the order's tier the ladder named.
      if (type === ET.SubscriptionPlanChanged && tierId && LADDER[tierId]) {
        await env.DB.prepare("UPDATE orders SET tier = ?2, billing_period = ?3 WHERE id = ?1")
          .bind(order.id, LADDER[tierId].tier, LADDER[tierId].billing_period).run();
        await env.DB.prepare("UPDATE users SET tier = ?2 WHERE id = ?1").bind(order.user_id, LADDER[tierId].tier).run();
      }
    }
    return json({ received: true });
  }

  return errorJson("not_found", 404);
}

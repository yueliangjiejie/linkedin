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
  // The webhook secret follows the same live/test split as the merchant pair;
  // with none bound the webhook rejects every request (fail-closed).
  const webhookSecret = production ? env.PAYMENT_WEBHOOK_SECRET : env.PAYMENT_TEST_WEBHOOK_SECRET;
  return { production, ready: Boolean(merchantId && privateKey && env.WAFFO_STORE_ID), merchantId, privateKey, webhookSecret };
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

// Grant the bought tier on the order (idempotent), keep every provider id
// the event carried (owner-accounts: "keep on the order every id later
// events arrive with"), and count revenue once per amount-bearing charge.
async function markPaid(env, order, ids = {}, amountUsd = null, currency = "USD") {
  // One idempotent write for the resolved order row. The no-target ON
  // CONFLICT absorbs both uniqueness violations — the orders PRIMARY KEY on
  // a replayed event and orders.provider_order_id UNIQUE when the provider
  // order id is already attached — and the DO UPDATE WHERE keeps the write
  // on this order's own row (by our id) or on the row that already owns
  // that provider order id, so a webhook can never create a second order
  // row or trip the constraint. An order already marked paid rolls its
  // created_at forward, so a charge delivered as a payment event extends
  // the bought period the same way a renewal event does.
  await env.DB.prepare(
    `INSERT INTO orders (id, user_id, tier, billing_period, status, provider_order_id,
       provider_customer_id, provider_subscription_id, provider_payment_id, created_at)
     VALUES (?1, ?2, ?3, ?4, 'paid', ?5, ?6, ?7, ?8, ?9)
     ON CONFLICT DO UPDATE SET
       status = 'paid',
       provider_order_id = COALESCE(orders.provider_order_id, excluded.provider_order_id),
       provider_customer_id = COALESCE(excluded.provider_customer_id, orders.provider_customer_id),
       provider_subscription_id = COALESCE(excluded.provider_subscription_id, orders.provider_subscription_id),
       provider_payment_id = COALESCE(excluded.provider_payment_id, orders.provider_payment_id),
       created_at = CASE WHEN orders.status = 'paid' THEN excluded.created_at ELSE orders.created_at END
     WHERE orders.id = excluded.id OR orders.provider_order_id = excluded.provider_order_id`
  ).bind(order.id, order.user_id, order.tier, order.billing_period, ids.orderId ?? null, ids.customerId ?? null, ids.subscriptionId ?? null, ids.paymentId ?? null, nowIso()).run();
  // Revenue counts once per real charge: an amount-bearing event whose
  // payment id is already on the order is the same charge arriving through
  // a second event, so it adds no second purchase row.
  const sameCharge = Boolean(ids.paymentId && order.provider_payment_id && ids.paymentId === order.provider_payment_id);
  if (amountUsd != null && !sameCharge) {
    await writeEvent(env, "purchase", "/", {
      tier: order.tier, billing_period: order.billing_period, amount_usd: amountUsd, currency,
    });
  }
  await env.DB.prepare("UPDATE users SET tier = ?2 WHERE id = ?1").bind(order.user_id, order.tier).run();
}

// Constant-time comparison of two hex digests: the loop never short-
// circuits, so its timing does not depend on how many leading characters
// match (only the public, fixed length enters the check).
function timingSafeHexEqual(a, b) {
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  }
  return diff === 0;
}

// The webhook signature is an HMAC-SHA256 of the raw request body under
// this environment's webhook secret, verified here so every step of the
// check is pointable in this file. The header may carry the bare digest or
// scheme-prefixed entries ("v1=…", "sha256=…", comma or space separated);
// every 64-hex-digit candidate is compared in constant time and any match
// verifies. Without a bound secret or a signature header the check fails —
// the webhook never acts on an unsigned body.
async function verifyWebhookSignature(raw, signature, secret) {
  if (!secret || typeof signature !== "string" || !signature.length) return false;
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = await crypto.subtle.sign("HMAC", key, encoder.encode(raw));
  const expected = [...new Uint8Array(mac)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
  return signature.split(/[\s,]+/).map((part) => {
    const eq = part.indexOf("=");
    return (eq >= 0 ? part.slice(eq + 1) : part).toLowerCase();
  }).some((candidate) => /^[0-9a-f]{64}$/.test(candidate) && timingSafeHexEqual(candidate, expected));
}

// A browser goes to the sign-in start with its way back; a script hears 401.
// returnTo is the contract name for the way back; the auth route still reads
// `return`, so both are sent until it settles on one.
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
      // The pro monthly intro offer checkout attaches, when the buyer has no
      // prior paid order (the discount itself is the store-side coupon's, per
      // the pricing contract; no amount is set in code).
      coupon: env.WAFFO_COUPON_PRO_INTRO ?? null,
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

  // GET /api/pay/portal — Waffo's subscription management: cancel the
  // renewal, change the payment method, invoices. Only a buyer with a paid
  // order has a subscription to manage; signed-out browsers go to sign-in
  // first, with /pricing/ as their way back. The cancel itself happens on
  // Waffo's side and comes back as SubscriptionCanceled / Canceling events,
  // handled in the webhook below.
  if (route === "/api/pay/portal") {
    const client = waffo(env);
    if (!client) return errorJson("payment_not_connected", 503);
    const user = await getSessionUser(env, request);
    if (!user) return signInRedirect(request, url, "/pricing/");
    const order = await env.DB.prepare(
      "SELECT id FROM orders WHERE user_id = ?1 AND status = 'paid' ORDER BY created_at DESC LIMIT 1"
    ).bind(user.userId).first();
    if (!order) return errorJson("no_subscription", 404);
    const resource = client.auth ?? client.portal ?? null;
    const createPortalLink = resource?.createCustomerPortalLink ?? resource?.createPortalLink ?? null;
    if (typeof createPortalLink !== "function") return errorJson("portal_failed", 502);
    try {
      const link = await createPortalLink.call(resource, { storeId: env.WAFFO_STORE_ID, buyerIdentity: user.userId });
      const portalUrl = link?.portalUrl ?? link?.url ?? null;
      if (!portalUrl) return errorJson("portal_failed", 502);
      return redirect(portalUrl);
    } catch (error) {
      console.error("portal-error:", error?.message ?? String(error));
      return errorJson("portal_failed", 502);
    }
  }

  // POST /api/pay/webhook — the provider's server-to-server truth. The
  // HMAC-SHA256 signature over the raw body is verified first (constant
  // time, this environment's PAYMENT_* or PAYMENT_TEST_* webhook secret,
  // helpers above); a missing secret, a missing header or any mismatch is
  // rejected 400 and nothing of the body is read further. The store
  // binding is checked next, then every event is deduped by event id +
  // event type in event_dedupe before any write, so a replay is answered
  // 200 {received:true} without acting again.
  if (route === "/api/pay/webhook") {
    if (request.method !== "POST") return errorJson("method_not_allowed", 405);
    const raw = await request.text();
    const signature = request.headers.get("x-waffo-signature");
    let event;
    try {
      if (!(await verifyWebhookSignature(raw, signature, paymentEnv(env).webhookSecret))) {
        return errorJson("bad_signature", 400);
      }
      const body = JSON.parse(raw);
      // Waffo may send the event flat or wrapped in an `event` envelope.
      event = body?.event && typeof body.event === "object" ? body.event : body;
      if (!env.WAFFO_STORE_ID || (event.storeId != null && event.storeId !== env.WAFFO_STORE_ID)) {
        return errorJson("unexpected_merchant", 400);
      }
      const mode = String(event.mode ?? "").toLowerCase();
      if (mode && !(paymentEnv(env).production ? ["prod", "production", "live"] : ["test", "sandbox"]).includes(mode)) {
        return errorJson("unexpected_merchant", 400);
      }
    } catch {
      return errorJson("bad_signature", 400);
    }
    const type = String(event?.eventType ?? "");
    const data = event?.data ?? {};
    const metadata = data.orderMetadata ?? {};
    const tierId = typeof metadata.shipsite_tier_id === "string" ? metadata.shipsite_tier_id : null;
    if (!type) return errorJson("bad_signature", 400);
    const dedupeId = event.eventId ?? null;
    if (!dedupeId) return errorJson("bad_signature", 400);
    let order = null;
    if (data.orderId) order = await env.DB.prepare("SELECT * FROM orders WHERE provider_order_id = ?1").bind(data.orderId).first();
    if (!order && data.sessionId) order = await env.DB.prepare("SELECT * FROM orders WHERE provider_session_id = ?1").bind(data.sessionId).first();
    if (!order) {
      const ourOrderId = metadata.merchantExternalId ?? data.orderMerchantExternalId ?? null;
      if (ourOrderId) order = await env.DB.prepare("SELECT * FROM orders WHERE id = ?1").bind(ourOrderId).first();
    }
    if (!order) return json({ received: true });
    if (metadata.shipsite_project_id && metadata.shipsite_project_id !== env.SHIPSITE_PROJECT_ID) return errorJson("wrong_project", 400);
    if (data.merchantProvidedBuyerIdentity && data.merchantProvidedBuyerIdentity !== order.user_id) return errorJson("wrong_buyer", 400);
    if (order.status === "refunded") return json({ received: true });
    const seen = await env.DB.prepare(
      "INSERT INTO event_dedupe (key, created_at) VALUES (?1, ?2) ON CONFLICT(key) DO NOTHING RETURNING key"
    ).bind(`${dedupeId}:${type}`, nowIso()).first();
    if (!seen) return json({ received: true });
    const ET = WebhookEventType ?? {};
    const paymentEvents = [ET.SubscriptionActivated, ET.SubscriptionPaymentSucceeded, ET.SubscriptionRecovered, ET.OrderCompleted].filter(Boolean);
    if (paymentEvents.includes(type)) {
      // Idempotent grant: markPaid upserts the resolved row (and refreshes
      // created_at when the order is already paid, so a later charge that
      // arrives as a payment event extends the period); checkout_completed
      // is written once, on the first grant only.
      const firstGrant = order.status !== "paid";
      await markPaid(env, order, {
        orderId: data.orderId ?? null,
        customerId: data.customerId ?? null,
        subscriptionId: data.subscriptionId ?? null,
        paymentId: data.paymentId ?? null,
      }, parseAmount(data), data.currency ?? "USD");
      if (firstGrant) {
        await writeEvent(env, "checkout_completed", order.kept_back ?? "/", {
          plan: tierId ?? order.tier,
          funnel: "checkout_success",
          amount_usd: parseAmount(data),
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

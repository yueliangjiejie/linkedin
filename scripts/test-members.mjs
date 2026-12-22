import { test, mock } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { generateKeyPairSync, sign } from "node:crypto";
import * as sdk from "@waffo/pancake-ts";
import { handleGenerate } from "../backend/generate.mjs";
import { periodFor } from "../backend/billing.mjs";

// Use the actual Waffo signature verifier with a disposable test identity.
const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
mock.module("@waffo/pancake-ts", { namedExports: { ...sdk,
  verifyWebhook: (raw, signature, options) => {
    assert.equal(options.environment, "test");
    return sdk.verifyWebhook(raw, signature, { ...options, publicKey: publicKey.export({ type: "spki", format: "pem" }) });
  },
} });
const { handlePay } = await import("../backend/pay.mjs");

test("checkout → verified payment → membership → AI → quota → refund", async t => {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  for (const file of readdirSync("migrations").sort()) db.exec(readFileSync("migrations/" + file, "utf8"));
  db.exec("INSERT INTO users VALUES ('u','sub','member@example.org','free',NULL,datetime('now')); INSERT INTO sessions VALUES ('s','u','2099-01-01')");
  const env = {
    DB: { prepare(sql) {
      const stmt = db.prepare(sql);
      return { bind(...args) {
        const params = Object.fromEntries(args.map((v, i) => ["?" + (i + 1), v]));
        return { first: () => stmt.get(params), all: () => ({ results: stmt.all(params) }),
          run: async () => ({ meta: stmt.run(params) }) };
      }, all: () => ({ results: stmt.all() }) };
    } },
    SHIPSITE_ENVIRONMENT: "preview", SHIPSITE_PROJECT_ID: "site",
    GOOGLE_CLIENT_ID: "fixture", GOOGLE_CLIENT_SECRET: "fixture",
    PAYMENT_TEST_MERCHANT_ID: "MER_" + "a".repeat(22),
    PAYMENT_TEST_PRIVATE_KEY: privateKey.export({ type: "pkcs8", format: "pem" }),
    WAFFO_STORE_ID: "STO_" + "a".repeat(22), WAFFO_PRODUCT_PRO: "PROD_" + "a".repeat(22),
    WAFFO_COUPON_PRO_INTRO: "CPN_" + "a".repeat(22),
    LLM_PROVIDER: "deepseek", LLM_API_KEY: "fixture",
  };
  const cookie = "li_session=s";
  const make = (path, options) => new Request("https://example.org" + path, options);
  const pay = (path, options = { headers: { cookie } }) =>
    handlePay(make("/api/pay/" + path, options), env, "/api/pay/" + path.split("?")[0]);
  const generate = (language, session = cookie, task = "company") => handleGenerate(make("/api/generate", {
    method: "POST", headers: { cookie: session, "Content-Type": "application/json" },
    body: JSON.stringify({ text: "I design gardens.", task, language }),
  }), env);
  const checkoutLanguages = [];
  let rejectCoupon = true;
  let action = "allow", scans = 0, calls = 0, fail = false, last;
  t.mock.method(globalThis, "fetch", async (url, options) => {
    const body = JSON.parse(options.body);
    if (String(url).startsWith("https://api.waffo.ai/")) {
      if (String(url).endsWith("/issue-session-token")) return Response.json({ data: { token: "fixture" } });
      if (String(url).endsWith("/v1/actions/verification/scan-prompt")) {
        assert.equal(options.redirect, "manual");
        scans++;
        assert.equal(body.prompt, "I design gardens.");
        if (action === "offline") throw new Error("offline");
        return Response.json({ data: { action } });
      }
      checkoutLanguages.push(body.language);
      assert.equal(body.productId, env.WAFFO_PRODUCT_PRO);
      assert.equal(body.couponId, env.WAFFO_COUPON_PRO_INTRO);
      if (rejectCoupon) throw new Error("PRODUCT_NOT_ELIGIBLE");
      return Response.json({ data: { sessionId: "session1", checkoutUrl: "https://example.org/hosted" } });
    }
    assert.equal(options.redirect, "manual");
    calls++;
    last = { url: String(url), body, headers: options.headers };
    if (fail) return new Response("", { status: 503 });
    return Response.json({ choices: [{ message: { content: "Garden designer." }, finish_reason: "stop" }] });
  });
  assert.equal((await generate(undefined, "")).status, 401);
  assert.equal((await generate()).status, 402);
  // A nonzero free allowance must never authorize a billable provider call.
  db.exec("UPDATE plans SET generation_allowance=5 WHERE tier='free'");
  assert.equal((await generate()).status, 402);
  assert.equal(calls, 0);
  for (const path of ["/pricing/", "/zh/pricing/"]) {
    const rejected = await pay("checkout?plan=pro&from=" + encodeURIComponent(path), { headers: { cookie, Accept: "text/html" } });
    assert.equal(rejected.headers.get("location"), "https://example.org" + path + "?checkout=failed");
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM orders").get().n, 0);
  }
  rejectCoupon = false;
  const checkout = await pay("checkout?plan=pro");
  assert.equal(checkout.headers.get("location"), "https://example.org/hosted#token=fixture");
  assert.deepEqual(checkoutLanguages, ["en", "zh-Hans", "en"]);
  const order = db.prepare("SELECT * FROM orders").get();
  const hook = (eventType, mode = "test", valid = true) => {
    const body = JSON.stringify({ storeId: env.WAFFO_STORE_ID, eventType, eventId: eventType + "-1", mode,
      data: { orderId: "o1", orderMerchantExternalId: order.id, amount: "2.00", currency: "USD" } });
    const time = Date.now();
    const signature = sign("RSA-SHA256", Buffer.from(time + "." + body), privateKey).toString("base64");
    return pay("webhook", { method: "POST", body, headers: { "x-waffo-signature": valid ? "t=" + time + ",v1=" + signature : "invalid" } });
  };
  assert.equal((await hook("order.completed", "test", false)).status, 400);
  assert.equal((await hook("order.completed", "prod")).status, 400);
  assert.equal((await generate()).status, 402);
  for (let i = 0; i < 2; i++) assert.equal((await hook("order.completed")).status, 200);
  assert.equal(db.prepare("SELECT COUNT(*) n FROM shipsite_events WHERE name='purchase'").get().n, 1);
  const plan = async () => (await pay("plan")).json();
  assert.equal((await plan()).current, "pro");
  assert.equal((await (await pay("return?order=" + order.id)).json()).status, "active");
  assert.equal((await (await pay("plan?session_id=session1", {})).json()).paid, false);
  assert.equal(scans, 0);
  for (action of ["block", "review", "unknown", "offline"]) {
    assert.equal((await generate()).status, action === "block" ? 422 : 503);
    assert.equal(calls, 0);
    assert.equal((await plan()).used.cloud_generation, 0);
  }
  action = "allow";
  assert.deepEqual(await (await generate()).json(), { text: "Garden designer.", remaining: 199 });
  assert.equal(last.url, "https://api.deepseek.com/chat/completions");
  assert.equal(last.headers.Authorization, "Bearer fixture");
  assert.match(last.body.messages[0].content, /English/);
  env.LLM_PROVIDER = "openai";
  env.LLM_BASE_URL = "https://model.example.org/v1/";
  env.LLM_MODEL = "test-model";
  assert.equal((await generate("zh")).status, 200);
  assert.match(last.body.messages[0].content, /Chinese/);
  assert.equal(last.url, "https://model.example.org/v1/chat/completions");
  assert.equal(scans, 6);
  assert.equal((await generate("en", cookie, "strategy")).status, 200);
  assert.match(last.body.messages[0].content, /30 distinct/);
  assert.equal(scans, 7);
  fail = true;
  assert.equal((await generate()).status, 502);
  assert.equal((await plan()).used.cloud_generation, 3);
  fail = false;
  db.prepare("UPDATE usage_counters SET count=199 WHERE period=?").run(periodFor());
  const before = calls;
  assert.deepEqual((await Promise.all([generate(), generate()])).map(r => r.status).sort(), [200, 429]);
  assert.equal(calls - before, 1);
  assert.equal((await plan()).used.cloud_generation, 200);
  assert.equal((await hook("refund.succeeded")).status, 200);
  assert.equal((await generate()).status, 402);
  env.WAFFO_REVIEW_EMAIL = "member@example.org";
  env.WAFFO_REVIEW_UNTIL = new Date(Date.now() + 86400000).toISOString();
  assert.equal((await plan()).current, "free");
  db.exec("UPDATE sessions SET id='verified_s'");
  const review = async () => (await pay("plan", { headers: { cookie: "li_session=verified_s" } })).json();
  assert.equal((await review()).current, "team");
  assert.equal((await review()).limits.cloud_generation, 600);
  assert.equal((await generate("en", "li_session=verified_s")).status, 200);
  env.WAFFO_REVIEW_UNTIL = "2020-01-01T00:00:00Z";
  assert.equal((await review()).current, "free");
});

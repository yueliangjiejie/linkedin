// POST /api/_site/events — the page-side measurement inbox (owner-accounts).
// Refuses the four names the Worker itself writes (purchase, refund,
// checkout_started, checkout_completed): a page event with those names would
// forge a revenue row, so it answers 400 reserved_event.
//
// Privacy contract this route enforces (owner-accounts "Events"; the site
// measures in "aggregate" mode, so nothing consent-bound may reach the
// inbox):
// - Do Not Track / Global Privacy Control: the browser sends the signal on
//   its own requests (DNT: 1, Sec-GPC: 1), so the Worker honors it even when
//   an older page helper posts — the write is skipped and the request is
//   still answered 200 stored:false, never an error the page would retry.
// - Entrance parameters: only validated utm_source/utm_medium/utm_campaign
//   labels and the Shipsite placement code utm_content are persisted
//   (lowercased, ^[a-z0-9][a-z0-9_.-]{0,39}$). The inbox row itself carries
//   no cookie and no IP; the shared rate limiter stays the platform's
//   existing per-visitor key.
// - props are reduced to short scalars the funnel needs (reason, moment,
//   offer, variant, formats, durations, the entrance labels). A value that
//   carries a scheme, "//", a path, a "?" query or a long hash, and every
//   identifier key (sid, attempt_id, the checkout reference, gclid/fbclid
//   click ids, cookies, IPs, emails, file names) is dropped whole — never a
//   raw URL, query string, referrer URL or visitor identifier.
// - Automated requests (x-shipsite-probe: 1, QA's x-shipsite-qa-visit, a
//   bot/probe user agent) are stored with props.probe = 1, which Shipsite's
//   copy of the record never counts; the preview rows stay for QA to read.

import { json, errorJson, hexId, nowIso, rateLimited, requestKey } from "./util.mjs";

const WORKER_ONLY = new Set(["purchase", "refund", "checkout_started", "checkout_completed"]);
// owner-accounts: name matches ^[a-z][a-z0-9_]{1,39}$.
const NAME_RE = /^[a-z][a-z0-9_]{1,39}$/;

// The only entrance parameters this inbox keeps, with the bounded charset the
// checkout route applies to its attribution keys. Every other utm_* key and
// every click id (gclid, fbclid, …) is an unvalidated label or an identifier.
const UTM_KEYS = new Set(["utm_source", "utm_medium", "utm_campaign", "utm_content"]);
const UTM_VALUE_RE = /^[a-z0-9][a-z0-9_.-]{0,39}$/;

// Keys a page may never plant in props: consent-bound identifiers this
// aggregate site never stores (sid, attempt_id, ref/sfr), advertising click
// ids, addresses, cookies and free-text carriers. "referrer" (the entrance's
// bare hostname) is deliberately not on the list — keepString keeps a bare
// hostname and drops anything URL-shaped.
const BANNED_KEY_RE = /^(?:(?:shipsite_)?(?:sid|session_?id|attempt_?id|ref|sfr)|__proto__|constructor|prototype|gclid|fbclid|msclkid|ttclid|wbraid|gbraid|dclid|li_?fat_?id|cookies?|ip(?:_?address)?|e?_?mail|user_?id|userid|uid|visitor_?id|anonymous_?id|distinct_?id|client_?id|fingerprint|user_?agent|token|authorization|url|href|landing|page_?url|full_?url|referrer_?url|query|query_?string|search|text|input|message|body|payload|title|file_?name|filename|content|name)$/;

// Bounds that keep the serialized props a valid JSON object well under 2 KB
// (at most 15 scalars plus probe): keys up to 40 characters, strings up to 80.
const MAX_PROPS = 15;
const MAX_KEY = 40;
const MAX_VALUE = 80;

// Shipsite's own checks (x-shipsite-probe: 1), QA's visits
// (x-shipsite-qa-visit) and non-browser user agents are nobody's visitor:
// their rows are stored with props.probe = 1 and never counted.
const PROBE_UA_RE = /(?:headlesschrome|puppeteer|playwright|phantomjs|selenium|jsdom|curl|wget|python-requests|python-urllib|httpx|go-http-client|libwww|okhttp|httpclient|postmanruntime|insomnia|axios|scrapy|bot|crawler|spider)/i;

function isProbe(request) {
  if ((request.headers.get("x-shipsite-probe") ?? "").trim() === "1") return true;
  if ((request.headers.get("x-shipsite-qa-visit") ?? "").trim() !== "") return true;
  return PROBE_UA_RE.test(request.headers.get("user-agent") ?? "");
}

// Do Not Track / Global Privacy Control: the site's privacy page promises
// these browsers are not counted.
function privacyStop(request) {
  const dnt = (request.headers.get("dnt") ?? "").trim().toLowerCase();
  const gpc = (request.headers.get("sec-gpc") ?? "").trim().toLowerCase();
  return dnt === "1" || dnt === "yes" || gpc === "1";
}

// A scheme, scheme://, protocol-relative, path, query or encoded-URL value is
// an address, not content — dropped whole, never rewritten (owner-accounts:
// never a raw URL or query string). A long pure-hex run is a hash or a
// fingerprint, likewise never stored.
function keepString(value) {
  const v = value.trim();
  if (!v || v.length > MAX_VALUE) return null;
  if (/^(?:(?:https?|ftp|ws|wss|data|blob|javascript|mailto|tel|file):|\/\/)/i.test(v)) return null;
  if (/[?&=%]|%3a/i.test(v) || v.includes("/")) return null;
  if (/^[0-9a-f]{32,}$/i.test(v)) return null;
  return v;
}

// Reduce the page's props to a few short scalars. Values that could carry the
// visitor, an address or what was typed never survive this function.
function sanitizeProps(raw, probe) {
  const out = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    if (probe) out.probe = 1;
    return out;
  }
  const clientProbe = raw.probe === 1 || raw.probe === true || raw.probe === "1";
  let kept = 0;
  for (const [key, value] of Object.entries(raw)) {
    if (kept >= MAX_PROPS) break;
    const name = String(key).toLowerCase();
    if (name === "probe" || name.length > MAX_KEY) continue;
    if (UTM_KEYS.has(name)) {
      const v = typeof value === "string" ? value.trim().toLowerCase() : "";
      if (UTM_VALUE_RE.test(v)) { out[name] = v; kept++; }
      continue;
    }
    if (name.startsWith("utm_") || BANNED_KEY_RE.test(name)) continue;
    if (typeof value === "boolean") { out[name] = value; kept++; }
    else if (typeof value === "number" && Number.isFinite(value) && Math.abs(value) < 1e15) { out[name] = value; kept++; }
    else if (typeof value === "string") {
      const v = keepString(value);
      if (v) { out[name] = v; kept++; }
    }
    // Nested objects and arrays are never stored.
  }
  if (probe || clientProbe) out.probe = 1;
  return out;
}

export async function handleEvents(request, env) {
  if (request.method !== "POST") return errorJson("method_not_allowed", 405);
  if (await rateLimited(env, "events", requestKey(request), 120, 60)) return errorJson("rate_limited", 429);
  let body;
  try {
    body = await request.json();
  } catch {
    return errorJson("invalid_input", 400);
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) return errorJson("invalid_input", 400);
  const name = typeof body.name === "string" ? body.name : "";
  if (!NAME_RE.test(name)) return errorJson("invalid_input", 400);
  if (WORKER_ONLY.has(name)) return errorJson("reserved_event", 400);
  // Privacy signals are honored after the body is validated (a refused body
  // keeps its 400) and before any write: a DNT/GPC browser is not counted.
  if (privacyStop(request)) return json({ ok: true, stored: false });
  const probe = isProbe(request);
  // The page path only: never a full address, never its query string.
  const path = typeof body.path === "string" && body.path.startsWith("/")
    ? body.path.split(/[?#]/)[0].slice(0, 200) || "/"
    : "/";
  const props = JSON.stringify(sanitizeProps(body.props, probe));
  // The visit id only in the session-mode shape (16 lowercase hex — the only
  // form the kit produces, and only after consent); the aggregate mode's
  // empty sid stays empty.
  const sid = typeof body.sid === "string" && /^[0-9a-f]{16}$/.test(body.sid) ? body.sid : null;
  // Best-effort inbox: the page has already sent the event, so a storage
  // failure must never fail the visitor's request — acknowledge it either
  // way. The row goes straight into this environment's D1, independent of
  // any analytics API availability.
  let stored = true;
  try {
    await env.DB.prepare(
      "INSERT INTO shipsite_events (id, name, path, props, occurred_at, sid) VALUES (?1, ?2, ?3, ?4, ?5, ?6)"
    ).bind(hexId("evt_", 8), name, path, props, nowIso(), sid).run();
  } catch {
    stored = false;
  }
  return json({ ok: true, stored });
}

// GET /api/_site/stats — the conversion-check numbers (owner requests
// orq_r15vw6dd16 / orq_r165vs2ch3): visits and real completed scoring runs
// recorded in the last 7 days, read straight from this environment's D1. A
// storage failure answers zeros so the page never shows a fabricated count.
export async function handleStats(request, env) {
  if (request.method !== "GET") return errorJson("method_not_allowed", 405);
  const since = new Date(Date.now() - 7 * 86400e3).toISOString();
  let results7d = 0;
  let visits7d = 0;
  try {
    const counts = await env.DB.batch([
      env.DB.prepare("SELECT COUNT(*) AS n FROM shipsite_events WHERE name = 'task_complete' AND occurred_at >= ?1").bind(since),
      env.DB.prepare("SELECT COUNT(*) AS n FROM shipsite_events WHERE name = 'page_view' AND occurred_at >= ?1").bind(since),
    ]);
    results7d = counts[0]?.results?.[0]?.n ?? 0;
    visits7d = counts[1]?.results?.[0]?.n ?? 0;
  } catch (error) {
    console.error("stats-error:", error?.stack ?? String(error));
  }
  return json({ ok: true, results7d, visits7d });
}

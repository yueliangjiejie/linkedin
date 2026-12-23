// CSP script-src (CSP_SCRIPT_SRC wrangler var):
//   unset / anything else -> no script-src of either kind (the default). The
//                            enforced header still carries base-uri,
//                            object-src, frame-src, frame-ancestors and
//                            form-action on every response.
//   "enforce"             -> script-src joins the enforced header, by an
//                            explicit per-site decision.
// The default used to be Content-Security-Policy-Report-Only with no report
// endpoint: it enforced nothing, reported nowhere, and every browser logged a
// console error about it on every page, which the QA tester reported as the
// site's defect (Mashup Creator run_0a7bd2d5-2e9-infra-qa, 2026-11-14).
// Enforcing by default is not safe yet: the sites' ad and analytics tags load
// scripts the allowlist cannot foresee, and a blocked script is a broken tool
// or lost revenue that nothing on the page reports.
// The enforce allowlist comes from dist/__shipsite/csp.json (written by the
// postbuild generate-csp-manifest.mjs): per-route sha256 hashes for inline
// scripts plus the sanctioned external script hosts, with 'wasm-unsafe-eval'
// and blob: for the in-browser tools (WebAssembly decoders, blob-URL workers
// and audio worklets). A missing manifest or an unmapped route fails open: no
// script-src is sent for that response, with a console note so the gap is
// observable.
const cspManifestCache = new WeakMap();

// The site's analytics report through its own Content-Security-Policy. A
// feature that reaches another host (sign-in, payments, a model download)
// adds that host to the header's connect-src or script-src; the measurement
// hosts stay beside it, whatever else the header names. Pitch Changer
// (2026-12-10): the build that turned sign-in on wrote `connect-src 'self'`
// plus Google's sign-in hosts, and every GA4 and Plausible hit was refused
// while the page still carried both tags. withMeasurementHosts runs on the
// final header, so the header can grow anywhere above it. A directive the
// header leaves out allows everything already; with default-src only, the
// directive is spelled out from it. Must stay a superset of what
// shared/measurement-csp.ts reads on the live page.
const MEASUREMENT_SCRIPT_HOSTS = [
  "https://www.googletagmanager.com", "https://*.googletagmanager.com",
  "https://www.google-analytics.com", "https://*.google-analytics.com",
  "https://www.clarity.ms", "https://*.clarity.ms",
  "https://static.cloudflareinsights.com",
  "https://plausible.io",
];
const MEASUREMENT_CONNECT_HOSTS = [
  ...MEASUREMENT_SCRIPT_HOSTS,
  "https://*.analytics.google.com", "https://www.google.com",
  "https://cloudflareinsights.com",
];

// The Worker's own API routes (backend contract + owner-accounts.md). The
// asset layer answers no /api path; everything under /api/ is answered here,
// before the asset fetch, and is never slash-redirected.
import { handleAuth } from "./backend/auth.mjs";
import { handlePay } from "./backend/pay.mjs";
import { handleGenerate } from "./backend/generate.mjs";
import { handleContact } from "./backend/contact.mjs";
import { handleStats } from "./backend/events.mjs";
import { json, errorJson, hexId, nowIso, rateLimited, requestKey } from "./backend/util.mjs";

/** `policy` with the measurement hosts (plus `extraHosts`: the site's own Plausible and ad hosts from csp.json) in its connect-src and script-src. */
export function withMeasurementHosts(policy, extraHosts = []) {
  const parts = String(policy ?? "").split(";").map((part) => part.trim()).filter(Boolean);
  const named = (name) => parts.findIndex((part) => part.split(/\s+/)[0].toLowerCase() === name);
  const fallback = named("default-src");
  for (const [directive, hosts] of [["connect-src", MEASUREMENT_CONNECT_HOSTS], ["script-src", MEASUREMENT_SCRIPT_HOSTS]]) {
    let at = named(directive);
    if (at < 0) {
      if (fallback < 0) continue;
      parts.push(`${directive} ${parts[fallback].split(/\s+/).slice(1).join(" ")}`.trim());
      at = parts.length - 1;
    }
    const [name, ...sources] = parts[at].split(/\s+/);
    const kept = sources.filter((source) => source.toLowerCase() !== "'none'");
    const have = new Set(kept.map((source) => source.toLowerCase()));
    const added = [...hosts, ...extraHosts.filter((host) => /^https:\/\/[a-z0-9*.-]+$/i.test(String(host)))].filter((host) => !have.has(host.toLowerCase()) && have.add(host.toLowerCase()));
    if (!added.length && kept.length === sources.length) continue;
    parts[at] = [name, ...(kept.length || added.length ? [...kept, ...added] : ["'none'"])].join(" ");
  }
  return parts.join("; ");
}

function loadCspManifest(env, requestUrl) {
  let cached = cspManifestCache.get(env.ASSETS);
  if (!cached) {
    cached = env.ASSETS.fetch(new URL("/__shipsite/csp.json", requestUrl))
      .then(async (response) => {
        if (!response.ok) throw new Error(`status_${response.status}`);
        const manifest = await response.json();
        if (!manifest || typeof manifest !== "object" || typeof manifest.routes !== "object" || manifest.routes === null) {
          throw new Error("malformed_manifest");
        }
        return manifest;
      })
      .catch((error) => {
        console.warn(`csp-manifest-unavailable: withholding script-src (fail-open): ${error?.message ?? error}`);
        return null;
      });
    cspManifestCache.set(env.ASSETS, cached);
  }
  return cached;
}

// Request pathname -> manifest route key. Must stay behavior-identical to
// routeKeyForDistPath in scripts/generate-csp-manifest.mjs.
export function cspRouteKey(pathname) {
  let path = pathname;
  if (path.endsWith("/index.html")) path = path.slice(0, -"/index.html".length);
  else if (path.endsWith(".html")) path = path.slice(0, -".html".length);
  while (path.length > 1 && path.endsWith("/")) path = path.slice(0, -1);
  return path === "" ? "/" : path;
}

// huggingface.co answers a model download whose Referer is a *.workers.dev
// page with a 404 and no CORS header, while the same request with no Referer,
// or with a custom-domain or pages.dev Referer, gets its CDN redirect and
// Access-Control-Allow-Origin (measured 2026-11-17). Under
// strict-origin-when-cross-origin every preview's on-device model failed to
// load and the tool fell back silently (Mashup Creator HTDemucs). A page on
// workers.dev (previews, dev Workers, a site with no domain yet) therefore
// sends no Referer off its own origin; a site on its own domain keeps the
// default policy, so ad networks, partners' referral reports and API keys
// restricted by referrer still see where the visitor came from. Must stay
// behavior-identical to referrerPolicyFor in worker.backend.mjs.
export function referrerPolicyFor(requestUrl) {
  let host = "";
  try { host = new URL(requestUrl).hostname.toLowerCase(); } catch { /* unparsable: strictest */ return "same-origin"; }
  return host === "workers.dev" || host.endsWith(".workers.dev") ? "same-origin" : "strict-origin-when-cross-origin";
}

// Search hygiene the asset layer leaves out (claude-seo audit of Beat Maker,
// 2026-11-18). Must stay behavior-identical to the same functions in
// worker.backend.mjs.
// - A visitor or crawler on plain http is sent to https once, permanently.
//   HSTS only works after a first https visit, and http answered 200, so
//   every page also existed at a second, insecure URL. Local hosts
//   (wrangler dev, the local stack) keep http.
export function httpsRedirectFor(requestUrl) {
  let url;
  try { url = new URL(requestUrl); } catch { return null; }
  if (url.protocol !== "http:") return null;
  const host = url.hostname.toLowerCase();
  if (host === "localhost" || host.endsWith(".localhost") || /^[\d.]+$/.test(host) || host.startsWith("[")) return null;
  url.protocol = "https:";
  return url.toString();
}

// - A page or crawler request is moved with 301. Any other method (a
//   webhook or form POST sent to http) gets 308, because a 301 lets the
//   client resend it as a GET without its body.
export function httpsRedirectStatus(method) {
  return method === "GET" || method === "HEAD" ? 301 : 308;
}

// - The asset layer's trailing-slash redirect (/pricing -> /pricing/) is a
//   307, which says "temporary"; the slash URL is the canonical one for
//   good, so the redirect says so (308 keeps the method like 307 does).
export function permanentRedirectStatus(status) {
  return status === 307 ? 308 : status;
}

// - Next's hashed build output (/_next/static/), and the platform files
//   emit-static-assets.mjs names by their hash (/__shipsite/static/), never
//   change under their name, yet they were served max-age=0, so every page
//   view re-checked every script and stylesheet. Hashed files are cached for
//   a year, on a 304 too, since a revalidation answer replaces the cached
//   headers.
export function cacheControlFor(pathname, status) {
  return (status === 200 || status === 304) && (pathname.startsWith("/_next/static/") || pathname.startsWith("/__shipsite/static/")) ? "public, max-age=31536000, immutable" : null;
}

export default {
  async fetch(request, env) {
    const secureUrl = httpsRedirectFor(request.url);
    if (secureUrl) return new Response(null, { status: httpsRedirectStatus(request.method), headers: { Location: secureUrl, "Cache-Control": "public, max-age=3600" } });
    const requestPath = new URL(request.url).pathname;
    if (requestPath === "/api" || requestPath.startsWith("/api/")) return apiResponse(request, env);
    const response = await env.ASSETS.fetch(request);
    const headers = new Headers(response.headers);
    const cacheControl = cacheControlFor(new URL(request.url).pathname, response.status);
    if (cacheControl) headers.set("Cache-Control", cacheControl);
    // The assets layer answers a miss (404) with no Content-Type header at
    // all. Paired with the nosniff header this worker always sets, firefox
    // reports any such script/style miss as `blocked due to MIME type ("")
    // mismatch` — which reads like a serving bug and buried a propagation
    // 404 behind a MIME mystery (run_2873ca24-9c0-infra, 2026-08-12). A body
    // without a declared type is served as plain text, so the block message
    // names an honest type and the 404 stays diagnosable as a 404.
    if (!headers.has("Content-Type")) headers.set("Content-Type", "text/plain; charset=utf-8");
    const preview = env.SHIPSITE_ENVIRONMENT === "preview";
    headers.set("Content-Security-Policy", `base-uri 'self'; object-src 'none'; frame-src 'self' https://www.youtube-nocookie.com; frame-ancestors ${preview ? "https://shipsite.ai https://www.shipsite.ai" : "'none'"}; form-action 'self' https://accounts.google.com https://connect.stripe.com`);
    headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains; preload");
    headers.set("X-Content-Type-Options", "nosniff");
    if (!preview) headers.set("X-Frame-Options", "DENY");
    else headers.delete("X-Frame-Options");
    headers.set("Referrer-Policy", referrerPolicyFor(request.url));
    headers.set("Permissions-Policy", "camera=(), microphone=(self), geolocation=()");
    if (env.CF_VERSION_METADATA?.id) headers.set("X-Shipsite-Worker-Version", env.CF_VERSION_METADATA.id);
    const enforceScriptSrc = String(env.CSP_SCRIPT_SRC ?? "").toLowerCase() === "enforce";
    if (enforceScriptSrc && (headers.get("Content-Type") ?? "").toLowerCase().includes("text/html")) {
      const manifest = await loadCspManifest(env, request.url);
      // Unknown paths serve the exported 404 page, so its hashes are the
      // right ones for every 404 response regardless of the requested path.
      const routeKey = response.status === 404 ? "/404" : cspRouteKey(new URL(request.url).pathname);
      const hashes = manifest?.routes?.[routeKey];
      if (Array.isArray(hashes)) {
        const hosts = Array.isArray(manifest.hosts) ? manifest.hosts : [];
        const scriptSrc = ["script-src 'self' 'wasm-unsafe-eval' blob:", ...hosts, ...hashes.map((hash) => `'${hash}'`)].join(" ");
        headers.set("Content-Security-Policy", `${headers.get("Content-Security-Policy")}; ${scriptSrc}; worker-src 'self' blob:`);
      } else if (manifest) {
        console.warn(`csp-route-unmapped:${routeKey} — withholding script-src (fail-open)`);
      }
    }
    const policy = headers.get("Content-Security-Policy") ?? "";
    if (/(^|;)\s*(connect-src|script-src|default-src)\s/i.test(policy) && (headers.get("Content-Type") ?? "").toLowerCase().includes("text/html")) {
      const manifest = await loadCspManifest(env, request.url);
      headers.set("Content-Security-Policy", withMeasurementHosts(policy, Array.isArray(manifest?.hosts) ? manifest.hosts : []));
    }
    // Previews stay out of search engines no matter how a crawler arrives
    // (transport rule preview_noindex); production never sends the header.
    if (preview) headers.set("X-Robots-Tag", "noindex, nofollow");
    const status = permanentRedirectStatus(response.status);
    return new Response(response.body, { status, statusText: status === response.status ? response.statusText : "Permanent Redirect", headers });
  },

  // Daily sweep, one D1 batch per environment: the cloud-rewrite store's
  // 7-day retention, one-time OAuth states after an hour, expired sessions,
  // seen webhook ids after a month, rate-limit windows after a day.
  async scheduled(controller, env) {
    const now = Date.now();
    await env.DB.batch([
      env.DB.prepare("DELETE FROM generations WHERE created_at < ?1").bind(new Date(now - 7 * 86400e3).toISOString()),
      env.DB.prepare("DELETE FROM oauth_states WHERE created_at < ?1").bind(new Date(now - 3600e3).toISOString()),
      env.DB.prepare("DELETE FROM sessions WHERE expires_at < ?1").bind(new Date(now).toISOString()),
      env.DB.prepare("DELETE FROM event_dedupe WHERE created_at < ?1").bind(new Date(now - 30 * 86400e3).toISOString()),
      env.DB.prepare("DELETE FROM rate_limits WHERE window_start < ?1").bind(Math.floor(now / 1000) - 86400),
    ]);
  },
}

// The Worker's own API responses. They keep the page headers' security
// envelope (the CSP base, HSTS, nosniff, referrer and permissions policies)
// plus a preview's X-Robots-Tag, and the handlers' own shapes and statuses
// pass through untouched (contract).
async function apiResponse(request, env) {
  let api;
  const { pathname } = new URL(request.url);
  try {
    if (pathname === "/api/auth/config" || pathname.startsWith("/api/auth/")) api = await handleAuth(request, env, pathname);
    else if (pathname.startsWith("/api/pay/")) api = await handlePay(request, env, pathname);
    else if (pathname === "/api/generate") api = await handleGenerate(request, env);
    else if (pathname === "/api/_site/contact") api = await handleContact(request, env);
    else if (pathname === "/api/_site/events") api = await handleSiteEvents(request, env);
    else if (pathname === "/api/_site/stats") api = await handleStats(request, env);
    else api = jsonError("not_found", 404);
  } catch (error) {
    console.error(`api-error:${pathname}:`, error?.stack ?? String(error));
    api = jsonError("internal_error", 500);
  }
  const preview = env.SHIPSITE_ENVIRONMENT === "preview";
  const headers = new Headers(api.headers);
  headers.set("Content-Security-Policy", `base-uri 'self'; object-src 'none'; frame-ancestors ${preview ? "https://shipsite.ai https://www.shipsite.ai" : "'none'"}`);
  headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains; preload");
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Referrer-Policy", referrerPolicyFor(request.url));
  headers.set("Permissions-Policy", "camera=(), microphone=(self), geolocation=()");
  if (preview) {
    headers.set("X-Robots-Tag", "noindex, nofollow");
    headers.delete("X-Frame-Options");
  } else {
    headers.set("X-Frame-Options", "DENY");
  }
  return new Response(api.body, { status: api.status, headers });
}

function jsonError(error, status) {
  return new Response(JSON.stringify({ error }), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
  });
}

// POST /api/_site/events — the site's measurement inbox, served by this
// Worker itself (task_d62dad8d09fb4fb1a2ba): visitors ran the tool on the
// live site but their task_start/task_complete never reached shipsite_events.
// The route now lives here with the delivery contract from owner-accounts.md
// "Events", mirroring backend/events.mjs's best-effort insert (2xx even when
// storage fails) and adding what the record owes:
//   - the kit's single {name, path, props, sid} body, empty sid in aggregate
//     mode included;
//   - a probe is acknowledged, never stored: header x-shipsite-probe: 1 or
//     props.probe=1 answers 200 {stored:false}, so Shipsite's own checks and
//     every automated browser write no row on production;
//   - the Worker-only names are refused with 400 reserved_event — a browser
//     can send anything, and only the Worker's own code writes those rows
//     with an "evs_" id;
//   - no raw URL, no query string and no user identifier is ever stored:
//     path keeps only its path part, sid only the kit's 16-hex visit id, and
//     props survive a whitelist of short scalars (the plan's event vocabulary
//     plus tool_job's four own numbers).
const EVENT_NAME_RE = /^[a-z][a-z0-9_]{1,39}$/;
const EVENT_SID_RE = /^[0-9a-f]{16}$/;
const EVENT_BODY_MAX = 8192;
const EVENT_PATH_MAX = 200;
const EVENT_PROPS_MAX = 2000;
const WORKER_ONLY_EVENTS = new Set([
  "purchase", "refund", "paid_task", "checkout_started", "checkout_completed",
  "checkout_error", "checkout_expired", "payment_failed",
]);
const EVENT_PROPS = new Set([
  // page_view: a host and utm_source, never an address.
  "entrance", "referrer", "utm_source", "returning",
  // paywall_shown / cta_click / price_view: the selling funnel's marks.
  "where", "reason", "moment", "offer_id", "variant",
  // tool_job / task_error / first_paid_use: the job without its content.
  "next", "outcome", "lane", "ms", "dur_s", "fmt", "kbps", "use", "plan_id",
  // the kit's own tags.
  "retry", "probe", "test", "site_version_id",
]);
// Only a valid sid (a consented "session" visit) may carry these; this site
// measures in aggregate, where they are never kept.
const EVENT_SESSION_PROPS = new Set(["attempt_id", "ref", "sfr"]);
const EVENT_MOMENTS = new Set(["wait", "limit", "result", "export", "return", "page"]);
const EVENT_NEXT = new Set(["play", "download", "adjust", "retry", "another", "leave"]);
const EVENT_OUTCOMES = new Set(["ok", "error", "stopped"]);
const EVENT_LANES = new Set(["device", "cloud"]);

// One whitelisted prop: a short scalar only. Anything that could carry an
// address (a scheme, a protocol-relative host, a "?"), a control byte or a
// value past 120 characters is dropped; an enumerated key keeps only the
// plan's own code, so a bad value drops the key, never the event.
function cleanEventProp(key, value) {
  if (typeof value === "boolean") {
    return key === "entrance" || key === "returning" || key === "retry" || key === "probe" || key === "test" ? value : undefined;
  }
  if (typeof value === "number") {
    return Number.isFinite(value) && (key === "ms" || key === "dur_s" || key === "kbps" || key === "probe" || key === "test") ? value : undefined;
  }
  if (typeof value !== "string" || !value || value.length > 120) return undefined;
  if (/(?:https?|ftp):/i.test(value) || value.includes("://") || value.startsWith("//") || value.includes("?") || /[\u0000-\u001f\u007f]/.test(value)) return undefined;
  if (key === "moment") return EVENT_MOMENTS.has(value) ? value : undefined;
  if (key === "next") return EVENT_NEXT.has(value) ? value : undefined;
  if (key === "outcome") return EVENT_OUTCOMES.has(value) ? value : undefined;
  if (key === "lane") return EVENT_LANES.has(value) ? value : undefined;
  if (key === "utm_source") return /^[a-z0-9][a-z0-9._-]{0,79}$/i.test(value) ? value.toLowerCase() : undefined;
  if (key === "referrer") return /^[a-z0-9][a-z0-9.-]*$/i.test(value) ? value.toLowerCase() : undefined;
  return value;
}

// The row's props: the whitelist, then the session-only tags (only beside the
// kit's own 16-hex visit id), then at most 4 plain numbers under lowercase
// keys of the tool's own (tool_job), and never more JSON than the inbox
// keeps — extra keys are dropped whole, never truncated into invalid JSON.
function eventPropsJson(rawProps, sid) {
  const out = {};
  if (rawProps && typeof rawProps === "object" && !Array.isArray(rawProps)) {
    let ownNumbers = 0;
    for (const [key, value] of Object.entries(rawProps)) {
      if (EVENT_PROPS.has(key)) {
        const cleaned = cleanEventProp(key, value);
        if (cleaned !== undefined) out[key] = cleaned;
      } else if (sid && EVENT_SESSION_PROPS.has(key)) {
        if (typeof value === "string" && EVENT_SID_RE.test(value)) out[key] = value;
      } else if (
        ownNumbers < 4 && !EVENT_SESSION_PROPS.has(key) &&
        /^[a-z][a-z0-9_]{0,39}$/.test(key) &&
        typeof value === "number" && Number.isFinite(value)
      ) {
        out[key] = value;
        ownNumbers += 1;
      }
    }
  }
  let propsJson = JSON.stringify(out);
  for (const key of Object.keys(out)) {
    if (propsJson.length <= EVENT_PROPS_MAX) break;
    delete out[key];
    propsJson = JSON.stringify(out);
  }
  return propsJson;
}

// The route. A delivered or deliberately ignored event answers 2xx, a body
// it refuses a safe 4xx (never 404), and the insert stays best-effort: the
// page has already sent the event, so a storage failure must never fail the
// visitor's request — it is acknowledged with {stored:false} either way.
async function handleSiteEvents(request, env) {
  if (request.method !== "POST") return errorJson("method_not_allowed", 405);
  if ((request.headers.get("x-shipsite-probe") ?? "").trim() === "1") return json({ ok: true, stored: false });
  if (Number(request.headers.get("content-length") ?? "0") > EVENT_BODY_MAX) return errorJson("payload_too_large", 413);
  if (await rateLimited(env, "events", requestKey(request), 120, 60)) return errorJson("rate_limited", 429);
  let body;
  try {
    body = await request.json();
  } catch {
    return errorJson("invalid_input", 400);
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) return errorJson("invalid_input", 400);
  const name = typeof body.name === "string" ? body.name : "";
  if (!EVENT_NAME_RE.test(name)) return errorJson("invalid_input", 400);
  if (WORKER_ONLY_EVENTS.has(name)) return errorJson("reserved_event", 400);
  const rawProps = body.props && typeof body.props === "object" && !Array.isArray(body.props) ? body.props : {};
  if (rawProps.probe === 1 || rawProps.probe === "1" || rawProps.probe === true) return json({ ok: true, stored: false });
  // The page's pathname only: the query string and any full URL are cut off
  // before they can reach the row.
  let path = typeof body.path === "string" && body.path ? body.path.split(/[?#]/)[0].slice(0, EVENT_PATH_MAX) : "/";
  if (!path.startsWith("/")) path = "/";
  // Only the kit's own 16-hex visit id is kept as sid; anything else — any
  // identifier a client invents — is stored as nothing.
  const sid = typeof body.sid === "string" && EVENT_SID_RE.test(body.sid) ? body.sid : null;
  const props = eventPropsJson(rawProps, sid);
  let stored = true;
  try {
    await env.DB.prepare(
      "INSERT INTO shipsite_events (id, name, path, props, occurred_at, sid) VALUES (?1, ?2, ?3, ?4, ?5, ?6)"
    ).bind(hexId("evt", 8), name, path, props, nowIso(), sid).run();
  } catch {
    stored = false;
  }
  return json({ ok: true, stored });
}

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
import { handleEvents, handleStats } from "./backend/events.mjs";
import { json, errorJson } from "./backend/util.mjs";
// The site's measurement mode (lib/site-config.json runtimePrivacy, read
// through the kit's own module at build time): "none" records nothing,
// "session" records only consented visits, "aggregate" records anonymous
// counts. The events route derives its consent policy from this constant, so
// it never depends on an API or the database to know its own policy.
import measurementMode from "./lib/shipsite-measure-mode.js";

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

// POST /api/_site/events — the Worker-side gate in front of the page
// measurement inbox (owner-accounts.md "Events"). backend/events.mjs keeps
// the shape checks, the reserved-name 400, the per-visitor rate limit and
// the best-effort D1 insert; this wrapper applies the privacy policy before
// anything reaches storage:
// - the server-only funnel names (purchase, refund, checkout_started,
//   checkout_completed, checkout_expired, payment_failed) are refused with
//   400 reserved_event, before the probe drop, so Shipsite's own
//   checkout_completed check still gets the 400 it expects;
// - x-shipsite-probe: 1 (Shipsite's own checks) and props.probe=1 (the kit's
//   marking for automated visits) get a clean 2xx but are never persisted;
// - DNT: 1 and Sec-GPC: 1 are never recorded;
// - consent follows the site's measurement mode: "none" records nothing,
//   "session" records only consented visits (the kit sends sid only after
//   consent), "aggregate" records anonymous counts and never keeps a visit
//   id, so this site (aggregate) stores no sid at all;
// - props are reduced to the plan's whitelist: short validated
//   utm_source/utm_medium/utm_campaign/utm_content labels, kept only on
//   external entrances (props.entrance === true). Raw URLs, query strings
//   and user identifiers cannot survive: every other prop is dropped here.
// The route answers without the database: storage failures come back as
// stored:false inside a 2xx and the limiter fails open.
const WORKER_ONLY_EVENT_NAMES = new Set([
  "purchase", "refund", "checkout_started", "checkout_completed", "checkout_expired", "payment_failed",
]);
const EVENT_UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content"];
// The same short plain-label shape the checkout route validates attribution
// with — nothing that could carry a URL, a query string or an identifier.
const EVENT_UTM_LABEL_RE = /^[a-z0-9][a-z0-9_.-]{0,39}$/;

async function handleSiteEvents(request, env) {
  if (request.method !== "POST") return handleEvents(request, env);
  if ((request.headers.get("dnt") ?? "").trim() === "1" || (request.headers.get("sec-gpc") ?? "").trim() === "1") {
    return json({ ok: true, stored: false });
  }
  let body;
  try {
    body = await request.json();
  } catch {
    return errorJson("invalid_input", 400);
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) return errorJson("invalid_input", 400);
  if (WORKER_ONLY_EVENT_NAMES.has(body.name)) return errorJson("reserved_event", 400);
  const props = body.props && typeof body.props === "object" && !Array.isArray(body.props) ? body.props : {};
  if ((request.headers.get("x-shipsite-probe") ?? "").trim() === "1" || props.probe === 1 || props.probe === "1" || props.probe === true || body.probe === 1 || body.probe === "1") {
    return json({ ok: true, stored: false });
  }
  if (measurementMode === "none") return json({ ok: true, stored: false });
  const sid = typeof body.sid === "string" && body.sid ? body.sid.slice(0, 64) : "";
  if (measurementMode === "session" && !sid) return json({ ok: true, stored: false });
  const cleanProps = {};
  if (props.entrance === true) {
    for (const key of EVENT_UTM_KEYS) {
      const value = typeof props[key] === "string" ? props[key].trim().toLowerCase() : "";
      if (EVENT_UTM_LABEL_RE.test(value)) cleanProps[key] = value;
    }
  }
  const forward = new Request(request.url, {
    method: "POST",
    headers: eventForwardHeaders(request),
    body: JSON.stringify({
      name: body.name,
      path: sanitizedEventPath(body.path),
      props: cleanProps,
      sid: measurementMode === "session" ? sid : null,
    }),
  });
  return handleEvents(forward, env);
}

// Headers for the rebuilt inbox request: keep the rate-limit identity
// (x-shipsite-qa-visit, CF-Connecting-IP), drop the probe marker and the old
// body's length and type so the sanitized body defines them.
function eventForwardHeaders(request) {
  const headers = new Headers();
  for (const [name, value] of request.headers) {
    const lower = name.toLowerCase();
    if (lower === "content-length" || lower === "content-type" || lower === "x-shipsite-probe") continue;
    headers.set(name, value);
  }
  headers.set("Content-Type", "application/json");
  return headers;
}

// The page path only: no query string, no fragment; anything that does not
// look like a site path collapses to "/" so no raw URL is ever stored.
function sanitizedEventPath(value) {
  let path = typeof value === "string" ? value.split("?")[0].split("#")[0] : "";
  if (!path.startsWith("/")) path = `/${path}`;
  if (path.length > 1 && !/^[A-Za-z0-9._~\-/%]+$/.test(path.slice(1))) return "/";
  return path.slice(0, 200) || "/";
}

function jsonError(error, status) {
  return new Response(JSON.stringify({ error }), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
  });
}

// Shared helpers for the site's API routes: JSON answers, ids, cookies,
// session lookup and the D1 fixed-window rate limiter.

export function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      ...extraHeaders,
    },
  });
}

export function errorJson(code, status, detail) {
  return json(detail === undefined ? { error: code } : { error: code, detail }, status);
}

export function hexId(prefix, bytes = 8) {
  const b = new Uint8Array(bytes);
  crypto.getRandomValues(b);
  let out = prefix;
  for (const x of b) out += x.toString(16).padStart(2, "0");
  return out;
}

export function nowIso() {
  return new Date().toISOString();
}

export function parseCookies(request) {
  const header = request.headers.get("Cookie") ?? "";
  const out = {};
  for (const part of header.split(";")) {
    const at = part.indexOf("=");
    if (at > 0) out[part.slice(0, at).trim()] = decodeURIComponent(part.slice(at + 1).trim());
  }
  return out;
}

// The rate-limit key for one visitor. QA keys its per-visitor limit with the
// x-shipsite-qa-visit header on previews; use it instead of the address alone
// when present, so probes from one runner are not one giant shared bucket.
export function requestKey(request) {
  const qa = request.headers.get("x-shipsite-qa-visit");
  if (qa) return `qa:${qa}`;
  return request.headers.get("CF-Connecting-IP") ?? "unknown";
}

// Fixed-window counter in D1. Returns true when this call is over the limit.
export async function rateLimited(env, name, key, max, windowSeconds) {
  const bucket = `${name}:${key}`;
  const window = Math.floor(Date.now() / 1000 / windowSeconds);
  try {
    const row = await env.DB.prepare(
      `INSERT INTO rate_limits (bucket, window_start, count) VALUES (?1, ?2, 1)
       ON CONFLICT(bucket) DO UPDATE SET
         count = CASE WHEN window_start = excluded.window_start THEN count + 1 ELSE 1 END,
         window_start = excluded.window_start
       RETURNING count, window_start`
    ).bind(bucket, window).first();
    if (!row) return false;
    return row.window_start === window && row.count > max;
  } catch {
    // The limiter must never take the route down with it (fresh database
    // mid-migration): fail open, the quota meter still guards /api/generate.
    return false;
  }
}

// The signed-in user from the li_session cookie (sessions.id, 30 days).
export async function getSessionUser(env, request) {
  const sid = parseCookies(request).li_session;
  if (!sid) return null;
  const row = await env.DB.prepare(
    `SELECT u.id AS user_id, u.google_sub, u.email, u.tier, s.expires_at
     FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.id = ?1`
  ).bind(sid).first();
  if (!row) return null;
  if (new Date(row.expires_at).getTime() <= Date.now()) {
    await env.DB.prepare("DELETE FROM sessions WHERE id = ?1").bind(sid).run();
    return null;
  }
  return { sessionId: sid, userId: row.user_id, googleSub: row.google_sub, email: row.email, tier: row.tier };
}

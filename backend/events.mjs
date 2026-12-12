// POST /api/_site/events — the page-side measurement inbox (owner-accounts).
// Refuses the four names the Worker itself writes (purchase, refund,
// checkout_started, checkout_completed): a page event with those names would
// forge a revenue row, so it answers 400 reserved_event.

import { json, errorJson, hexId, nowIso, rateLimited, requestKey } from "./util.mjs";

const WORKER_ONLY = new Set(["purchase", "refund", "checkout_started", "checkout_completed"]);
const NAME_RE = /^[a-z][a-z0-9_.]{0,39}$/;

export async function handleEvents(request, env) {
  if (request.method !== "POST") return errorJson("method_not_allowed", 405);
  if (await rateLimited(env, "events", requestKey(request), 120, 60)) return errorJson("rate_limited", 429);
  let body;
  try {
    body = await request.json();
  } catch {
    return errorJson("invalid_input", 400);
  }
  const name = typeof body.name === "string" ? body.name : "";
  if (!NAME_RE.test(name)) return errorJson("invalid_input", 400);
  if (WORKER_ONLY.has(name)) return errorJson("reserved_event", 400);
  const path = typeof body.path === "string" && body.path ? body.path.slice(0, 200) : "/";
  const props = body.props && typeof body.props === "object" ? JSON.stringify(body.props).slice(0, 2000) : "{}";
  const sid = typeof body.sid === "string" && body.sid ? body.sid.slice(0, 64) : null;
  // Best-effort inbox: the page has already sent the event, so a storage
  // failure must never fail the visitor's request — acknowledge it either way.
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

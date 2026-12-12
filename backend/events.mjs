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

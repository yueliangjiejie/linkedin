// POST /api/_site/contact — the contact form's store (backend contract):
// validates the reply address, keeps 5 messages per visitor per hour, writes
// one shipsite_contact_messages row the Studio inbox reads.

import { json, errorJson, hexId, nowIso, rateLimited, requestKey } from "./util.mjs";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export async function handleContact(request, env) {
  if (request.method !== "POST") return errorJson("method_not_allowed", 405);
  if (await rateLimited(env, "contact", requestKey(request), 5, 3600)) return errorJson("rate_limited", 429);
  let body;
  try {
    body = await request.json();
  } catch {
    return errorJson("invalid_input", 400);
  }
  const email = typeof body.email === "string" ? body.email.trim() : "";
  const message = typeof body.message === "string" ? body.message.trim() : "";
  const name = typeof body.name === "string" ? body.name.trim().slice(0, 120) : "";
  if (!EMAIL_RE.test(email)) return errorJson("invalid_email", 400);
  if (!message) return errorJson("invalid_input", 400);
  const path = typeof body.path === "string" && body.path ? body.path.slice(0, 200) : "/contact/";
  await env.DB.prepare(
    "INSERT INTO shipsite_contact_messages (id, path, payload, created_at) VALUES (?1, ?2, ?3, ?4)"
  ).bind(hexId("msg", 8), path, JSON.stringify({ name, email, message }), nowIso()).run();
  return json({ ok: true });
}

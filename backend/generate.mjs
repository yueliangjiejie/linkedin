// POST /api/generate — the paid cloud rewrite lane (backend contract).
// Signed-in paid buyers only; every call is metered in usage_counters against
// the tier's monthly allowance before it reaches Gemini, and stored for 7
// days. Free visitors never call this: their scoring and rule-based rewrites
// run in the browser with no network call.

import { json, errorJson, hexId, nowIso, rateLimited, getSessionUser } from "./util.mjs";
import { allowanceFor, activeTier, periodFor } from "./billing.mjs";

const TASKS = new Set(["profile", "headline", "post", "experience"]);

function buildPrompt(task, section, text) {
  const job = {
    profile: "优化 LinkedIn 个人档案文案",
    headline: "优化 LinkedIn 个人标题（headline）",
    post: "优化 LinkedIn 帖子文案",
    experience: "优化 LinkedIn 工作经历描述",
  }[task] ?? "优化 LinkedIn 文案";
  return [
    `你是 LinkedIn 内容优化助手。任务：${job}${section ? `（部分：${section}）` : ""}。`,
    "要求：保留原事实，不编造数字或成果；用简体中文；去掉空洞的 AI 套话（赋能、抓手、闭环这类词）；句子具体、有证据感；长度与原文相近；只输出改写后的文本本身，不要解释、不要前后缀。",
    "用户文本：",
    text,
  ].join("\n");
}

export async function handleGenerate(request, env) {
  if (request.method !== "POST") return errorJson("method_not_allowed", 405);
  let body;
  try {
    body = await request.json();
  } catch {
    return errorJson("invalid_input", 400);
  }
  const user = await getSessionUser(env, request);
  if (!user) return errorJson("unauthorized", 401);
  if (await rateLimited(env, "genacct", user.userId, 30, 60)) return errorJson("rate_limited", 429);
  const { tier } = await activeTier(env, user);
  const allowance = await allowanceFor(env, tier);
  if (!allowance) return errorJson("upgrade_required", 402);
  if (!env.LLM_API_KEY) return errorJson("llm_api_not_connected", 503, "owner has not added LLM_API_KEY yet");
  const task = TASKS.has(body.task) ? body.task : null;
  const mode = typeof body.mode === "string" && body.mode ? body.mode.slice(0, 40) : "rewrite";
  const section = typeof body.section === "string" ? body.section.slice(0, 80) : "";
  const text = typeof body.text === "string" ? body.text : "";
  if (!task || !text.trim() || text.length > 5000) return errorJson("invalid_input", 400);
  const period = periodFor();
  const usedRow = await env.DB.prepare(
    "SELECT count FROM usage_counters WHERE visitor_key = '' AND user_id = ?1 AND period = ?2"
  ).bind(user.userId, period).first();
  const used = usedRow ? usedRow.count : 0;
  if (used >= allowance) return errorJson("quota_exceeded", 429, "monthly allowance used");
  const model = env.LLM_MODEL || "gemini-flash-latest";
  const base = env.LLM_BASE_URL || "https://generativelanguage.googleapis.com";
  let answer = "";
  try {
    const llm = await fetch(`${base}/v1beta/models/${model}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": env.LLM_API_KEY },
      body: JSON.stringify({ contents: [{ parts: [{ text: buildPrompt(task, section, text.trim()) }] }] }),
    });
    if (!llm.ok) return errorJson("llm_error", 502);
    const data = await llm.json();
    const parts = data?.candidates?.[0]?.content?.parts ?? [];
    answer = parts.map((part) => part.text ?? "").join("").trim();
  } catch {
    return errorJson("llm_error", 502);
  }
  if (!answer) return errorJson("llm_error", 502);
  await env.DB.prepare(
    `INSERT INTO usage_counters (visitor_key, user_id, period, count) VALUES ('', ?1, ?2, 1)
     ON CONFLICT(visitor_key, user_id, period) DO UPDATE SET count = count + 1`
  ).bind(user.userId, period).run();
  await env.DB.prepare(
    "INSERT INTO generations (id, user_id, mode, task, section, input_text, output_text, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)"
  ).bind(hexId("gen", 8), user.userId, mode, task, section, text, answer, nowIso()).run();
  return json({ text: answer, remaining: Math.max(0, allowance - (used + 1)) });
}

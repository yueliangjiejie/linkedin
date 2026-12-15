// /api/auth/* — the site's own Google sign-in (backend contract). The owner's
// Google client is not on the Worker yet, so every route answers its declared
// degraded shape: /config says sign_in_ready=false, /start sends the browser
// back once with an honest notice (never a 503), and the page keeps its
// checkout surface without any sign-in button until the keys arrive — the
// routes turn on by themselves the moment the secrets are added.

import { json, errorJson, hexId, nowIso, rateLimited, requestKey, getSessionUser, parseCookies } from "./util.mjs";
import { allowanceFor, activeTier, monthlyUsed } from "./billing.mjs";

// 登录后的返回路径（审计 W-1）：一个本站相对路径，或者一个以请求源开头的绝对 URL —— 两者都规范化为该源上的路径 + 查询字符串。其他任何内容（另一个主机、协议相对的 “//…” URL、反斜杠或编码斜杠转义）均为 null，登录将回退到 “/”，因此登录永远不会将浏览器弹出到本站之外。规则与 backend/pay.mjs 中结账的 keptPath 匹配，外加绝对同源形式。
function returnTarget(value, origin) {
  if (typeof value !== "string" || value.length === 0 || value.length > 512) return null;
  let path = value;
  if (/^https?:\/\//i.test(value)) {
    let parsed;
    try { parsed = new URL(value); } catch { return null; }
    if (parsed.origin !== new URL(origin).origin) return null;
    path = parsed.pathname + parsed.search;
  }
  // 一个前导 “/”，绝不使用 “//” 或 “/” 加反斜杠；任何地方都没有反斜杠、空格、控制字符或 %5C。
  if (!/^\/(?![\/\\])/.test(path) || /[\\\s\x00-\x1f\x7f]|%5c/i.test(path) || /^\/%2f/i.test(path)) return null;
  let resolved;
  try { resolved = new URL(path, origin); } catch { return null; }
  return resolved.origin === new URL(origin).origin ? resolved.pathname + resolved.search : null;
}

const RATES = {
  config: [60, 60],
  start: [10, 60],
  callback: [10, 60],
  me: [120, 60],
  logout: [10, 60],
};

function limited(env, request, name) {
  const [max, seconds] = RATES[name];
  return rateLimited(env, name, requestKey(request), max, seconds);
}

export function signInReady(env) {
  return Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
}

function wantsHtml(request) {
  return (request.headers.get("Accept") ?? "").includes("text/html");
}

function decodeIdToken(idToken) {
  try {
    const part = String(idToken).split(".")[1];
    const norm = part.replace(/-/g, "+").replace(/_/g, "/");
    const text = atob(norm + "=".repeat((4 - (norm.length % 4)) % 4));
    return JSON.parse(text);
  } catch {
    return null;
  }
}

export async function handleAuth(request, env, route) {
  const url = new URL(request.url);

  if (route === "/api/auth/config") {
    if (await limited(env, request, "config")) return errorJson("rate_limited", 429);
    return json({ sign_in_ready: signInReady(env) });
  }

  if (route === "/api/auth/google/start") {
    if (await limited(env, request, "start")) {
      if (wantsHtml(request)) return Response.redirect(new URL("/?sign_in=rate_limited", url.origin).toString(), 302);
      return errorJson("rate_limited", 429);
    }
    if (!signInReady(env)) {
      if (wantsHtml(request)) return Response.redirect(new URL("/?sign_in=google_auth_not_configured", url.origin).toString(), 302);
      return errorJson("google_auth_not_configured", 409);
    }
    // 返回路径包含在 state 中（审计 W-1）：从结账页面发送到此处的访客带有 ？returnTo=/pricing/（pay.mjs 旧的登录交接仍然发送 ？return=），回调函数将其返回到该页面，而不是首页。缺失或外部值保持旧的行为：返回 “/”。
    const back = returnTarget(url.searchParams.get("returnTo") ?? url.searchParams.get("return"), url.origin) ?? "/";
    const state = `${hexId("st", 16)}.${encodeURIComponent(back)}`;
    await env.DB.prepare("INSERT INTO oauth_states (state, created_at) VALUES (?1, ?2)").bind(state, nowIso()).run();
    const redirect = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    redirect.searchParams.set("client_id", env.GOOGLE_CLIENT_ID);
    redirect.searchParams.set("redirect_uri", `${url.origin}/api/auth/google/callback`);
    redirect.searchParams.set("response_type", "code");
    redirect.searchParams.set("scope", "openid email profile");
    redirect.searchParams.set("state", state);
    redirect.searchParams.set("prompt", "select_account");
    return Response.redirect(redirect.toString(), 302);
  }

  if (route === "/api/auth/google/callback") {
    if (await limited(env, request, "callback")) return errorJson("rate_limited", 429);
    const code = url.searchParams.get("code");
    const state = url.searchParams.get("state");
    if (!code || !state) return errorJson("invalid_state", 400);
    const used = await env.DB.prepare(
      "DELETE FROM oauth_states WHERE state = ?1 AND created_at > ?2"
    ).bind(state, new Date(Date.now() - 3600e3).toISOString()).run();
    if (!used.meta.changes) return errorJson("invalid_state", 400);
    if (!signInReady(env)) return errorJson("google_auth_not_configured", 409);
    let tokenResponse;
    try {
      tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          code,
          client_id: env.GOOGLE_CLIENT_ID,
          client_secret: env.GOOGLE_CLIENT_SECRET,
          redirect_uri: `${url.origin}/api/auth/google/callback`,
          grant_type: "authorization_code",
        }),
      });
    } catch {
      return errorJson("code_exchange_failed", 400);
    }
    if (!tokenResponse.ok) return errorJson("code_exchange_failed", 400);
    let token;
    try {
      token = await tokenResponse.json();
    } catch {
      return errorJson("code_exchange_failed", 400);
    }
    const payload = decodeIdToken(token.id_token);
    if (!payload?.sub || !payload?.email) return errorJson("code_exchange_failed", 400);
    const email = String(payload.email);
    await env.DB.prepare(
      `INSERT INTO users (id, google_sub, email, tier, created_at) VALUES (?1, ?2, ?3, 'free', ?4)
       ON CONFLICT(google_sub) DO UPDATE SET email = excluded.email`
    ).bind(hexId("usr", 8), payload.sub, email, nowIso()).run();
    const user = await env.DB.prepare("SELECT id FROM users WHERE google_sub = ?1").bind(payload.sub).first();
    const sessionId = hexId("sess", 16);
    const expiresAt = new Date(Date.now() + 30 * 86400000).toISOString();
    await env.DB.prepare("INSERT INTO sessions (id, user_id, expires_at) VALUES (?1, ?2, ?3)").bind(sessionId, user.id, expiresAt).run();
    // State 携带了登录的返回路径（“st….<encoded path>”）。这里会对照此源进行重新检查，因此只有本站上的路径才可能成为重定向目标（无开放重定向，审计 W-1）；来自早期格式 state 的剩余内容会安全地降级为 “/”。
    const back = returnTarget(decodeURIComponent(state.slice(state.indexOf(".") + 1)), url.origin) ?? "/";
    const target = new URL(back, url.origin);
    target.searchParams.set("signed_in", "1");
    return new Response(null, {
      status: 302,
      headers: {
        Location: target.toString(),
        "Set-Cookie": `li_session=${sessionId}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${30 * 86400}`,
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  }

  if (route === "/api/auth/me") {
    if (await limited(env, request, "me")) return errorJson("rate_limited", 429);
    const user = await getSessionUser(env, request);
    if (!user) return json({ signed_in: false });
    const { tier } = await activeTier(env, user);
    return json({
      signed_in: true,
      user: {
        email: user.email,
        tier,
        generation_allowance: await allowanceFor(env, tier),
        generation_used: await monthlyUsed(env, user.userId),
      },
    });
  }

  if (route === "/api/auth/logout") {
    if (await limited(env, request, "logout")) return errorJson("rate_limited", 429);
    const sid = parseCookies(request).li_session;
    if (!sid) return errorJson("unauthorized", 401);
    const row = await env.DB.prepare("SELECT id FROM sessions WHERE id = ?1").bind(sid).first();
    if (!row) return errorJson("unauthorized", 401);
    await env.DB.prepare("DELETE FROM sessions WHERE id = ?1").bind(sid).run();
    return json({ ok: true }, 200, {
      "Set-Cookie": "li_session=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0",
    });
  }

  return errorJson("not_found", 404);
}

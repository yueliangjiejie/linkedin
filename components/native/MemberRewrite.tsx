"use client";

import { useState } from "react";
import type { TaskId } from "@/lib/ui-strings";
import { usePlan } from "./usePlan";

export default function MemberRewrite({ text, task, language, copyText }: {
  text: string; task: TaskId | "strategy"; language: "en" | "zh"; copyText: (value: string) => Promise<boolean>;
}) {
  const { plan } = usePlan();
  const zh = language === "zh";
  const home = zh ? "/zh/" : "/";
  const [output, setOutput] = useState(language);
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [balance, setBalance] = useState<number>();
  const strategy = task === "strategy";
  if (strategy && !plan?.paid) return <a className="ss-secondary" data-shipsite-cta="" data-shipsite-moment="calendar" href={home + "pricing/"}>
      {zh ? "查看会员套餐，解锁 AI 内容策略" : "See plans for a personalized AI strategy"}
    </a>;
  if (!plan) return null;
  if (!plan.paid) {
    if (!plan.signedIn && plan.signInReady) {
      return <a className="ss-secondary" target="_blank" rel="noopener" href={"/api/auth/google/start?return=" + encodeURIComponent(home)}>
        {zh ? "登录后使用会员改写" : "Sign in to use member rewrites"}
      </a>;
    }
    return plan.checkoutReady ? <a href={home + "pricing/"}>{zh ? "查看 AI 改写套餐" : "See AI rewrite plans"}</a> : null;
  }
  const remaining = balance ?? Math.max(0, plan.limits.cloud_generation - plan.used.cloud_generation);
  async function run() {
    setBusy(true);
    setMessage("");
    try {
      const res = await fetch("/api/generate", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, task, language: output }),
      });
      const data = await res.json();
      if (res.ok && data.text) {
        setAnswer(data.text);
        setBalance(data.remaining);
      } else if (data.error === "prompt_blocked") {
        setMessage(zh ? "内容未通过安全检查，请修改后重试。未扣额度。" : "This draft did not pass the safety check. Please revise it. No credit was used.");
      } else if (data.error === "prompt_review" || data.error === "scan_unavailable") {
        setMessage(zh ? "安全检查暂未通过，请稍后重试。未扣额度。" : "The safety check is pending or unavailable. Try again later. No credit was used.");
      } else if (data.error === "quota_exceeded") {
        setBalance(0);
      } else if (res.status === 401 || res.status === 402) {
        setMessage(zh ? "请重新登录并检查订阅状态。" : "Sign in again and check your subscription.");
      } else {
        setMessage(zh ? "生成失败，请稍后再试。" : "Generation failed. Please try again later.");
      }
    } catch {
      setMessage(zh ? "网络异常，请刷新查看剩余额度。" : "Connection lost. Refresh to check your balance.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="score-card" data-member-rewrite="">
      <h2>{zh ? (strategy ? "AI 内容策略" : "会员 AI 改写") : (strategy ? "AI content strategy" : "AI rewrite")}</h2>
      <p>{zh ? "本月剩余次数" : "AI credits left this month"} · {remaining}</p>
      {plan.provider ? <>
        <label className="score-label" htmlFor="rewrite-language">{zh ? "输出语言" : "Output language"}</label>
        <select className="score-select" id="rewrite-language" disabled={busy} value={output}
          onChange={e => { setOutput(e.target.value === "zh" ? "zh" : "en"); setMessage(""); }}>
          <option value="en">English</option>
          <option value="zh">中文</option>
        </select>
        <p>{zh ? "原文先由 Waffo 安全检查，通过后才发给模型，成功后使用一次额度。" : "Waffo checks your draft for safety before it goes to the AI provider. Each successful request uses one credit."}{" "}
          <a href={home + "privacy/"} target="_blank" rel="noopener">{zh ? "隐私政策" : "Privacy policy"}</a>
        </p>
        {text.length > 5000 && <p>{zh ? "请缩短到 5000 字符以内。" : "Shorten your text to 5,000 characters or fewer."}</p>}
        <button type="button" className="ss-secondary" disabled={busy || !remaining || text.length > 5000} onClick={run}>
          {busy ? (zh ? (strategy ? "生成中…" : "改写中…") : (strategy ? "Planning…" : "Rewriting…")) : (zh ? (strategy ? "生成 AI 策略" : "用 AI 改写") : (strategy ? "Create AI strategy" : "Rewrite with AI"))}
        </button>
      </> : <p>{zh ? "模型暂时不可用。" : "AI rewrites are temporarily unavailable."}</p>}
      {answer && <>
        <p data-ai-output="" style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{answer}</p>
        <button type="button" className="ss-secondary" onClick={async () => setMessage(await copyText(answer)
          ? (zh ? "已复制" : "Copied") : (zh ? "请手动复制" : "Please copy manually"))}>
          {zh ? "复制 AI 版本" : "Copy AI draft"}
        </button>
      </>}
      <p role="status">{message}</p>
    </section>
  );
}

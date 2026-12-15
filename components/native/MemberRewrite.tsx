"use client";

import { useState } from "react";
import type { TaskId } from "@/lib/ui-strings";
import { usePlan } from "./usePlan";

export default function MemberRewrite({ text, task, language, copyText }: {
  text: string; task: TaskId; language: "en" | "zh"; copyText: (value: string) => Promise<boolean>;
}) {
  const { plan } = usePlan();
  const zh = language === "zh";
  const home = zh ? "/zh/" : "/";
  const [output, setOutput] = useState(language);
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [balance, setBalance] = useState<number>();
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
      } else if (data.error === "quota_exceeded") {
        setBalance(0);
      } else if (res.status === 401 || res.status === 402) {
        setMessage(zh ? "请重新登录并检查订阅状态。" : "Sign in again and check your subscription.");
      } else {
        setMessage(zh ? "改写失败，请稍后再试。" : "Rewrite failed. Please try again later.");
      }
    } catch {
      setMessage(zh ? "网络异常，请刷新查看剩余额度。" : "Connection lost. Refresh to check your balance.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="score-card" data-member-rewrite="">
      <h2>{zh ? "会员 AI 改写" : "AI rewrite"}</h2>
      <p>{zh ? "本月剩余次数" : "Rewrites left this month"} · {remaining}</p>
      {plan.provider ? <>
        <label className="score-label" htmlFor="rewrite-language">{zh ? "输出语言" : "Output language"}</label>
        <select className="score-select" id="rewrite-language" disabled={busy} value={output}
          onChange={e => { setOutput(e.target.value === "zh" ? "zh" : "en"); setMessage(""); }}>
          <option value="en">English</option>
          <option value="zh">中文</option>
        </select>
        <p>{zh ? "点击后会将原文发送到模型服务，成功后使用一次额度。" : "Send your original text to the AI provider. Each successful rewrite uses one credit."}{" "}
          <a href={home + "privacy/"} target="_blank" rel="noopener">{zh ? "隐私政策" : "Privacy policy"}</a>
        </p>
        {text.length > 5000 && <p>{zh ? "请缩短到 5000 字符以内。" : "Shorten your text to 5,000 characters or fewer."}</p>}
        <button type="button" className="ss-secondary" disabled={busy || !remaining || text.length > 5000} onClick={run}>
          {busy ? (zh ? "改写中…" : "Rewriting…") : (zh ? "用 AI 改写" : "Rewrite with AI")}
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

"use client";

import { useState } from "react";
import { SiteFooter, SiteHeader, SkipLink } from "@/components/site/SiteChrome";
import { pageLanguage } from "@/lib/i18n";
import { track } from "@/lib/shipsite-events";
import type { NativeRouteProps } from "./registry";
import MemberRewrite from "./MemberRewrite";
import styles from "./CalendarPage.module.css";

const goals = [
  ["Find clients", "吸引客户", "Invite readers to share a brief.", "邀请读者分享项目需求。"],
  ["Build authority", "建立专业影响力", "Ask peers where they disagree.", "请同行补充不同观点。"],
  ["Find a job", "寻找工作", "Link to a relevant portfolio sample.", "附上对应的作品链接。"],
  ["Attract talent", "招募人才", "Invite a question about the team.", "邀请候选人提问。"],
  ["Grow a readership", "积累读者", "Ask what to cover next.", "请读者投票选择下期主题。"],
];

export default function CalendarPage({ route, config }: NativeRouteProps) {
  const language = pageLanguage(route.path);
  const zh = language === "zh";
  const home = zh ? "/zh/" : "/";
  const [plan, setPlan] = useState<{ brief: string; days: string[]; intro: string; action: string }>();
  const fields = zh ? ["你的专长", "希望触达的人", "希望帮他们达成的结果", "开始日期"]
    : ["Your specialty", "Your audience", "Outcome you help them achieve", "Start date"];
  const examples = zh ? ["景观设计", "开发商", "降低维护成本"] : ["Landscape design", "Developers", "Reduce maintenance costs"];
  const now = new Date();
  const today = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  return <>
    <SkipLink /><SiteHeader config={config} />
    <main id="main" className={styles.page}>
      <strong>{zh ? "个人品牌规划" : "PERSONAL BRAND PLANNER"}</strong>
      <h1>{zh ? "30 天领英内容日历" : "30-day LinkedIn content calendar"}</h1>
      <p>{zh ? "免费生成可下载的定位和选题模板。无需登录，输入内容留在浏览器内，除非你主动使用会员 AI。" : "Create a positioning statement and 30 dated writing prompts. The free template runs in your browser. Only the optional member AI sends your brief for processing."}</p>
      <form onChange={() => setPlan(undefined)} onSubmit={event => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const [skill, audience, outcome, start] = fields.map(field => String(data.get(field)).trim());
        const goal = goals[Number(data.get("goal"))];
        const intro = zh ? `我用${skill}帮助${audience}实现${outcome}。` : `I help ${audience} achieve this goal through ${skill} — ${outcome}.`;
        const topics = zh ? [skill, audience+"的常见难题", outcome, skill+"的预算取舍", audience+"的决策标准"] :
          [skill, "challenges facing "+audience, "the goal of “"+outcome+"”", "budget trade-offs in "+skill, "decision criteria for "+audience];
        const angles = zh ? ["澄清一个误区","列出三步清单","对比两种方案","分享一次真实教训","演示一个自查方法","发起同行讨论"] :
          ["Challenge a myth about", "Give a three-step checklist for", "Compare two approaches to", "Share a lesson learned about", "Show a quick way to assess", "Start a debate about"];
        const days = angles.flatMap((angle,i) => topics.map((topic,j) => {
          const date = new Date(start);
          date.setUTCDate(date.getUTCDate()+i*5+j);
          return date.toISOString().slice(0,10)+" · "+(zh ? topic+" — "+angle : angle+" "+topic);
        }));
        setPlan({ brief: intro+"\n"+goal[zh ? 1 : 0], days, intro, action: goal[zh ? 3 : 2] });
        track("calendar_complete", { task: "calendar" });
      }}>
        {fields.map((field,i) => <label key={field}>{field}
          <input name={field} required type={i===3 ? "date" : "text"} placeholder={examples[i]}
            maxLength={100} pattern={i===3 ? undefined : ".*\\S.*"} defaultValue={i===3 ? today : undefined} />
        </label>)}
        <label>{zh ? "目标" : "Goal"}<select name="goal">{goals.map((g,i) => <option key={i} value={i}>{g[zh ? 1 : 0]}</option>)}</select></label>
        <button className="ss-primary">{zh ? "生成免费日历" : "Build my free calendar"}</button>
      </form>
      {plan && <section aria-label={zh ? "日历" : "Calendar"}>
        <h2>{zh ? "你的定位" : "Your positioning"}</h2>
        <p role="status">{plan.intro}</p>
        <p>{zh ? "建议的行动引导" : "Suggested call to action"} · {plan.action}</p>
        <a className="ss-secondary" download="linkedin-calendar.txt" href={"data:text/plain;charset=utf-8,"+encodeURIComponent([plan.brief,plan.action,...plan.days].join("\n"))}>{zh ? "下载 30 天日历" : "Download all 30 days"}</a>
        <p>{zh ? "会员可按以上定位生成个性化策略和开场句，成功扣一次额度。" : "Members can turn this brief into a tailored strategy with opening lines for one AI credit."}</p>
        <MemberRewrite task="strategy" text={plan.brief} language={language} copyText={async text => {
          try { await navigator.clipboard.writeText(text); return true; } catch { return false; }
        }} />
        <ol>{plan.days.map(day => <li key={day}>{day}</li>)}</ol>
      </section>}
      <h2>{zh ? "一周怎么安排？" : "How often should you post?"}</h2>
      <p>{zh ? "先每周选三个题目。周一讲客户难题，周三拆解方法，周五邀请讨论。用真实经历补充细节，每周根据有效对话调整选题。" : "Try three prompts a week. Explain a client problem on Monday, walk through a decision on Wednesday and invite feedback on Friday. Keep the other prompts in reserve. Review which topics led to useful conversations each week."}</p>
      <a href={home+"#tool"}>{zh ? "检查帖子草稿" : "Review a post draft"}</a> · <a href={home+"profile/"}>{zh ? "优化个人主页" : "Update your profile"}</a>
    </main>
    <SiteFooter config={config} />
  </>;
}

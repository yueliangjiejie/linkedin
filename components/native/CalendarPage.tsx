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

const workedExample = {
  statement: {
    en: "I help property developers reduce long-term maintenance costs through landscape design.",
    zh: "我通过景观设计，帮助开发商降低项目的长期维护成本。",
  },
  week: [
    { date: "2026-12-21", dayEn: "Mon", dayZh: "周一", en: "Challenge a myth about low-maintenance design — open with the most expensive garden you have ever been asked to fix.", zh: "打破一个误区：低维护不等于不维护——从你接手过最贵的花园讲起。" },
    { date: "2026-12-23", dayEn: "Wed", dayZh: "周三", en: "A three-step checklist for reviewing a planting plan before construction starts.", zh: "一份三步清单：开工前怎么检查种植方案。" },
    { date: "2026-12-25", dayEn: "Fri", dayZh: "周五", en: "Compare two approaches: hardscape-first versus planting-first, and what each does to year-five costs.", zh: "对比两种思路：先硬质景观还是先种植，第五年的维护成本差别在哪。" },
    { date: "2026-12-28", dayEn: "Mon", dayZh: "周一", en: "Share a lesson learned from a project where the maintenance budget was cut halfway through.", zh: "分享一次教训：项目做到一半，维护预算被砍了怎么办。" },
    { date: "2026-12-30", dayEn: "Wed", dayZh: "周三", en: "Show a quick way to estimate what a planting scheme will cost to maintain five years on.", zh: "演示一个快速估算方法：一套种植方案五年后要花多少钱维护。" },
    { date: "2027-01-01", dayEn: "Fri", dayZh: "周五", en: "Start a debate: should developers treat landscape as marketing spend or as an asset?", zh: "发起讨论：景观是营销开支，还是资产？" },
    { date: "2027-01-04", dayEn: "Mon", dayZh: "周一", en: "Answer the question clients ask most — what lower maintenance costs means in real numbers.", zh: "回答客户最常问的问题：「降低维护成本」落到数字上是什么样。" },
  ],
  themes: [
    { nameEn: "Proof week", nameZh: "证明周", en: "Show instead of claim: before-and-after numbers, a screenshot, a short client story, or a lesson that cost you something. One proof post earns more trust than five promises.", zh: "展示而非宣称：前后对比的数字、一张截图、一个简短的客户故事，或一次让你付出代价的教训。一条证明帖比五句承诺更能带来信任。" },
    { nameEn: "Process week", nameZh: "方法周", en: "Teach the how: checklists, decision criteria, the questions you ask before starting, the trade-offs you weigh. These are the posts people save and share.", zh: "讲清方法：清单、判断标准、开工前会问的问题、权衡过的取舍。这类帖子最常被收藏和转发。" },
    { nameEn: "Opinion week", nameZh: "观点周", en: "Take a side: where you disagree with common practice, what you would stop doing, what you would never recommend. Not every opinion lands, but a respectful, specific one is why people follow you.", zh: "亮出立场：你在哪些地方不认同行业惯例、哪些事你会停掉、哪些做法你绝不推荐。观点未必每次都对，但克制而具体的立场，是别人关注你的理由。" },
  ],
  faq: [
    {
      qEn: "What time of day should the three posts go out?",
      qZh: "三条帖子应该几点发？",
      aEn: "The slot you can keep beats the theoretically perfect one. Mornings on workdays usually get more interaction because people browse between meetings, but a posting schedule you actually keep — the same three days each week, roughly the same hour — outperforms one you keep shifting. Fix the days first; refine the hour once you can see which slots reliably start conversations.",
      aZh: "能坚持的时段比理论上的最佳时段更重要。工作日上午通常互动更好，因为大家在会议间隙刷领英；但一个你真正每周固定执行的时段——同样三天、大致同一时间——胜过不断挪动的完美时段。先固定三天，等你能看出哪一档稳定引发对话，再微调具体时间。",
    },
    {
      qEn: "I missed a week — or a month. How do I restart?",
      qZh: "断更了一周甚至一个月，怎么重启？",
      aEn: "Restart at three posts, not at day one. Shift the remaining dated topics forward instead of trying to catch up on backdated ideas; the dates are anchors, not debts. If you can see a trip or a crunch coming, write one extra post the week before and let the rhythm pause for exactly the planned gap. Announcing the break is optional — resuming is not.",
      aZh: "从每周三条重启，而不是从第一天重来。把剩下的带日期选题整体顺延，不要试图补发过期选题——日期是锚点，不是欠债。如果已知要出差或赶项目，提前一周多写一条备用，让节奏正好按计划停一段。要不要宣布暂停随你，恢复更新则没有商量余地。",
    },
    {
      qEn: "How do I download the calendar?",
      qZh: "怎么下载这份日历？",
      aEn: "Fill in the four fields above, pick your goal, and press the build button. The download link appears next to your positioning statement: one plain-text file with the brief, the suggested call to action and all 30 dated topics, editable in any text editor. Generating it sends nothing anywhere, and you can rebuild the calendar with different inputs as often as you like.",
      aZh: "填好上面的四个字段、选好目标，点生成按钮。下载链接会出现在你的定位声明旁边：一个纯文本文件，包含定位、建议的行动引导和全部 30 条带日期选题，任何文本编辑器都能改。生成过程不发送任何数据，你随时可以换输入重新生成。",
    },
  ],
} as const;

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
      <p>{zh ? "免费生成定位声明和 30 天带日期选题，一键下载。全程在你的浏览器内运行，无需登录，除非你主动使用会员 AI。" : "Create a positioning statement and 30 dated writing prompts, then download them free — everything runs in your browser, no sign-up, and only the optional member AI sends your brief anywhere."}</p>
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
      <h2>{zh ? "领英多久发一次合适？" : "How often should you post on LinkedIn?"}</h2>
      <p>{zh ? "先说结论：对大多数职场人，每周三条是能长期坚持的节奏。周一、周三、周五各一条，每条只讲一个观点，间隔够短让别人记得你，也留得出时间去做帖子里说的正事。上面的规划器默认就按这个节奏生成带日期的选题。" : "Three posts a week is the honest answer to how often to post on LinkedIn for most professionals. A Monday, Wednesday and Friday rhythm gives each post a clear slot, keeps the gaps short enough that people still remember you, and leaves time to do the work your posts describe. It is the default schedule the planner above builds into your calendar."}</p>
      <p>{zh ? "能不能每天发？可以，前提是每条都真的有用。真正伤害主页的不是一周三条而不是五条，而是为了凑数发水帖、第三周耗尽热情、然后消失两个月。能坚持半年的领英发帖节奏，好过三周就放弃的宏大计划。如果三条吃力，先从两条开始，第一个月跑顺再加。" : "Can you post daily? Some people do, and it works while every post is genuinely useful. What damages a profile is not three posts a week instead of five — it is posting filler to hit a number, burning out in week three, and then going quiet for two months. A LinkedIn posting schedule you keep for six months beats an ambitious one you abandon in three weeks. If three feels heavy, start with two and add the third once the first month feels routine."}</p>
      <p>{zh ? "发帖时间比频率更少被讨论：工作日上午通常互动更好，但一个你能每周固定执行的时段，胜过理论上最佳却不断挪动的时段。先固定三天，再根据哪一档稳定引发对话微调时间。" : "Timing matters less than rhythm: mornings on workdays usually get more interaction, but a slot you actually keep beats a theoretically perfect one you keep moving. Fix the three days first, then refine the hour once you can see which slots reliably start conversations."}</p>
      <p>{zh ? "无论选哪种节奏，按月复盘而不是按日焦虑：哪些帖子引发了有效对话、哪些被忽略、选题是否仍指向你想被记住的方向。先调整选题结构，频率本身可以不动。" : "Whichever rhythm you pick, review it monthly rather than daily: which posts started useful conversations, which were ignored, and whether the topics still match what you want to be known for. Adjust the mix of topics first; the frequency itself can stay."}</p>
      <h2>{zh ? "示例：一条定位声明变成前 7 条带日期选题" : "Worked example: one positioning statement becomes your first 7 posts"}</h2>
      <p>{zh ? "看看规划器如何把一条定位声明展开成具体选题。以下面这条为例——它和上面工具从四个输入生成的句式相同：" : "Here is how the planner turns one positioning statement into dated topics. Take this statement — it has the same shape the tool above generates from your four answers:"}</p>
      <p><em>{zh ? workedExample.statement.zh : workedExample.statement.en}</em></p>
      <p>{zh ? "按周一、周三、周五的节奏，前七条选题是：" : "Dated on a Monday, Wednesday and Friday rhythm, the first seven posts look like this:"}</p>
      <ul>{workedExample.week.map(d => <li key={d.date}>{d.date}（{zh ? d.dayZh : d.dayEn}）· {zh ? d.zh : d.en}</li>)}</ul>
      <p>{zh ? "看结构而不只是看内容：每条帖子只取声明里的一个窄切面，再补一个具体细节。七条之后，读者能说出你做什么、帮谁、怎么做——这正是定位声明的用途。规划器把你的输入变成 30 天带日期选题时，走的就是同一条路。" : "Read the pattern rather than the landscaping: each post takes one narrow slice of the statement and adds one specific detail. Seven posts in, a visitor can say what you do, who you help, and how — which is exactly what a positioning statement is for. It is the same movement the planner makes when it turns your answers into 30 day LinkedIn post ideas with dates attached."}</p>
      <p>{zh ? "换掉行业词就能复用：把「景观设计」换成你的专长、「开发商」换成你的受众，七条骨架不变，素材自动换成你自己的。" : "Reuse the skeleton by swapping the nouns: replace landscape design with your specialty and developers with your audience, and the seven structures stay while the material becomes yours."}</p>
      <h2>{zh ? "填满整月：证明周、方法周、观点周" : "Fill the month: proof, process and opinion weeks"}</h2>
      <p>{zh ? "第一周半之后，在三个周主题之间轮换，整月选题就不会重复：" : "After the first week and a half, rotate three weekly themes so the month never repeats itself:"}</p>
      <ul>{workedExample.themes.map(t => <li key={t.nameEn}><strong>{zh ? t.nameZh : t.nameEn}</strong>{zh ? "：" : " — "}{zh ? t.zh : t.en}</li>)}</ul>
      <p>{zh ? "每个主题写三条就是九条，加上前面七条示例，再留两三条给当周真实发生的事，30 天选题就齐了——全程不必对着空白页硬想。周主题的轮换，正是把发帖节奏落到具体日期上的办法。" : "Three posts per theme fills nine slots; the seven worked-example posts above and two or three posts reacting to whatever actually happened that week complete the month. That is a full set of 30 day LinkedIn post ideas assembled without ever starting from a blank page — and the weekly rotation is what turns a posting schedule into dates you can hold yourself to."}</p>
      <h2>{zh ? "用首页免费评分器逐条改写" : "Rewrite each draft with the free scorer"}</h2>
      <p>{zh ? "选题不是成品。动笔时，把每条草稿粘贴到" : "A prompt is not a post. When you sit down to write, paste each draft into "}<a href={home+"#tool"}>{zh ? "首页的免费评分器" : "the free scorer on the homepage"}</a>{zh ? "。评分在浏览器内运行，逐项检查草稿，并对标题、第一行和发现的弱点给出具体改写建议。改掉标记的句子，重新评分，再写下一条。无需注册，不限次数，文本不出你的设备。" : " — it runs in your browser, scores the draft item by item, and suggests concrete rewrites for the headline, the opening line and the weak spots it finds. Fix the flagged lines, re-score, and move on to the next prompt. No sign-up, unlimited runs, and the text never leaves your device."}</p>
      <p>{zh ? "顺手把个人主页放进同一次检查：选题要能转化，点进你名字的人得看到与帖子一致的专业标题和简介。" : "While you are there, put your profile through the same review: the prompts only convert if a person clicking your name finds a headline and an About section that match the posts. "}<a href={home+"profile/"}>{zh ? "主页清单" : "The profile checklist"}</a>{zh ? "会逐项带你过一遍。如果想让 AI 把评分后的草稿直接变成可发布的成稿，那是会员功能，价格见" : " walks through that field by field. If you would rather have AI turn a scored draft into publish-ready copy, that is the paid member feature — the plan prices live on "}<a href={home+"pricing/"}>{zh ? "站内套餐表" : "the pricing page"}</a>{zh ? "；免费评分不依赖它。" : ", and the free scoring never requires it."}</p>
      <p><a href={home+"#tool"}>{zh ? "打开免费评分器" : "Open the free scorer"}</a> · <a href={home+"profile/"}>{zh ? "逐项检查主页" : "Review your profile field by field"}</a></p>
      <h2>{zh ? "领英内容日历常见问题" : "LinkedIn content calendar FAQ"}</h2>
      {workedExample.faq.map(f => <div key={f.qEn}>
        <h3>{zh ? f.qZh : f.qEn}</h3>
        <p>{zh ? f.aZh : f.aEn}</p>
      </div>)}
    </main>
    <SiteFooter config={config} />
  </>;
}

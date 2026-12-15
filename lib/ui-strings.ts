/**
 * Every word this site's own code writes for a visitor lives here, keyed.
 * Pages pass uiStringsFor(language) into client tools as props; a client
 * component never hardcodes a visitor-facing string.
 */

export type DimId =
  | "avatar"
  | "headline"
  | "summary"
  | "keywords"
  | "experience"
  | "hooks"
  | "ai"
  | "complete";

export type TaskId = "profile" | "company" | "post";

export type ReasonCode =
  | "headline-thin"
  | "headline-novalue"
  | "headline-long"
  | "summary-short"
  | "summary-long"
  | "summary-nonumbers"
  | "summary-greeting"
  | "keywords-missing"
  | "keywords-few"
  | "experience-none"
  | "experience-duties"
  | "experience-noresults"
  | "hooks-greeting"
  | "hooks-announce"
  | "hooks-wall"
  | "ai-buzz"
  | "ai-parallel"
  | "ai-template"
  | "complete-numbers"
  | "complete-keywords"
  | "complete-headline"
  | "complete-hook"
  | "complete-ai"
  | "complete-length";

const zh = {
  skipLink: "跳到主内容",
  menu: "菜单",
  headerCta: "粘贴文本，开始免费评分",

  docBackToTool: "回到评分卡，免费再测一次",

  contactFormAria: "给站长留言",
  contactName: "怎么称呼你",
  contactEmail: "回复用邮箱",
  contactMessage: "想说什么",
  contactEmailInvalid: "邮箱格式不正确",
  contactSubmit: "发送留言",
  contactPending: "正在发送…",
  contactMissing: "请先填写或修正：",
  contactWorking: "正在发送留言…",
  contactSent: "留言已发送，站长一般两个工作日内回复。",
  contactError: "发送失败，请检查邮箱格式后重试。",
  contactNetwork: "网络暂时不通，请稍后再试一次。",

  pricingToggleAria: "结算周期",
  pricingMonth: "月付",
  pricingYear: "年付",
  plansComingSoon: "即将上线，暂不可购买",
  plansProTeamPrefix: "专业版与团队版",
  paymentMarks: "支持的付款方式：信用卡（Visa / Mastercard）、支付宝、微信支付",
  realResultsNote: "近 7 天有 {n} 次真实评分结果。",

  tasks: {
    profile: "个人主页",
    company: "公司主页",
    post: "帖子",
  } as Record<TaskId, string>,

  toolLabel: "LinkedIn 优化评分卡",
  taskLabel: "优化对象",
  textLabel: "粘贴要优化的文本",
  textPlaceholder: "把个人简介、专业标题或帖子全文粘到这里，中英文都可以",
  charCount: "{n} 字",

  notReadyLabel: "先粘贴要优化的文本",
  notReadyHint: "先粘贴要优化的文本，再开始逐项评分。",
  startLabel: "开始免费评分",
  workingLabel: "正在逐项评分…",
  againLabel: "重新评分",
  retryLabel: "重试",

  exampleLabel: "填入示例文本",
  exampleCredit: "示例文本由本站撰写，可直接使用。",
  exampleText:
    "深耕 B2B 出海营销 8 年。带领 3 人团队把官网自然流量从 0 做到每月 8 万次访问，客户续约率 92%。擅长 SEO、LinkedIn 内容矩阵与品牌定位，服务过 20 家 SaaS 企业。致力于用数据驱动增长，让每一次发布都有据可依。",

  progressLabel: "评分进度",
  workingStatus: "正在检查：{label}（{n}/{total}）",
  doneStatus: "评分完成，总分 {total} 分。",

  errorLead: "评分时出现问题",
  errorBody: "这次检查没有完成。你的文本还在页面上，点「重试」再算一次。",
  resultAria: "评分卡与改写对照",
  scoreLabel: "总分",
  priorityLine: "下一步先改「{label}」，提分最快。",
  perfectNote: "这一段没有触发扣分项；对照改写建议都已达标，可以下载报告，也可以继续润色。",

  copyLabel: "复制",
  draftTitle: "全文草稿",
  originalTitle: "原文（未找到可自动修改的内容）",
  copyDraft: "复制全文",
  copyFailed: "复制失败，请手动选择文本。",
  copiedLabel: "已复制",
  copyAria: "复制「{label}」的改写对照",
  copyFailed: "复制失败，请手动选择文本复制。",
  fromLabel: "原文",
  toLabel: "改后",
  fromLine: "原文：{value}",
  toLine: "改后：{value}",
  rewriteTitle: "改写对照",

  downloadLabel: "下载评分报告（.md）",
  metaNote: "评分按本页公开的规则在你的浏览器内完成，文本没有上传。",
  reportHeading: "LinkedIn 优化评分卡",
  reportTask: "优化对象：{label}",
  reportTotal: "总分：{total} / 100",
  reportPriority: "下一步先改：{label}",
  reportTimeLabel: "生成时间",
  reportDimLine: "## {label}：{score} / {max}",
  reportTimeLine: "{label}：{time}",
  reportNote: "评分按本站公开规则在浏览器内完成，文本未上传。",

  dims: {
    avatar: { label: "头像与封面", max: 15 },
    headline: { label: "专业标题", max: 12 },
    summary: { label: "个人简介", max: 15 },
    keywords: { label: "核心关键词", max: 12 },
    experience: { label: "经历与技能", max: 12 },
    hooks: { label: "帖子钩子", max: 12 },
    ai: { label: "去 AI 味", max: 12 },
    complete: { label: "档案完整度", max: 10 },
  } as Record<DimId, { label: string; max: number }>,

  avatarNote: "需在 LinkedIn 上人工核对，不计入本次扣分。",
  avatarChecklist: "自查三点：封面不是默认模板；头像清晰、只放一个人；封面与头像色调统一。",
  keywordsFound: "检测到的领域词：{list}。",
  listSeparator: "、",

  reasons: {
    "headline-thin": "标题只有职位名，看不出你帮谁、解决什么问题。",
    "headline-novalue": "标题缺一句「为谁做什么」的价值主张，招聘方扫一眼抓不到重点。",
    "headline-long": "标题偏长，搜索结果里会被截断；用「｜」把职位和价值主张分开。",
    "summary-short": "正文太短，第一个数字成果和关键词都还没出现。",
    "summary-long": "正文偏长，重点容易被淹没；把最有说服力的两三句提到最前面。",
    "summary-nonumbers": "全文没有一个具体数字，说服力弱；加一个「从 A 做到 B」的成果。",
    "summary-greeting": "开头是寒暄或自我介绍套话，读者会直接跳过。",
    "keywords-missing": "没检测到行业搜索词；招聘方和客户靠关键词找到你。",
    "keywords-few": "领域词偏少，再放 1–2 个你所在行业的搜索词。",
    "experience-none": "文本里没有经历或成果句；逐条经历请在 LinkedIn「经历」栏逐项优化。",
    "experience-duties": "只有职责清单，没有结果；把「负责什么」改成「改变了什么」。",
    "experience-noresults": "有动作但没有量化的结果，补上幅度、时长或对比。",
    "hooks-greeting": "帖子以寒暄开头，第一行没有钩子，刷到的人不会展开。",
    "hooks-announce": "开头是「分享/聊聊」式宣告，先给结论或悬念，再讲经过。",
    "hooks-wall": "首行太长，信息流里会被折叠；把第一行压到一句话以内，留出悬念。",
    "ai-buzz": "套话「{w}」读者会直接跳过；换成具体的事实、数字或例子。",
    "ai-parallel": "一长串并列短语是典型 AI 排比；拆成短句，每句带一个数字或例子。",
    "ai-template": "「不仅…更…」式模板腔；直接说结论，再给一个佐证。",
    "complete-numbers": "还差：具体数字成果。",
    "complete-keywords": "还差：2 个以上行业搜索词。",
    "complete-headline": "还差：一句「为谁做什么」的标题主张。",
    "complete-hook": "还差：一个像样的开头钩子。",
    "complete-ai": "还差：清理套话。",
    "complete-length": "还差：把篇幅调到合理区间。",
  } as Record<ReasonCode, string>,

  rewrites: {
    "headline-thin": "{from}｜帮【目标人群】做到【具体成果】，例：3 个月获客 40 家",
    "headline-novalue": "{from}｜帮【目标人群】实现【具体成果】",
    "headline-long": "拆成「职位｜价值」两段，各不超过 12 字，例：B2B 增长顾问｜帮 SaaS 团队把演示转化率翻倍",
    "summary-short": "{from}（往下补一段：用【方法】把【指标】从【A】做到【B】，再列 2 个关键词）",
    "summary-long": "保留开头最有力的两句，其余压成要点；比如把「{from}」改成一行带数字的结果",
    "summary-nonumbers": "{from}（补一个具体数字：用【方法】把【指标】从【A】做到【B】）",
    "summary-greeting": "删掉寒暄，第一句直接写你为谁解决什么，例：帮出海 B2B 团队做 LinkedIn 获客，平均每月 30 条线索",
    "keywords-missing": "{from}（在第一段放进 1–2 个行业搜索词，例：【你的领域】+【你帮谁做什么】）",
    "keywords-few": "{from}（再补一个行业搜索词，放进标题或第一段）",
    "experience-none": "在正文里补一条结果句，例：主导【项目】，把【指标】从【A】提到【B】（【时间】内）",
    "experience-duties": "把「{from}」改成结果句：用【方法】把【指标】从【A】提升到【B】（【时间】内）",
    "experience-noresults": "{from}——补上幅度、时长或对比，例：（6 个月内提升 35%）",
    "hooks-greeting": "第一行只留一个具体事实或数字，例：「6 个月，0 预算，40 条客户线索——」让人想点「展开」",
    "hooks-announce": "删掉「分享/聊聊」式开头，直接给结论或反常识事实，例：「三年从会计转行数据分析师，我踩过的 3 个坑：」",
    "hooks-wall": "把首行压短留悬念：「{from}…」之后换行再展开",
    "ai-buzz": "删掉「{w}」，写具体事实：为谁、做了什么、结果如何",
    "ai-parallel": "把并列短语拆成短句，每句带一个数字或例子",
    "ai-template": "删掉模板句式，直接给结论 + 一个佐证",
    "complete-numbers": "{from}（补一个「从 A 到 B」的数字成果）",
    "complete-keywords": "在标题和第一段各放一个行业搜索词",
    "complete-headline": "标题补一句「帮谁做什么」",
    "complete-hook": "首行换成带数字或悬念的一句话",
    "complete-ai": "把套话逐个换成具体事实",
    "complete-length": "把篇幅调到 100–800 字，重点放前两行",
  } as Record<ReasonCode, string>,

  closingTitle: "现在就试一次",
  closingLine: "粘一段你的简介、标题或帖子，马上拿到逐项评分和改写对照。",
  closingAction: "回到评分卡，粘一段试试",
};

export function fill(
  template: string,
  vars?: Record<string, string | number | undefined>,
): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (_m: string, key: string) => {
    const v = vars[key];
    return v === undefined || v === null ? "" : String(v);
  });
}

export type UiStrings = typeof zh;

/**
 * The English dictionary — the site's default language (lib/i18n.ts owns the
 * locale layer). Every key of zh is present (the type above enforces it), so
 * uiStringsFor serves either locale from the same shape.
 */
const en: UiStrings = {
  skipLink: "Skip to main content",
  menu: "Menu",
  headerCta: "Paste text, start a free score",

  docBackToTool: "Back to the scorecard for another free check",

  contactFormAria: "Leave the site owner a message",
  contactName: "Your name",
  contactEmail: "Your email for replies",
  contactMessage: "What would you like to say",
  contactEmailInvalid: "That email address does not look right",
  contactSubmit: "Send message",
  contactPending: "Sending…",
  contactMissing: "Please fill in or fix these first:",
  contactWorking: "Sending your message…",
  contactSent: "Message sent. The site owner usually replies within two business days.",
  contactError: "Sending failed. Check the email address and try again.",
  contactNetwork: "The network is unreachable right now. Please try again later.",

  pricingToggleAria: "Billing period",
  pricingMonth: "Monthly",
  pricingYear: "Yearly",
  plansComingSoon: "Coming soon — not available for purchase yet",
  plansProTeamPrefix: "Pro and Team: ",
  paymentMarks: "Payment methods accepted: credit card (Visa / Mastercard), Alipay, WeChat Pay",
  realResultsNote: "{n} real scoring results in the past 7 days.",

  tasks: {
    profile: "Profile",
    company: "Company page",
    post: "Post",
  } as Record<TaskId, string>,

  toolLabel: "LinkedIn Optimization Scorecard",
  taskLabel: "What to optimize",
  textLabel: "Paste the text to optimize",
  textPlaceholder: "Paste a profile summary, a headline, or the full text of a post here — English or Chinese both work",
  charCount: "{n} characters",

  notReadyLabel: "Paste some text to optimize first",
  notReadyHint: "Paste the text you want to optimize before starting the score-by-score review.",
  startLabel: "Start free scoring",
  workingLabel: "Scoring each dimension…",
  againLabel: "Score again",
  retryLabel: "Retry",

  exampleLabel: "Insert sample text",
  exampleCredit: "The sample text is written by this site — use it as-is.",
  exampleText:
    "8 years in B2B marketing helping companies go global. Led a 3-person team that grew organic website traffic from zero to 80,000 visits a month, with a 92% client renewal rate. Specialized in SEO, LinkedIn content systems, and brand positioning for 20 SaaS companies. Committed to data-driven growth, so every post ships with numbers behind it.",

  progressLabel: "Scoring progress",
  workingStatus: "Checking {label} ({n}/{total})",
  doneStatus: "Scoring complete — total score {total}.",

  errorLead: "Something went wrong while scoring",
  errorBody: "This run did not finish. Your text is still on the page — press “Retry” to run it again.",
  resultAria: "Scorecard and rewrite comparison",
  scoreLabel: "Total score",
  priorityLine: "Fix “{label}” first — it raises your score fastest.",
  perfectNote: "Nothing was deducted here; this section already meets every rewrite suggestion. Download the report or keep polishing.",

  copyLabel: "Copy",
  draftTitle: "Edited draft",
  originalTitle: "Original text · No automatic edits found",
  copyDraft: "Copy full draft",
  copyFailed: "Copy failed. Select the text and copy it manually.",
  copiedLabel: "Copied",
  copyAria: "Copy the before/after rewrite for “{label}”",
  copyFailed: "Could not copy — select the text and copy it manually.",
  fromLabel: "Before",
  toLabel: "After",
  fromLine: "Before: {value}",
  toLine: "After: {value}",
  rewriteTitle: "Before → After",

  downloadLabel: "Download the score report (.md)",
  metaNote: "Scoring runs in your browser under the rules published on this page. Your text is not uploaded.",
  reportHeading: "LinkedIn Optimization Scorecard",
  reportTask: "Optimizing: {label}",
  reportTotal: "Total score: {total} / 100",
  reportPriority: "Fix first: {label}",
  reportTimeLabel: "Generated at",
  reportDimLine: "## {label}: {score} / {max}",
  reportTimeLine: "{label}: {time}",
  reportNote: "Scored in your browser under this site's published rules. Your text was not uploaded.",

  dims: {
    avatar: { label: "Photo & banner", max: 15 },
    headline: { label: "Headline", max: 12 },
    summary: { label: "Summary", max: 15 },
    keywords: { label: "Core keywords", max: 12 },
    experience: { label: "Experience & skills", max: 12 },
    hooks: { label: "Post hooks", max: 12 },
    ai: { label: "AI tone", max: 12 },
    complete: { label: "Profile completeness", max: 10 },
  } as Record<DimId, { label: string; max: number }>,

  avatarNote: "Verified manually on LinkedIn; not counted in this run's deductions.",
  avatarChecklist: "Three things to check yourself: the banner is not a default template; the photo is sharp and shows one person; the banner and photo share one palette.",
  keywordsFound: "Field keywords detected: {list}.",
  listSeparator: ", ",

  reasons: {
    "headline-thin": "The headline is only a job title — it does not say who you help or what problem you solve.",
    "headline-novalue": "The headline is missing a one-line value proposition (who you help, what you do for them), so recruiters cannot grasp your focus at a glance.",
    "headline-long": "The headline runs long and will be truncated in search results; separate the role from the value proposition with a “|”.",
    "summary-short": "The body is too short — no concrete result numbers or keywords have appeared yet.",
    "summary-long": "The body runs long and buries the point; move your two or three strongest sentences to the front.",
    "summary-nonumbers": "There is not a single concrete number in the text, which weakens the case; add one “took A from X to Y” result.",
    "summary-greeting": "The opening is small talk or boilerplate self-introduction, and readers will skip straight past it.",
    "keywords-missing": "No industry search terms were detected; recruiters and clients find you through keywords.",
    "keywords-few": "Only a few field keywords — add one or two more search terms from your industry.",
    "experience-none": "No experience or result sentences were found; optimize each role item by item in LinkedIn's Experience section.",
    "experience-duties": "This is a list of duties with no outcomes; turn “responsible for” into “changed what”.",
    "experience-noresults": "There is action but no quantified result — add a magnitude, a timeframe, or a before/after.",
    "hooks-greeting": "The post opens with a greeting; the first line has no hook, so people who scroll past will not expand it.",
    "hooks-announce": "The opening announces (“let me share…”, “today let's talk about…”); give the conclusion or a curiosity gap before the story.",
    "hooks-wall": "The first line is too long and will be folded in the feed; compress it to a single sentence and hold back the payoff.",
    "ai-buzz": "Readers skip filler like “{w}” outright; swap it for a specific fact, number, or example.",
    "ai-parallel": "A long run of parallel phrases is classic AI writing; break it into short sentences, each with a number or an example.",
    "ai-template": "The “not only… but also…” template voice; state the conclusion directly, then back it with one proof point.",
    "complete-numbers": "Still missing: concrete result numbers.",
    "complete-keywords": "Still missing: two or more industry search terms.",
    "complete-headline": "Still missing: a headline value proposition — who you help and what you do.",
    "complete-hook": "Still missing: a first-line hook worth stopping for.",
    "complete-ai": "Still missing: cleaning out the filler phrases.",
    "complete-length": "Still missing: bringing the length into a reasonable range.",
  } as Record<ReasonCode, string>,

  rewrites: {
    "headline-thin": "{from} | Helping [your audience] achieve [a specific result], e.g. 40 new clients in 3 months",
    "headline-novalue": "{from} | Helping [your audience] achieve [a specific result]",
    "headline-long": "Split it into “role | value”, each half short, e.g. B2B growth advisor | I help SaaS teams double their demo conversion rate",
    "summary-short": "{from} (add a paragraph below: using [your method], took [the metric] from [A] to [B], plus 2 keywords)",
    "summary-long": "Keep the two strongest opening sentences and compress the rest into bullets — e.g. turn “{from}” into one line that carries a number",
    "summary-nonumbers": "{from} (add a concrete number: using [your method], took [the metric] from [A] to [B])",
    "summary-greeting": "Cut the greeting and open with who you help and how, e.g. LinkedIn lead generation for B2B teams going global — about 30 leads a month",
    "keywords-missing": "{from} (work 1–2 industry search terms into the first paragraph, e.g. [your field] + [who you help and how])",
    "keywords-few": "{from} (add one more industry search term to the headline or the first paragraph)",
    "experience-none": "Add a result sentence to the body, e.g. Led [project], lifting [the metric] from [A] to [B] (within [timeframe])",
    "experience-duties": "Turn “{from}” into a result sentence: using [your method], lifted [the metric] from [A] to [B] (within [timeframe])",
    "experience-noresults": "{from} — add the magnitude, timeframe, or a comparison, e.g. (up 35% in 6 months)",
    "hooks-greeting": "Keep one concrete fact or number in the first line, e.g. “6 months, $0 budget, 40 client leads —” so people want to click “see more”",
    "hooks-announce": "Drop the “sharing / let's talk” opening; give the conclusion or a counterintuitive fact first, e.g. “Three years from accountant to data analyst — the 3 traps I hit:”",
    "hooks-wall": "Compress the first line and hold the suspense: “{from}…” then continue on the next line",
    "ai-buzz": "Delete “{w}” and state the specific facts: for whom, doing what, with what result",
    "ai-parallel": "Break the parallel phrases into short sentences, each with a number or an example",
    "ai-template": "Delete the template sentence; give the conclusion plus one supporting proof",
    "complete-numbers": "{from} (add a “from A to B” result number)",
    "complete-keywords": "Put one industry search term in the headline and one in the first paragraph",
    "complete-headline": "Add a “who I help and what I do” line to the headline",
    "complete-hook": "Replace the first line with one sentence carrying a number or a curiosity gap",
    "complete-ai": "Replace the filler phrases one by one with specific facts",
    "complete-length": "Bring the length to 100–800 words and front-load the first two lines",
  } as Record<ReasonCode, string>,

  closingTitle: "Try it now",
  closingLine: "Paste your summary, headline, or a post and get a score-by-score review with ready-to-use rewrites.",
  closingAction: "Back to the scorecard — paste something and try it",
};

const dictionaries: Record<string, UiStrings> = { en, zh };

export function uiStringsFor(language: string | undefined | null): UiStrings {
  return (language && dictionaries[language]) || en;
}

/** The site's default (primary) language: English. lib/i18n.ts owns the
 * runtime locale layer; this only names the build-time default. */
export const siteLanguage = "en";

/**
 * Every word this site's own code writes for a visitor lives here, keyed.
 * Pages pass uiStringsFor(language) into client tools as props; a client
 * component never hardcodes a visitor-facing string. Two full dictionaries
 * ship: `zh` (the founding language) and `en`. The chrome strings the site
 * config also carries (header nav, footer groups, copyright, disclaimer)
 * and the page components' figure/table copy (the rules-last-verified note,
 * the data-flow figure, the browser-extension comparison table) each have
 * an entry here, so every rendering path can read its words from this table
 * instead of hardcoding Chinese.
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

  // Chrome copy the site config also carries (header nav, footer groups,
  // copyright line, disclaimer): one entry per config string, so the
  // header and footer can render these from the table when the visitor's
  // language is English instead of the config's Chinese label.
  navHome: "LinkedIn 优化",
  navProfileOptimization: "个人主页优化",
  navPricing: "价格",
  navContact: "联系",
  navPrivacyPolicy: "隐私政策",
  navTerms: "服务条款",
  navCookiePolicy: "Cookie 政策",
  navRefund: "退款与取消",
  footerGroupProduct: "产品",
  footerGroupPolicies: "规则",
  footerLinkFreeTool: "免费评分工具",
  footerLinkProfileGuide: "个人主页优化指南",
  footerLinkPricing: "价格",
  footerLinkContact: "联系站长",
  footerLinkPrivacy: "隐私政策",
  footerLinkTerms: "服务条款",
  footerLinkCookies: "Cookie 政策",
  footerLinkRefund: "退款与取消",
  footerCopyright: "版权所有",
  footerNote:
    "本站为独立工具，与 LinkedIn 官方无关联；评分与改写为优化建议，不承诺具体排名或流量。有疑问请通过联系表单留言，一般两个工作日内回复。",

  // Copy the page components draw around the tool: the scoring-table's
  // last-verified note (home and guide variants), the data-flow figure and
  // every cell of the browser-extension comparison table.
  rulesLastChecked: "规则最后核对于",
  homeRulesNote: "规则最后核对于 {date}；工具就按这张表在浏览器里计算。",
  profileRulesNote: "规则最后核对于 {date}；工具按同一套规则在浏览器里扣分。",
  dataFlow: "数据流向",
  dataFlowCaption: "数据流向：文本从输入框到得分卡全程在你的设备里，不经过任何服务器。",
  flowStepPaste: "粘贴要优化的文本",
  flowStepScore: "浏览器内脚本逐项打分",
  flowStepScorecard: "得分卡",
  extTableCaption: "浏览器扩展类工具与本工具的差别",
  extColCompare: "对比项",
  extColExtension: "浏览器扩展",
  extColThisTool: "本工具（网页）",
  extRowPermission: "浏览器权限",
  extRowPermissionExt: "申请「读取并更改你在网站上的数据」权限",
  extRowPermissionTool: "不申请任何浏览器权限",
  extRowPlatform: "平台改版",
  extRowPlatformExt: "依赖页面结构，改版可能失效",
  extRowPlatformTool: "输入是你粘贴的纯文本，不受影响",
  extRowMobile: "手机",
  extRowMobileExt: "多数手机浏览器装不了扩展",
  extRowMobileTool: "网页直接打开，与电脑一致",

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

const en: UiStrings = {
  skipLink: "Skip to main content",
  menu: "Menu",
  headerCta: "Paste text, start your free score",

  navHome: "LinkedIn Optimizer",
  navProfileOptimization: "Profile Optimization",
  navPricing: "Pricing",
  navContact: "Contact",
  navPrivacyPolicy: "Privacy Policy",
  navTerms: "Terms of Service",
  navCookiePolicy: "Cookie Policy",
  navRefund: "Refunds & Cancellation",
  footerGroupProduct: "Product",
  footerGroupPolicies: "Policies",
  footerLinkFreeTool: "Free Scoring Tool",
  footerLinkProfileGuide: "Profile Optimization Guide",
  footerLinkPricing: "Pricing",
  footerLinkContact: "Contact the Owner",
  footerLinkPrivacy: "Privacy Policy",
  footerLinkTerms: "Terms of Service",
  footerLinkCookies: "Cookie Policy",
  footerLinkRefund: "Refunds & Cancellation",
  footerCopyright: "All rights reserved",
  footerNote:
    "This site is an independent tool, not affiliated with LinkedIn. Scores and rewrites are optimization suggestions and promise no particular ranking or traffic results. Questions? Leave a message through the contact form — the owner usually replies within two business days.",

  rulesLastChecked: "Rules last verified",
  homeRulesNote: "Rules last verified {date}; the tool scores in your browser against exactly this table.",
  profileRulesNote: "Rules last verified {date}; the tool deducts points in your browser under the same rules.",
  dataFlow: "Data flow",
  dataFlowCaption: "Data flow: from the input box to the scorecard your text stays on your device the whole way — no server in between.",
  flowStepPaste: "Paste the text to optimize",
  flowStepScore: "An in-browser script scores each dimension",
  flowStepScorecard: "Scorecard",
  extTableCaption: "How browser-extension tools differ from this tool",
  extColCompare: "Aspect",
  extColExtension: "Browser extension",
  extColThisTool: "This tool (web page)",
  extRowPermission: "Browser permissions",
  extRowPermissionExt: "Requests the 'read and change your data on websites' permission",
  extRowPermissionTool: "Requests no browser permissions at all",
  extRowPlatform: "Platform redesigns",
  extRowPlatformExt: "Depends on page structure; a redesign can break it",
  extRowPlatformTool: "Your input is the plain text you paste — unaffected",
  extRowMobile: "Mobile",
  extRowMobileExt: "Most mobile browsers cannot install extensions",
  extRowMobileTool: "The web page opens anywhere, exactly as on desktop",

  docBackToTool: "Back to the scorecard — score again for free",

  contactFormAria: "Message the site owner",
  contactName: "Your name",
  contactEmail: "Email for replies",
  contactMessage: "Your message",
  contactEmailInvalid: "That email address doesn't look right",
  contactSubmit: "Send the message",
  contactPending: "Sending…",
  contactMissing: "Please fill in or fix:",
  contactWorking: "Sending your message…",
  contactSent: "Message sent — the owner usually replies within two business days.",
  contactError: "Sending failed — check the email format and try again.",
  contactNetwork: "The network is temporarily unreachable — please try again later.",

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
  },

  toolLabel: "LinkedIn Optimization Scorecard",
  taskLabel: "What to optimize",
  textLabel: "Paste the text to optimize",
  textPlaceholder: "Paste a profile summary, a headline or a full post here — Chinese or English both work",
  charCount: "{n} characters",

  notReadyLabel: "Paste the text to optimize first",
  notReadyHint: "Paste the text to optimize first, then start the item-by-item score.",
  startLabel: "Start the free score",
  workingLabel: "Scoring item by item…",
  againLabel: "Score again",
  retryLabel: "Retry",

  exampleLabel: "Insert the sample text",
  exampleCredit: "The sample text was written by this site — use it as is.",
  exampleText:
    "8 years in B2B international marketing. Led a team of 3, growing organic website traffic from 0 to 80,000 visits a month with a 92% client renewal rate. Strong on SEO, LinkedIn content matrices and brand positioning, serving 20 SaaS companies. Data-driven growth: every post backs a claim with a number.",

  progressLabel: "Scoring progress",
  workingStatus: "Checking: {label} ({n}/{total})",
  doneStatus: "Scoring complete — total score {total}.",

  errorLead: "Something went wrong while scoring",
  errorBody: "This run did not finish. Your text is still on the page — press 'Retry' to score it again.",
  resultAria: "Scorecard and rewrite suggestions",
  scoreLabel: "Total score",
  priorityLine: "Fix '{label}' next — the fastest way to gain points.",
  perfectNote: "Nothing in this section triggered a deduction; the rewrite suggestions are all up to standard. Download the report or keep polishing.",

  copyLabel: "Copy",
  copiedLabel: "Copied",
  copyAria: "Copy the before/after rewrite for '{label}'",
  copyFailed: "Could not copy — select the text and copy it manually.",
  fromLabel: "Before",
  toLabel: "After",
  fromLine: "Before: {value}",
  toLine: "After: {value}",
  rewriteTitle: "Before → After",

  downloadLabel: "Download the score report (.md)",
  metaNote: "Scored in your browser under the rules published on this page; your text was not uploaded.",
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
    ai: { label: "AI-speak cleanup", max: 12 },
    complete: { label: "Profile completeness", max: 10 },
  },

  avatarNote: "Verified manually on LinkedIn; not counted in this run's deductions.",
  avatarChecklist: "Three things to check yourself: the banner is not a default template; the photo is sharp and shows one person; the banner and photo share one palette.",
  keywordsFound: "Field keywords detected: {list}.",
  listSeparator: ", ",

  reasons: {
    "headline-thin": "The headline is only a job title — it does not say who you help or what problem you solve.",
    "headline-novalue": "The headline is missing a one-line 'who you help and what you do' value proposition, so recruiters cannot catch the point at a glance.",
    "headline-long": "The headline runs long and will be truncated in search results; separate the role and the value proposition with a |.",
    "summary-short": "The body is too short — the first concrete number and the keywords have not appeared yet.",
    "summary-long": "The body runs long and the key points get buried; move your two or three most convincing lines to the front.",
    "summary-nonumbers": "Not one concrete number in the whole text — weak persuasion; add a 'took A to B' result.",
    "summary-greeting": "It opens with pleasantries or boilerplate self-introduction; readers skip straight past it.",
    "keywords-missing": "No industry search terms detected; recruiters and clients find you through keywords.",
    "keywords-few": "Few field terms — add one or two more search terms from your industry.",
    "experience-none": "No experience or results sentences in the text; optimize each role item by item in LinkedIn's Experience section.",
    "experience-duties": "Only a list of duties with no results; turn 'responsible for' into 'changed what'.",
    "experience-noresults": "There is action but no quantified result — add magnitude, duration or a comparison.",
    "hooks-greeting": "The post opens with pleasantries and the first line has no hook; people who scroll past will not expand it.",
    "hooks-announce": "It opens with a 'sharing / let's talk about' announcement; give the conclusion or a hook first, then the story.",
    "hooks-wall": "The first line is too long and will be folded in the feed; compress it to one sentence and leave the suspense.",
    "ai-buzz": "Readers skip the boilerplate '{w}' outright; replace it with a concrete fact, number or example.",
    "ai-parallel": "A long run of parallel phrases is classic AI cadence; break it into short sentences, each with a number or an example.",
    "ai-template": "The 'not only… but also…' template voice; state the conclusion directly, then give one piece of support.",
    "complete-numbers": "Still missing: concrete numeric results.",
    "complete-keywords": "Still missing: more than 2 industry search terms.",
    "complete-headline": "Still missing: a headline claim of 'who you help and what you do'.",
    "complete-hook": "Still missing: a decent opening hook.",
    "complete-ai": "Still missing: cleaning out the boilerplate.",
    "complete-length": "Still missing: bringing the length into a reasonable range.",
  },

  rewrites: {
    "headline-thin": "{from} | Help [target audience] reach [specific result], e.g. 40 new clients in 3 months",
    "headline-novalue": "{from} | Help [target audience] reach [specific result]",
    "headline-long": "Split it into 'role | value', each half under 12 words, e.g. B2B growth advisor | Helping SaaS teams double demo conversion",
    "summary-short": "{from} (continue below: used [method] to take [metric] from [A] to [B], then list 2 keywords)",
    "summary-long": "Keep the two strongest opening lines and compress the rest into bullets; e.g. turn '{from}' into one line with a number",
    "summary-nonumbers": "{from} (add a concrete number: used [method] to take [metric] from [A] to [B])",
    "summary-greeting": "Cut the greeting; open with who you solve what for, e.g. LinkedIn lead generation for B2B teams going global, averaging 30 leads a month",
    "keywords-missing": "{from} (put 1–2 industry search terms in the first paragraph, e.g. [your field] + [who you help, with what])",
    "keywords-few": "{from} (add one more industry search term to the headline or the first paragraph)",
    "experience-none": "Add one results sentence to the body, e.g. Led [project], taking [metric] from [A] to [B] (within [time])",
    "experience-duties": "Turn '{from}' into a results sentence: used [method] to raise [metric] from [A] to [B] (within [time])",
    "experience-noresults": "{from} — add magnitude, duration or a comparison, e.g. (up 35% in 6 months)",
    "hooks-greeting": "Keep one concrete fact or number on the first line, e.g. '6 months, $0 budget, 40 client leads —' so people want to expand",
    "hooks-announce": "Drop the 'sharing / let's talk' opening; lead with the conclusion or a counter-intuitive fact, e.g. 'Three years from accountant to data analyst: the 3 traps I hit:'",
    "hooks-wall": "Compress the first line and hold the suspense: after '{from}…' break the line, then expand",
    "ai-buzz": "Delete '{w}' and write the concrete fact: for whom, what you did, what the result was",
    "ai-parallel": "Break the parallel phrases into short sentences, each carrying a number or an example",
    "ai-template": "Delete the template sentence; give the conclusion plus one piece of supporting evidence",
    "complete-numbers": "{from} (add a 'from A to B' numeric result)",
    "complete-keywords": "Place one industry search term in the headline and one in the first paragraph",
    "complete-headline": "Add a 'help whom do what' claim to the headline",
    "complete-hook": "Replace the first line with a numbered or suspenseful sentence",
    "complete-ai": "Replace the boilerplate phrases one by one with concrete facts",
    "complete-length": "Bring the length to 100–800 characters with the key points in the first two lines",
  },

  closingTitle: "Try it now",
  closingLine: "Paste a summary, a headline or a post and get an item-by-item score with rewrites.",
  closingAction: "Back to the scorecard — paste something and try",
};

const dictionaries: Record<string, UiStrings> = { zh, en };

export function uiStringsFor(language: string | undefined | null): UiStrings {
  return (language && dictionaries[language]) || zh;
}

// The site's default language. The chrome's language switch overrides this
// per visitor (stored preference); both dictionaries above carry every
// string either language needs.
export const siteLanguage = "zh";

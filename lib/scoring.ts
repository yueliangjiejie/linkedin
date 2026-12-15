import { fill, type DimId, type ReasonCode, type TaskId, type UiStrings } from "./ui-strings";

/**
 * The scoring engine behind the LinkedIn 优化评分卡. Pure functions, no DOM,
 * no network: the eight published dimensions are checked with deterministic
 * rules on the visitor's own text. All visitor-facing words come from the
 * UiStrings table that the caller passes in.
 */

export type Finding = { code: ReasonCode; deduct: number; from?: string; to?: string };
export type DimResult = { id: DimId; score: number; max: number; findings: Finding[]; info: string[] };
export type ScoreResult = { total: number; dims: DimResult[]; priority: DimId | null; task: TaskId; charLen: number };

export const DIM_ORDER: readonly DimId[] = [
  "avatar",
  "headline",
  "summary",
  "keywords",
  "experience",
  "hooks",
  "ai",
  "complete",
] as const;

const clampScore = (max: number, deducted: number): number => Math.max(0, Math.min(max, max - deducted));

const lines = (text: string): string[] =>
  text.split(/\r?\n/).map((line) => line.trim()).filter((line) => line.length > 0);

const sentences = (text: string): string[] =>
  text.split(/(?<=[。！？!?；;.])|\r?\n/).map((part) => part.trim()).filter((part) => part.length > 1);

/** Script-aware sizing: heuristics tuned to CJK character counts measure
 * mostly-Latin text in words instead, so an English first line is not read
 * as a wall of text after a handful of short words. */
const cjkChars = (text: string): number => (text.match(/[\u4e00-\u9fff]/g) ?? []).length;
const latinWords = (text: string): number => (text.match(/[A-Za-z0-9][A-Za-z0-9'’+#.-]*/g) ?? []).length;
const mostlyLatin = (text: string): boolean => cjkChars(text) === 0 || latinWords(text) > cjkChars(text) * 2;

const firstSentence = (text: string): string => sentences(text)[0] ?? text.slice(0, 60);

/** The line the headline and hook rules look at: the first line, or the first sentence of a one-line paste. */
const hookLine = (text: string): string => {
  const ls = lines(text);
  return (ls.length > 1 ? ls[0] : undefined) ?? firstSentence(text);
};

const visibleLen = (text: string): number => text.replace(/\s+/g, "").length;

const excerpt = (text: string, max: number): string => {
  const flat = text.replace(/\s+/g, " ").trim();
  return flat.length > max ? `${flat.slice(0, max)}…` : flat;
};

const idealRange = (task: TaskId): [number, number] => (task === "post" ? [120, 1500] : [100, 800]);

/* ------------------------------------------------------------------ */
/* 词典                                                                */
/* ------------------------------------------------------------------ */

const BUZZ_RE =
  /行业领先|数字化转型|客户至上|追求卓越|底层逻辑|一站式|全方位|优质服务|passionate about|results[- ]driven|thought leader|best-in-class|world-class|致力于|赋能|助力|秉承|不断|深耕|闭环|抓手|极致|领先|卓越|完美|synergy|leverage/gi;

function buzzHits(text: string): string[] {
  const hits: string[] = [];
  for (const match of text.matchAll(BUZZ_RE)) {
    const word = match[0];
    if (!hits.some((hit) => hit.toLowerCase() === word.toLowerCase())) hits.push(word);
  }
  return hits;
}

const KEYWORD_BANK: readonly string[] = [
  // 中文行业词与职能词
  "增长", "运营", "产品", "数据", "营销", "内容", "品牌", "电商", "跨境", "金融",
  "保险", "设计", "开发", "人工智能", "外贸", "招聘", "人力", "供应链", "教育",
  "医疗", "法律", "咨询", "创业", "投资", "私域", "出海", "独立站", "转化",
  "获客", "留存", "工程师", "云计算", "算法", "分析师", "顾问", "教练", "写作",
  "视频", "直播", "销售", "渠道", "客户成功", "数据分析", "产品经理", "设计师",
  "前端", "后端", "市场", "广告", "投放", "创始人", "内容营销", "品牌定位",
  "个人品牌", "求职", "简历", "面试", "职场", "效率", "编程", "数字化", "物流",
  "制造", "留学", "心理咨询",
  // 英文词（按词边界匹配）
  "SEO", "SEM", "SaaS", "B2B", "B2C", "GA4", "AI", "UX", "UI", "CRM", "KPI",
  "OKR", "HR", "growth", "marketing", "sales", "engineer", "designer",
  "founder", "product", "data", "content", "brand", "recruiter", "developer",
  "consultant", "coach", "freelance", "fintech", "ecommerce",
];

const escapeRe = (term: string): string => term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const isAsciiWord = (term: string): boolean => /^[A-Za-z0-9+#.\-]+$/.test(term);

function keywordHits(text: string): string[] {
  const found: string[] = [];
  for (const term of KEYWORD_BANK) {
    const hit = isAsciiWord(term)
      ? new RegExp(`(?<![A-Za-z0-9])${escapeRe(term)}(?![A-Za-z0-9])`, "i").test(text)
      : text.includes(term);
    if (hit && !found.some((f) => f.toLowerCase() === term.toLowerCase())) found.push(term);
  }
  return found;
}

/* ------------------------------------------------------------------ */
/* 八个维度                                                            */
/* ------------------------------------------------------------------ */

function dimAvatar(text: string, s: UiStrings): DimResult {
  void text;
  const max = s.dims.avatar.max;
  return {
    id: "avatar",
    score: max,
    max,
    findings: [],
    info: [s.avatarNote, s.avatarChecklist],
  };
}

function dimHeadline(task: TaskId, text: string, s: UiStrings): DimResult {
  void task;
  const max = s.dims.headline.max;
  const fl = hookLine(text);
  const findings: Finding[] = [];
  if (fl) {
    const hasValue = /(帮|帮助|协助|让|为.{0,8}(企业|公司|团队|客户|人|品牌|商家|用户)|解决|提供|专注|擅长|服务|打造|实现|做出|增长|help(?:s|ing|ed)?|solve(?:s|ing|d)?|provid(?:e|es|ing)|serv(?:e|es|ing)|enabl(?:e|es|ing)|grow(?:s|ing|th)|boost(?:s|ing|ed)?|increas(?:e|es|ing)|improv(?:e|es|ing)|optimiz(?:e|es|ing)|deliver(?:s|ing|ed)?|build(?:s|ing)?|creat(?:e|es|ing)|driv(?:e|es|ing)|turn(?:s|ing)?|mak(?:e|es|ing)|achiev(?:e|es|ing))/i.test(fl);
    const len = visibleLen(fl);
    const words = latinWords(fl);
    const thin = mostlyLatin(fl) ? words <= 3 : len <= 6;
    if (thin && !hasValue) {
      findings.push({ code: "headline-thin", deduct: 8, from: excerpt(fl, 40), to: fill(s.rewrites["headline-thin"], { from: fl }) });
    } else if (!hasValue) {
      findings.push({ code: "headline-novalue", deduct: 4, from: excerpt(fl, 40), to: fill(s.rewrites["headline-novalue"], { from: fl }) });
    }
    if (!/[|｜·／/]/.test(fl) && (mostlyLatin(fl) ? words >= 14 : len >= 22)) {
      findings.push({ code: "headline-long", deduct: 2, from: excerpt(fl, 40), to: fill(s.rewrites["headline-long"]) });
    }
  }
  const deducted = findings.reduce((sum, f) => sum + f.deduct, 0);
  return { id: "headline", score: clampScore(max, deducted), max, findings, info: [] };
}

function dimSummary(task: TaskId, text: string, s: UiStrings): DimResult {
  const max = s.dims.summary.max;
  const len = visibleLen(text);
  const [low, high] = idealRange(task);
  const findings: Finding[] = [];
  if (len < low) {
    const from = excerpt(firstSentence(text), 30);
    findings.push({ code: "summary-short", deduct: 5, from, to: fill(s.rewrites["summary-short"], { from }) });
  } else if (len > high) {
    findings.push({
      code: "summary-long",
      deduct: 2,
      from: excerpt(text, 40),
      to: fill(s.rewrites["summary-long"], { from: excerpt(firstSentence(text), 18) }),
    });
  }
  if (!/\d/.test(text)) {
    const from = excerpt(firstSentence(text), 30);
    findings.push({ code: "summary-nonumbers", deduct: 4, from, to: fill(s.rewrites["summary-nonumbers"], { from }) });
  }
  if (/^(大家好|你好|哈喽|hi|hello|本人|我是|i am|i'm|i’m|my name is)/i.test(text.trim())) {
    findings.push({ code: "summary-greeting", deduct: 2, from: excerpt(text, 24), to: fill(s.rewrites["summary-greeting"]) });
  }
  const deducted = findings.reduce((sum, f) => sum + f.deduct, 0);
  return { id: "summary", score: clampScore(max, deducted), max, findings, info: [] };
}

function dimKeywords(task: TaskId, text: string, s: UiStrings): DimResult {
  void task;
  const max = s.dims.keywords.max;
  const found = keywordHits(text);
  const findings: Finding[] = [];
  if (found.length === 0) {
    const from = excerpt(firstSentence(text), 30);
    findings.push({ code: "keywords-missing", deduct: 7, from, to: fill(s.rewrites["keywords-missing"], { from }) });
  } else if (found.length <= 2) {
    const from = excerpt(firstSentence(text), 30);
    findings.push({ code: "keywords-few", deduct: 4, from, to: fill(s.rewrites["keywords-few"], { from }) });
  }
  const deducted = findings.reduce((sum, f) => sum + f.deduct, 0);
  const info = found.length > 0 ? [fill(s.keywordsFound, { list: found.slice(0, 6).join(s.listSeparator) })] : [];
  return { id: "keywords", score: clampScore(max, deducted), max, findings, info };
}

function dimExperience(task: TaskId, text: string, s: UiStrings): DimResult {
  void task;
  const max = s.dims.experience.max;
  const hasResults = /\d\s*[%％]|\d+\s*(万|亿|k|K|倍)|从\s*\d|提升|增长|翻倍|提高到|翻了一番|\bfrom\s+\d|\bto\s+\d|\bdoubled?\b|\btripled?\b|\bgrew\b|\bincreased?\b|\bimproved?\b|\bboosted?\b|\breached\b/i.test(text);
  const hasActions = /带领|主导|搭建|完成|落地|推动|优化|实现|达成|负责|参与|协助|管理|配合|跟进|led|built|grew|managed|delivered|\bfounded\b|\blaunched\b|\bscaled\b|\bspecialized\b|\bhelped\b|\bdrove\b|\bran\b/i.test(text);
  const dutyWord = /负责|参与|协助|配合|管理|跟进|\bresponsible for\b|\bin charge of\b|\btasked with\b|\bcoordinated\b/i;
  const findings: Finding[] = [];
  if (!hasResults && !hasActions) {
    findings.push({ code: "experience-none", deduct: 3, to: fill(s.rewrites["experience-none"]) });
  } else if (!hasResults && dutyWord.test(text)) {
    const from = sentences(text).find((sentence) => dutyWord.test(sentence));
    findings.push({ code: "experience-duties", deduct: 5, from: from ? excerpt(from, 36) : undefined, to: fill(s.rewrites["experience-duties"], { from: from ? excerpt(from, 20) : "" }) });
  } else if (!hasResults) {
    const actionRe = /带领|主导|搭建|完成|落地|推动|优化|实现|达成/;
    const from = sentences(text).find((sentence) => actionRe.test(sentence));
    findings.push({ code: "experience-noresults", deduct: 4, from: from ? excerpt(from, 36) : undefined, to: fill(s.rewrites["experience-noresults"], { from: from ? excerpt(from, 20) : "" }) });
  }
  const deducted = findings.reduce((sum, f) => sum + f.deduct, 0);
  return { id: "experience", score: clampScore(max, deducted), max, findings, info: [] };
}

function dimHooks(task: TaskId, text: string, s: UiStrings): DimResult {
  void task;
  const max = s.dims.hooks.max;
  const fl = hookLine(text);
  const findings: Finding[] = [];
  if (fl) {
    if (/^(大家好|哈喽|hi|hello|各位|亲|hey)/i.test(fl)) {
      findings.push({ code: "hooks-greeting", deduct: 5, from: excerpt(fl, 24), to: fill(s.rewrites["hooks-greeting"]) });
    } else if (/^(分享一个|今天聊聊|今天想聊|我来说说|最近很多|浅谈|说一下|let me share|i want to (?:talk|share)|i['’]d like to (?:talk|share)|today i want to talk about|in this (?:post|article),? i)/i.test(fl)) {
      findings.push({ code: "hooks-announce", deduct: 4, from: excerpt(fl, 24), to: fill(s.rewrites["hooks-announce"]) });
    } else if (mostlyLatin(fl) ? latinWords(fl) > 14 : visibleLen(fl) > 42) {
      findings.push({ code: "hooks-wall", deduct: 3, from: excerpt(fl, 30), to: fill(s.rewrites["hooks-wall"], { from: fl.slice(0, 12) }) });
    }
  }
  const deducted = findings.reduce((sum, f) => sum + f.deduct, 0);
  return { id: "hooks", score: clampScore(max, deducted), max, findings, info: [] };
}

function dimAiTone(task: TaskId, text: string, s: UiStrings): DimResult {
  void task;
  const max = s.dims.ai.max;
  const hits = buzzHits(text);
  const findings: Finding[] = hits.slice(0, 6).map((word) => ({
    code: "ai-buzz" as ReasonCode,
    deduct: 0,
    from: word,
    to: fill(s.rewrites["ai-buzz"], { w: word }),
  }));
  let deducted = Math.min(8, hits.length * 2);
  const parallel = text.match(/(?:[^，。；\n]{1,8}、){3,}[^，。；\n]{1,8}/) ?? (mostlyLatin(text) ? text.match(/(?:[^,.;:!?\n]{1,24},\s){2,}(?:and|or)\s/i) : null);
  if (parallel) {
    findings.push({ code: "ai-parallel", deduct: 0, from: excerpt(parallel[0] ?? "", 36), to: fill(s.rewrites["ai-parallel"]) });
    deducted += 2;
  }
  const templated = text.match(/不仅[^。！？\n]{1,24}(更|还)|随着.{1,20}的发展/) ?? (mostlyLatin(text) ? text.match(/\bnot only\b[^.!?\n]{1,60}\bbut\b/i) : null);
  if (templated) {
    findings.push({ code: "ai-template", deduct: 0, from: excerpt(templated[0] ?? "", 36), to: fill(s.rewrites["ai-template"]) });
    deducted += 2;
  }
  return { id: "ai", score: clampScore(max, deducted), max, findings, info: [] };
}

export function scoreComplete(task: TaskId, text: string, others: readonly DimResult[], s: UiStrings): DimResult {
  const max = s.dims.complete.max;
  const len = visibleLen(text);
  const [low, high] = idealRange(task);
  const scoreOf = (id: DimId): number => others.find((d) => d.id === id)?.score ?? 0;
  const findingsOf = (id: DimId): number => others.find((d) => d.id === id)?.findings.length ?? 1;
  const pieces = {
    numbers: /\d/.test(text),
    keywords: scoreOf("keywords") >= max * 0.67,
    headline: findingsOf("headline") === 0,
    hook: scoreOf("hooks") >= max,
    ai: scoreOf("ai") >= max,
    length: len >= low && len <= high,
  };
  const met = Object.values(pieces).filter(Boolean).length;
  const score = Math.round((met / 6) * max);
  const findings: Finding[] = [];
  const from = excerpt(firstSentence(text), 24);
  for (const [key, ok] of Object.entries(pieces)) {
    if (!ok) {
      const code = `complete-${key}` as ReasonCode;
      findings.push({ code, deduct: 0, from, to: fill(s.rewrites[code], { from }) });
    }
  }
  return { id: "complete", score, max, findings, info: [] };
}

export function scoreDim(task: TaskId, text: string, dim: DimId, s: UiStrings, others?: readonly DimResult[]): DimResult {
  if (dim === "complete") return scoreComplete(task, text, others ?? [], s);
  switch (dim) {
    case "avatar": return dimAvatar(text, s);
    case "headline": return dimHeadline(task, text, s);
    case "summary": return dimSummary(task, text, s);
    case "keywords": return dimKeywords(task, text, s);
    case "experience": return dimExperience(task, text, s);
    case "hooks": return dimHooks(task, text, s);
    case "ai": return dimAiTone(task, text, s);
  }
}

function pickPriority(dims: readonly DimResult[]): DimId | null {
  let worst: { id: DimId; deduct: number } | null = null;
  for (const id of ["headline", "summary", "keywords", "experience", "hooks", "ai"] as const) {
    const dim = dims.find((d) => d.id === id);
    if (!dim) continue;
    const deduct = dim.max - dim.score;
    if (deduct > 0 && (!worst || deduct > worst.deduct)) worst = { id, deduct };
  }
  return worst ? worst.id : null;
}

export function scoreAll(task: TaskId, text: string, s: UiStrings): ScoreResult {
  const dims: DimResult[] = [];
  for (const dim of ["avatar", "headline", "summary", "keywords", "experience", "hooks", "ai"] as const) {
    dims.push(scoreDim(task, text, dim, s));
  }
  dims.push(scoreComplete(task, text, dims, s));
  const total = dims.reduce((sum, d) => sum + d.score, 0);
  return {
    total: Math.max(0, Math.min(100, total)),
    dims,
    priority: pickPriority(dims),
    task,
    charLen: visibleLen(text),
  };
}

import { pageLanguage } from "@/lib/i18n";
import type { Route } from "@/lib/content";
import { inline, Points } from "@/components/Layout";
import { SiteFooter, SiteHeader, SkipLink } from "@/components/site/SiteChrome";
import { siteConfig } from "@/lib/site-config";

type ItemLike = { title: string; body: string };
type TableLike = {
  caption?: string;
  columns: string[];
  rows: Array<{ cells: string[] }>;
  lastCheckedAt?: string;
};
type SectionLike = { id: string; title?: string; body?: string; items?: ItemLike[]; table?: TableLike };
type CtaLike = { label: string; href: string; primary?: boolean };
type ProfileContent = {
  h1?: string;
  heroText?: string;
  lastUpdated?: string;
  ctas?: CtaLike[];
  sections?: SectionLike[];
  faq?: Array<{ question: string; answer: string }>;
};
type ProfilePageProps = { route: Route; content: unknown; config: unknown };

// Post-optimization chapters (strat-2026-12-17-f9eafa43): the full guide —
// scorer, hooks, de-AI, examples, rules, checks — no longer renders on the
// profile page in either language. In its place the page keeps a single
// handoff section pointing at the homepage tool's post mode (the #tool
// anchor on the root home page), never at the dedicated Chinese posts page.
// The teaching sections stay in content/profile.json untouched — the shrink
// is render-level — and it only ships in the same batch as that page, never
// on its own. The handoff keeps the #post-scorer anchor so inbound links
// keep resolving.
const POST_SECTION_IDS = new Set([
  "post-scorer",
  "hook-writing",
  "de-ai",
  "post-before-after",
  "hook-ai-rules",
  "three-questions",
  "recheck-or-profile",
]);

/**
 * The LinkedIn profile-optimization guide (content/profile.json). Same
 * document family as /pricing/: shared header, footer, doc article, the
 * kit's Points for item lists and the open FAQ. The content's call-to-action
 * points at the homepage tool, so "/" maps to "/#tool" like every other page
 * does. The post-optimization chapters render as one handoff section to the
 * homepage tool's post mode (/#tool) in both languages.
 */
export default function ProfilePage({ route, content }: ProfilePageProps) {
  const zh = pageLanguage(route.path) === "zh";
  const c = content as ProfileContent;
  const allSections = c.sections ?? [];
  const postScorer = allSections.find((section) => section.id === "post-scorer");
  const sections = allSections.filter((section) => !POST_SECTION_IDS.has(section.id));
  const faq = c.faq ?? [];
  const ctas = c.ctas ?? [];

  return (
    <>
      <SkipLink />
      <SiteHeader config={siteConfig} />
      <main id="main">
        <article className="doc">
          <header className="doc-head">
            <h1>{c.h1}</h1>
            {c.heroText ? <p className="doc-lede">{inline(c.heroText)}</p> : null}
            {c.lastUpdated ? (
              <p className="doc-updated">
                {zh ? "最后更新于 " : "Last updated "}<time dateTime={c.lastUpdated}>{c.lastUpdated}</time>
              </p>
            ) : null}
            {ctas.length ? (
              <p className="doc-ctas">
                {ctas.map((cta) => (
                  <a
                    key={cta.href}
                    className={cta.primary ? "ss-primary" : "ss-secondary"}
                    href={cta.href === "/" ? "/#tool" : cta.href}
                  >
                    {cta.label}
                  </a>
                ))}
              </p>
            ) : null}
          </header>
          {sections.map((section) => (
            <section key={section.id} id={section.id} className="doc-section">
              {section.title ? <h2>{section.title}</h2> : null}
              {section.body ? <p>{inline(section.body)}</p> : null}
              {section.table ? (
                <>
                  <div className="ss-scroll">
                    <table className="score-table">
                      {section.table.caption ? <caption>{section.table.caption}</caption> : null}
                      <thead>
                        <tr>
                          {section.table.columns.map((column) => (
                            <th key={column} scope="col">
                              {column}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {section.table.rows.map((row, index) => (
                          <tr key={index}>
                            {row.cells.map((cell, cellIndex) => (
                              <td key={cellIndex}>{inline(cell)}</td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {section.table.lastCheckedAt ? (
                    <p className="score-table-note">
                      {zh ? "规则最后核对于" : "Rules last reviewed on"}{" "}
                      <time dateTime={section.table.lastCheckedAt}>{section.table.lastCheckedAt}</time>
                      {zh ? "；工具按同一套规则在浏览器里扣分。" : ". The tool uses these rules to calculate deductions in your browser."}
                    </p>
                  ) : null}
                </>
              ) : null}
              {section.items ? (
                <Points items={section.items.map((item) => ({ title: item.title, text: item.body }))} />
              ) : null}
            </section>
          ))}
          {postScorer ? (
            <section id="post-scorer" className="doc-section">
              <h2>{zh ? "帖子优化：用首页工具打分并逐句改写" : "Post optimization: score and rewrite it with the homepage tool"}</h2>
              <p>
                {zh ? (
                  <>
                    首行钩子、去 AI 味、改前改后对照，这些帖子写法不再逐节展开：把帖子全文粘进
                    <a href="/#tool">首页的免费评分工具</a>
                    ，把优化对象切到「帖子」，就会按公开的八维规则打分，并对每个问题逐句给出「改前 → 改后」改写；计算在你的浏览器里完成，不用注册，也没有次数限制。帖子改好后，回到
                    <a href="#checklist">完整清单</a>
                    ，把个人主页一并过一遍。
                  </>
                ) : (
                  <>
                    The post-writing chapters that used to live here — first-line hooks, removing the AI tone, before/after comparisons, the deduction rules — no longer get sections of their own. Paste the full post into
                    {" "}
                    <a href="/#tool">the homepage tool</a>
                    {" "}with the task switched to post mode: it scores the post against the public eight-dimension rules and returns a sentence-by-sentence before → after rewrite for every flagged line. The computation runs in your browser — no sign-up, no usage limit. When the post reads right, return to the
                    {" "}
                    <a href="#checklist">full checklist</a>
                    {" "}above and give your profile the same pass.
                  </>
                )}
              </p>
            </section>
          ) : null}
          {faq.length ? (
            <section id="faq" className="doc-section">
              <h2>{zh ? "常见问题" : "Frequently asked questions"}</h2>
              <div className="faq-open">
                {faq.map((entry) => (
                  <div key={entry.question} className="faq-item">
                    <h3>{entry.question}</h3>
                    <p>{inline(entry.answer)}</p>
                  </div>
                ))}
              </div>
              <p>
                {zh ? "改完档案后，把文本粘贴到" : "After editing your profile, paste it into the "}<a href="/#tool">{zh ? "免费评分工具" : "free scoring tool"}</a>{zh ? "逐项打分；方案与额度见" : ". For plans and limits, see "}
                <a href="/pricing/">{zh ? "价格页" : "pricing"}</a>{zh ? "；各档位收费、免费范围与付费时机的完整说明见" : "; for the complete picture — tier prices, what stays free, and when paying is worth it — see the "}
                <a href={zh ? "/zh/pricing-guide/" : "/pricing-guide/"}>{zh ? "收费指南" : "pricing guide"}</a>{zh ? "。" : "."}
              </p>
            </section>
          ) : null}
        </article>
      </main>
      <SiteFooter config={siteConfig} />
    </>
  );
}

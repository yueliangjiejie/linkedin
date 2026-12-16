import { pageLanguage } from "@/lib/i18n";
import type { Route } from "@/lib/content";
import { inline, Points } from "@/components/Layout";
import ScoreRewriteTool from "./ScoreRewriteTool";
import { uiStringsFor } from "@/lib/ui-strings";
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

/**
 * The LinkedIn profile-optimization guide (content/profile.json, rendered
 * verbatim). Same document family as /pricing/: shared header, footer, doc
 * article, the kit's Points for item lists and the open FAQ. The content's
 * call-to-action points at the homepage tool, so "/" maps to "/#tool" like
 * every other page does.
 */
export default function ProfilePage({ route, content }: ProfilePageProps) {
  const zh = pageLanguage(route.path) === "zh";
  const c = content as ProfileContent;
  const sections = c.sections ?? [];
  const faq = c.faq ?? [];
  const ctas = c.ctas ?? [];
  const toolStrings = uiStringsFor(pageLanguage(route.path));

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
              {section.id === "post-scorer" ? <ScoreRewriteTool language={pageLanguage(route.path)} labels={toolStrings} initialTask="post" /> : null}
              {section.items ? (
                <Points items={section.items.map((item) => ({ title: item.title, text: item.body }))} />
              ) : null}
            </section>
          ))}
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

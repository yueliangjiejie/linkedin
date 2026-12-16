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
type PricingGuideContent = {
  h1?: string;
  heroText?: string;
  lastUpdated?: string;
  ctas?: CtaLike[];
  sections?: SectionLike[];
  faq?: Array<{ question: string; answer: string }>;
};
type PricingGuidePageProps = { route: Route; content: unknown; config: unknown };

/**
 * The LinkedIn 优化收费 guide (content/pricing-guide.json, rendered verbatim).
 * Same document family as /pricing/ and /profile/: shared chrome, doc
 * article, the kit's Points for item lists, the tier table in the
 * compare-table frame, and the open FAQ. Content call-to-actions map "/" to
 * the home tool anchor like every other page and keep /zh/ readers inside
 * /zh/, and the closing paragraph walks readers to the profile guide
 * (sibling) and back to the free tool. The page quotes the current tiers as
 * copy only — it opens no checkout and changes no pricing, billing, or
 * scoring code.
 */
export default function PricingGuidePage({ route, content }: PricingGuidePageProps) {
  const zh = pageLanguage(route.path) === "zh";
  const c = content as PricingGuideContent;
  const sections = c.sections ?? [];
  const faq = c.faq ?? [];
  const ctas = c.ctas ?? [];

  const localizedHref = (href: string) => {
    if (href === "/") return zh ? "/zh/#tool" : "/#tool";
    if (zh && href.startsWith("/")) return `/zh${href}`;
    return href;
  };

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
                    href={localizedHref(cta.href)}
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
                  <div className="table-scroll">
                    <table className="compare-table doc-table">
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
                            {row.cells.map((cell, cellIndex) =>
                              cellIndex === 0 ? (
                                <th key={cellIndex} scope="row">
                                  {inline(cell)}
                                </th>
                              ) : (
                                <td key={cellIndex}>{inline(cell)}</td>
                              )
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {section.table.lastCheckedAt ? (
                    <p className="table-note">
                      {zh ? "价格核对于" : "Prices checked on"}{" "}
                      <time dateTime={section.table.lastCheckedAt}>{section.table.lastCheckedAt}</time>
                      {zh ? "，如有调整以价格页为准。" : ". The pricing page shows the current price."}
                    </p>
                  ) : null}
                </>
              ) : null}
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
            </section>
          ) : null}
          <p>
            {zh ? "不知道从哪改起？先照" : "Not sure where to start? Work through the "}
            <a href={zh ? "/zh/profile/" : "/profile/"}>{zh ? "个人主页优化指南" : "profile optimization guide"}</a>
            {zh ? "逐项过一遍，再回" : " item by item, then come back to the "}
            <a href={zh ? "/zh/#tool" : "/#tool"}>{zh ? "首页" : "home page"}</a>
            {zh ? "免费评分。" : " for a free score."}
          </p>
        </article>
      </main>
      <SiteFooter config={siteConfig} />
    </>
  );
}

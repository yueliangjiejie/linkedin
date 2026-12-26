import { Fragment } from "react";

import zhPostsContent from "@/content/zh-posts.json";
import { inline } from "@/components/Layout";
import ScoreRewriteTool from "@/components/native/ScoreRewriteTool";
import { SiteFooter, SiteHeader, SkipLink } from "@/components/site/SiteChrome";
import {
  absoluteSiteUrl,
  isPreviewDeployment,
  ogLocaleFor,
  siteConfig,
} from "@/lib/site-config";
import { uiStringsFor } from "@/lib/ui-strings";

// Shapes of content/zh-posts.json — the strategy page's own content file,
// drafted from the live site's current copy; this page only renders it.
type ItemLike = { title: string; body: string };
type TableLike = {
  caption?: string;
  columns: string[];
  rows: Array<{ cells: string[] }>;
  lastCheckedAt?: string;
};
type SectionLike = {
  id: string;
  title?: string;
  body?: string;
  steps?: ItemLike[];
  items?: ItemLike[];
  table?: TableLike;
};
type CtaLike = { label: string; href: string; primary?: boolean };
type ZhPostsContent = {
  title: string;
  description: string;
  h1: string;
  heroText: string;
  lastUpdated: string;
  ctas: CtaLike[];
  sections: SectionLike[];
  faq: Array<{ question: string; answer: string }>;
};

// The route is authored straight under app/ outside the generated contract
// config, so this document owns its own <html>/<head> the same way
// PageRenderer does for contract routes: charset, viewport, the /zh/posts/
// canonical and preview noindex included.
const CANONICAL_PATH = "/zh/posts/";

// SEO strings pinned by the 2026-12-26 growth plan: the route's exported
// metadata below plus their og mirrors. Page metadata overrides
// app/layout.tsx's "Shipsite Generated Site" default in the exported head —
// an explicit <title> inside this document's JSX never beat it, which is why
// the 2026-12-24 copy never reached the live head. Nothing else on the page
// changes.
const PAGE_TITLE = "LinkedIn 帖子优化：免费逐项评分与逐句改写 | LinkedIn Optimizer";
const PAGE_DESCRIPTION =
  "粘入帖子全文，浏览器内免费逐项评分与逐句改写，文本不上传；八维评分规则全部公开，钩子与去 AI 味逐条给出改前改后对照，复制即可替换。";

// Next injects these into the exported head ahead of the layout default, so
// /zh/posts ships exactly this title and description; every other route
// keeps the root layout's metadata untouched.
export const metadata = {
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
};

export default function ZhPostsPage() {
  const c = zhPostsContent as ZhPostsContent;
  const s = uiStringsFor("zh");
  const canonical = absoluteSiteUrl(CANONICAL_PATH);
  const ogImage = siteConfig.ogImage ? absoluteSiteUrl(siteConfig.ogImage) : null;

  return (
    <html lang="zh">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        {/* The <title> and meta description come from the route's exported
            metadata above, ahead of the layout default in the exported head;
            the rest of this document's head stays authored. */}
        <link rel="canonical" href={canonical} />
        <meta
          name="robots"
          content={isPreviewDeployment() ? "noindex, nofollow" : "index, follow"}
        />
        <meta property="og:site_name" content={siteConfig.brandName} />
        <meta property="og:type" content="article" />
        <meta property="og:locale" content={ogLocaleFor("zh")} />
        <meta property="og:title" content={PAGE_TITLE} />
        <meta property="og:description" content={PAGE_DESCRIPTION} />
        <meta property="og:url" content={canonical} />
        {ogImage ? <meta property="og:image" content={ogImage} /> : null}
      </head>
      <body>
        <SkipLink />
        <SiteHeader config={siteConfig} />
        <main id="main">
          <div className="doc">
            <header className="doc-head">
              <h1>{c.h1}</h1>
              <p className="doc-lede">{c.heroText}</p>
            </header>
            {c.sections.map((section) => {
              switch (section.id) {
                case "post-scorer":
                  // The content announces the scorecard right below this
                  // section: the homepage's own tool, preset to 帖子 mode so a
                  // paste scores against the published eight dimensions and
                  // returns per-sentence rewrites — all in the browser.
                  return (
                    <Fragment key={section.id}>
                      <section className="doc-section" id={section.id}>
                        <h2>{section.title}</h2>
                        <p>{inline(section.body ?? "")}</p>
                      </section>
                      <ScoreRewriteTool language="zh" labels={s} initialTask="post" />
                    </Fragment>
                  );
                case "how-to":
                  return (
                    <section className="doc-section" key={section.id} id={section.id}>
                      <h2>{section.title}</h2>
                      <p>{inline(section.body ?? "")}</p>
                      <ul className="score-steps">
                        {(section.steps ?? []).map((step) => (
                          <li key={step.title}>
                            <strong>{step.title}</strong>
                            <p>{inline(step.body)}</p>
                          </li>
                        ))}
                      </ul>
                    </section>
                  );
                case "scoring-rules": {
                  const table = section.table;
                  return (
                    <section className="doc-section" key={section.id} id={section.id}>
                      <h2>{section.title}</h2>
                      <p>{inline(section.body ?? "")}</p>
                      {table ? (
                        <>
                          <div className="ss-scroll">
                            <table className="score-table">
                              {table.caption ? <caption>{table.caption}</caption> : null}
                              <thead>
                                <tr>
                                  {table.columns.map((column) => (
                                    <th key={column} scope="col">
                                      {column}
                                    </th>
                                  ))}
                                </tr>
                              </thead>
                              <tbody>
                                {table.rows.map((row, index) => (
                                  <tr key={index}>
                                    {row.cells.map((cell, cellIndex) => (
                                      <td key={cellIndex}>{inline(cell)}</td>
                                    ))}
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                          {table.lastCheckedAt ? (
                            <p className="score-table-note">
                              规则最后核对于{" "}
                              <time dateTime={table.lastCheckedAt}>{table.lastCheckedAt}</time>
                              ；工具就按这张表在浏览器里计算。
                            </p>
                          ) : null}
                        </>
                      ) : null}
                    </section>
                  );
                }
                case "sentence-rewrite":
                  return (
                    <section className="doc-section" key={section.id} id={section.id}>
                      <h2>{section.title}</h2>
                      <p>{inline(section.body ?? "")}</p>
                      <ul className="doc-list">
                        {(section.items ?? []).map((item) => (
                          <li key={item.title}>
                            <strong>{item.title}</strong>
                            <p>{inline(item.body)}</p>
                          </li>
                        ))}
                      </ul>
                    </section>
                  );
                default:
                  return (
                    <section className="doc-section" key={section.id} id={section.id}>
                      <h2>{section.title}</h2>
                      <p>{inline(section.body ?? "")}</p>
                    </section>
                  );
              }
            })}
            <section className="doc-section" id="faq">
              <h2>常见问题</h2>
              <div className="faq-open">
                {c.faq.map((entry) => (
                  <div key={entry.question} className="faq-item">
                    <h3>{entry.question}</h3>
                    <p>{inline(entry.answer)}</p>
                  </div>
                ))}
              </div>
            </section>
            <div className="doc-ctas">
              {c.ctas.map((cta) => (
                <a
                  key={cta.label}
                  className={cta.primary ? "ss-primary" : "ss-secondary"}
                  href={cta.href === "/" ? "/#tool" : cta.href}
                >
                  {cta.label}
                </a>
              ))}
            </div>
          </div>
        </main>
        <SiteFooter config={siteConfig} />
      </body>
    </html>
  );
}

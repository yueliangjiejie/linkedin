import type { Route } from "@/lib/content";
import { inline } from "@/components/Layout";
import { SiteFooter, SiteHeader, SkipLink } from "@/components/site/SiteChrome";
import { siteConfig } from "@/lib/site-config";
import { uiStringsFor } from "@/lib/ui-strings";
import siteConfigJson from "@/lib/site-config.json";

type ItemLike = { title: string; body: string };
type DocSectionLike = {
  id: string;
  title?: string;
  body?: string;
  items?: ItemLike[];
};
type FaqEntryLike = { question: string; answer: string };
type DocContent = {
  h1?: string;
  heroText?: string;
  sections?: DocSectionLike[];
  faq?: FaqEntryLike[];
};

/**
 * The legal documents (privacy, terms, cookies, refund) share one drawing:
 * a single reading column, the page's sections in the content file's order,
 * its FAQ when it carries one, and one quiet way back to the scoring card.
 */
export default function LegalDocPage({ route, content }: { route: Route; content: unknown }) {
  const c = content as DocContent;
  const sections = c.sections ?? [];
  const faq = c.faq ?? [];
  const s = uiStringsFor(siteConfigJson.language);

  return (
    <>
      <SkipLink />
      <SiteHeader config={siteConfig} />
      <main id="main">
        <article className="doc">
          <header className="doc-head">
            <h1>{c.h1}</h1>
            {c.heroText ? <p className="doc-lede">{inline(c.heroText)}</p> : null}
          </header>
          {sections.map((section) => (
            <section key={section.id} id={section.id} className="doc-section">
              {section.title ? <h2>{section.title}</h2> : null}
              {section.body ? <p>{inline(section.body)}</p> : null}
              {section.items ? (
                <ul className="doc-list">
                  {section.items.map((item) => (
                    <li key={item.title}>
                      <strong>{item.title}</strong>
                      <p>{inline(item.body)}</p>
                    </li>
                  ))}
                </ul>
              ) : null}
            </section>
          ))}
          {faq.length > 0 ? (
            <section id="faq" className="doc-section">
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
          <p className="doc-back">
            <a href="/#tool">{s.docBackToTool}</a>
          </p>
        </article>
      </main>
      <SiteFooter config={siteConfig} />
    </>
  );
}

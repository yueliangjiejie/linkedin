import type { Route } from "@/lib/content";
import { inline, Points } from "@/components/Layout";
import { SiteFooter, SiteHeader, SkipLink } from "@/components/site/SiteChrome";
import { siteConfig } from "@/lib/site-config";

type ItemLike = { title: string; body: string };
type SectionLike = { id: string; title?: string; body?: string; items?: ItemLike[] };
type CtaLike = { label: string; href: string; primary?: boolean };
type ProfileContent = {
  h1?: string;
  heroText?: string;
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
  const c = content as ProfileContent;
  const sections = c.sections ?? [];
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
              {section.items ? (
                <Points items={section.items.map((item) => ({ title: item.title, text: item.body }))} />
              ) : null}
            </section>
          ))}
          {faq.length ? (
            <section id="faq" className="doc-section">
              <h2>常见问题</h2>
              <div className="faq-open">
                {faq.map((entry) => (
                  <div key={entry.question} className="faq-item">
                    <h3>{entry.question}</h3>
                    <p>{inline(entry.answer)}</p>
                  </div>
                ))}
              </div>
              <p>
                改完档案后，把文本粘贴到<a href="/#tool">免费评分工具</a>逐项打分；方案与额度见
                <a href="/pricing/">价格页</a>。
              </p>
            </section>
          ) : null}
        </article>
      </main>
      <SiteFooter config={siteConfig} />
    </>
  );
}

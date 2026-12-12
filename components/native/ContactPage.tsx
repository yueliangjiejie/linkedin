import type { Route } from "@/lib/content";
import { inline } from "@/components/Layout";
import { SiteFooter, SiteHeader, SkipLink } from "@/components/site/SiteChrome";
import { siteConfig } from "@/lib/site-config";
import { uiStringsFor } from "@/lib/ui-strings";
import siteConfigJson from "@/lib/site-config.json";
import ContactForm, { type ContactLabels } from "./ContactForm";

type ItemLike = { title: string; body: string };
type ContactSection = { id: string; title?: string; body?: string; items?: ItemLike[] };
type ContactContent = {
  h1?: string;
  heroText?: string;
  sections?: ContactSection[];
};

/**
 * The contact page: the form is the page's front door (left, on its own card);
 * the copy that tells visitors what to write and what happens next sits beside
 * it, in the content file's order.
 */
export default function ContactPage({ route, content }: { route: Route; content: unknown }) {
  const c = content as ContactContent;
  const s = uiStringsFor(siteConfigJson.language);
  const labels: ContactLabels = {
    name: s.contactName,
    email: s.contactEmail,
    message: s.contactMessage,
    emailInvalid: s.contactEmailInvalid,
    submit: s.contactSubmit,
    pending: s.contactPending,
    missing: s.contactMissing,
    working: s.contactWorking,
    sent: s.contactSent,
    error: s.contactError,
    network: s.contactNetwork,
  };

  return (
    <>
      <SkipLink />
      <SiteHeader config={siteConfig} />
      <main id="main">
        <article className="doc contact">
          <header className="doc-head">
            <h1>{c.h1}</h1>
            {c.heroText ? <p className="doc-lede">{inline(c.heroText)}</p> : null}
          </header>
          <div className="contact-grid">
            <section className="contact-card" aria-label={s.contactFormAria}>
              <ContactForm labels={labels} />
            </section>
            <div className="contact-aside">
              {(c.sections ?? []).map((section) => (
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
            </div>
          </div>
          <p className="doc-back">
            <a href="/#tool">{s.docBackToTool}</a>
          </p>
        </article>
      </main>
      <SiteFooter config={siteConfig} />
    </>
  );
}

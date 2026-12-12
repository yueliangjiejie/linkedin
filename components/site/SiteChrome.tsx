import { Brand, Footer, Header } from "@/components/Layout";
import type { Route } from "@/lib/content";
import { normalizeRoutePath, siteConfig } from "@/lib/site-config";
import { uiStringsFor } from "@/lib/ui-strings";

/** The skip link every page renders as its first element. */
export function SkipLink() {
  const s = uiStringsFor(siteConfig.language);
  return (
    <a className="ss-skip" href="#main">
      {s.skipLink}
    </a>
  );
}

/** The shared header row: brand, the config's nav with aria-current, the free-scoring CTA. */
export function SiteHeader({ route }: { route: Route }) {
  const s = uiStringsFor(siteConfig.language);
  const current = normalizeRoutePath(route.path);
  return (
    <Header
      brand={
        <Brand
          name={siteConfig.brandName}
          logo={siteConfig.brandLogo ? <img src={siteConfig.brandLogo} alt="" width={32} height={32} /> : undefined}
          href="/"
        />
      }
      links={siteConfig.nav.map((item) => (
        <a key={item.href} href={item.href} aria-current={normalizeRoutePath(item.href) === current ? "page" : undefined}>
          {item.label}
        </a>
      ))}
      actions={
        <a className="ss-cta" href="/#tool">
          {s.headerCta}
        </a>
      }
      menuLabel={s.menu}
    />
  );
}

/** The shared footer: the config's groups (every inner page is in one) and the small print. */
export function SiteFooter() {
  const year = new Date().getFullYear();
  const groups = siteConfig.footerGroups ?? [];
  return (
    <Footer
      smallprint={
        <>
          <span>
            © {year} {siteConfig.brandName}
          </span>
          {siteConfig.footerNote ? <span>{siteConfig.footerNote}</span> : null}
        </>
      }
    >
      {groups.map((group) => (
        <div key={group.title}>
          <h2>{group.title}</h2>
          <ul>
            {group.links.map((link) => (
              <li key={link.href}>
                <a href={link.href}>{link.label}</a>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </Footer>
  );
}

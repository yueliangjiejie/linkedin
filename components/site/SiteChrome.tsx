"use client";

import { Brand, Footer, Header } from "@/components/Layout";
import { usePathname } from "next/navigation";
import { normalizeRoutePath, siteConfig } from "@/lib/site-config";
import type { SiteConfig } from "@/lib/site-config";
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
export function SiteHeader({ config, currentPath }: { config: SiteConfig; currentPath?: string }) {
  const s = uiStringsFor(siteConfig.language);
  const pathname = usePathname();
  const current = normalizeRoutePath(currentPath ?? pathname ?? "/");
  return (
    <Header
      brand={
        <Brand
          name={config.brandName}
          logo={config.brandLogo ? <img className="brand-logo" src={config.brandLogo} alt="" width={32} height={32} /> : undefined}
          href="/"
        />
      }
      links={config.nav.map((item) => (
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
export function SiteFooter({ config }: { config: SiteConfig }) {
  const year = new Date().getFullYear();
  const groups = config.footerGroups ?? [];
  return (
    <Footer
      smallprint={
        <>
          <span>
            © {year} {config.brandName}
          </span>
          {config.footerNote ? <span>{config.footerNote}</span> : null}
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

"use client";

import { Brand, Footer, Header } from "@/components/Layout";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { normalizeRoutePath, splitLocalePath } from "@/lib/site-config";
import type { SiteConfig } from "@/lib/site-config";
import { uiStringsFor } from "@/lib/ui-strings";

const labels: Record<string, string> = {
  "/linkedin-content-calendar/": "Content calendar",
  "/": "Free scoring tool", "/profile/": "Profile guide", "/pricing/": "Pricing",
  "/contact/": "Contact", "/privacy/": "Privacy policy", "/terms/": "Terms of service",
  "/cookies/": "Cookie policy", "/refund/": "Refunds and cancellations",
};

function useLanguage() {
  const path = usePathname() || "/";
  return { path, zh: splitLocalePath(path).locale?.code === "zh" };
}

/** The skip link every page renders as its first element. */
export function SkipLink() {
  const s = uiStringsFor(useLanguage().zh ? "zh" : "en");
  return (
    <a className="ss-skip" href="#main">
      {s.skipLink}
    </a>
  );
}

/** The shared header row: brand, the config's nav with aria-current, the free-scoring CTA. */
export function SiteHeader({ config, currentPath }: { config: SiteConfig; currentPath?: string }) {
  const { path, zh } = useLanguage();
  const s = uiStringsFor(zh ? "zh" : "en");
  const current = splitLocalePath(currentPath ?? path).basePath;
  const opposite = zh ? path.slice(3) || "/" : "/zh" + path;
  const [suffix, setSuffix] = useState("");
  useEffect(() => {
    // Keep the original query encoding and follow in-page navigation.
    const sync = () => setSuffix(window.location.search + window.location.hash);
    sync();
    window.addEventListener("hashchange", sync);
    window.addEventListener("popstate", sync);
    return () => {
      window.removeEventListener("hashchange", sync);
      window.removeEventListener("popstate", sync);
    };
  }, [path]);
  return (
    <Header
      brand={
        <Brand
          name={config.brandName}
          logo={config.brandLogo ? <img className="brand-logo" src={config.brandLogo} alt="" width={32} height={32} /> : undefined}
          href={zh ? "/zh/" : "/"}
        />
      }
      links={config.nav.map((item) => (
        <a key={item.href} href={zh ? "/zh" + item.href : item.href} aria-current={normalizeRoutePath(item.href) === current ? "page" : undefined}>
          {zh ? item.label : labels[item.href] || item.label}
        </a>
      ))}
      actions={
        <>
          <a className="language-link" href={opposite + suffix} lang={zh ? "en" : "zh"}>
            {zh ? "English" : "中文"}
          </a>
          <a className="ss-cta" href={zh ? "/zh/#tool" : "/#tool"}>
            {s.headerCta}
          </a>
        </>
      }
      menuLabel={s.menu}
    />
  );
}

/** The shared footer: the config's groups (every inner page is in one) and the small print. */
export function SiteFooter({ config }: { config: SiteConfig }) {
  const { zh } = useLanguage();
  const year = new Date().getFullYear();
  const groups = config.footerGroups ?? [];
  return (
    <Footer
      smallprint={
        <>
          <span>
            © {year} {config.brandName}
          </span>
          {config.footerNote ? <span>{zh ? config.footerNote : "Independent tool, unaffiliated with LinkedIn. Scores and suggestions do not guarantee rankings or traffic. We usually reply within two business days."}</span> : null}
        </>
      }
    >
      {groups.map((group) => (
        <div key={group.title}>
          <h2>{zh ? group.title : group.title === "产品" ? "Product" : "Policies"}</h2>
          <ul>
            {group.links.map((link) => (
              <li key={link.href}>
                <a href={zh ? "/zh" + link.href : link.href}>{zh ? link.label : labels[link.href] || link.label}</a>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </Footer>
  );
}

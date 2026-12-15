import type { Metadata } from "next";
import { siteConfig, findRoute, isPreviewDeployment, absoluteSiteUrl } from "@/lib/site-config";
import { loadPageContent } from "@/lib/content-loader";
import { PageRenderer } from "@/components/PageRenderer";
import { DEFAULT_LOCALE, ROOT_PAGE_COPY } from "@/lib/i18n";

const homeRoute = findRoute("/") ?? siteConfig.routes[0];

export async function generateMetadata(): Promise<Metadata> {
  const content = await loadPageContent(homeRoute.contentKey, homeRoute);
  const copy = ROOT_PAGE_COPY[DEFAULT_LOCALE];
  return {
    // The same chain PageRenderer uses for pageTitle/pageDescription, led by
    // the default locale's copy: the exported root document is English.
    title: copy.title || content.title || homeRoute.title || content.h1,
    description: (copy.description || content.description || homeRoute.description || content.heroText || content.h1).slice(0, 300),
    robots: isPreviewDeployment()
      ? { index: false, follow: false }
      : { index: homeRoute.index, follow: true },
    // Both locales reference the one exported root document: zh has the
    // shareable /?lang=zh form, which lib/i18n.ts's bootstrap applies and
    // stores; x-default points at the English default.
    alternates: {
      languages: {
        en: absoluteSiteUrl("/"),
        zh: `${absoluteSiteUrl("/")}?lang=zh`,
        "x-default": absoluteSiteUrl("/"),
      },
    },
  };
}

export default async function HomePage() {
  const content = await loadPageContent(homeRoute.contentKey, homeRoute);
  // The export is built in the default locale (English): the root document's
  // locale-owned fields are overlaid here, and visitors who stored zh get the
  // same fields swapped back to ROOT_PAGE_COPY.zh by the bootstrap script
  // mounted from app/layout.tsx.
  const copy = ROOT_PAGE_COPY[DEFAULT_LOCALE];
  const localized = {
    ...content,
    title: copy.title,
    description: copy.description,
    h1: copy.h1,
    heroText: copy.heroText,
  };
  return <PageRenderer route={homeRoute} content={localized} config={siteConfig} />;
}

import type { MetadataRoute } from "next";
import { absoluteSiteUrl, localePublicPath, normalizeRoutePath, siteConfig } from "../lib/site-config";
// Strategy pages authored directly under app/ (outside the contract config)
// join the same sitemap; the Chinese「linkedin 优化收费」posts page draws its
// lastmod from its own content file, never the build time.
import zhPostsContent from "../content/zh-posts.json";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  // /pricing-guide/ moved to /pricing/ (301 at the edge): the retired
  // address stays out of the sitemap, for the root routes and every locale.
  const retired = (path: string) => normalizeRoutePath(path) === "/pricing-guide";
  const primary: MetadataRoute.Sitemap = siteConfig.routes.filter((route) => route.index !== false && !retired(route.path)).map((route) => ({
    url: absoluteSiteUrl(route.path === "/" ? "/" : route.path),
    // The page's own last content change (written when its words are), never the build time.
    ...(route.lastModified ? { lastModified: route.lastModified } : {}),
    changeFrequency: route.path === "/" ? "weekly" : "monthly",
    priority: route.path === "/" ? 1 : 0.7,
  }));
  // Locale pages ship in the same sitemap under their public /{code}/ paths;
  // a site without locales contributes nothing here.
  const locales: MetadataRoute.Sitemap = (siteConfig.locales ?? []).flatMap((locale) =>
    locale.routes.filter((route) => route.index !== false && !retired(route.path)).map((route) => ({
      url: absoluteSiteUrl(localePublicPath(locale.code, route.path)),
      ...(route.lastModified ? { lastModified: route.lastModified } : {}),
      changeFrequency: normalizeRoutePath(route.path) === "/" ? "weekly" as const : "monthly" as const,
      priority: normalizeRoutePath(route.path) === "/" ? 0.8 : 0.6,
    })));
  // Pages authored directly under app/ (outside the contract config): the
  // Chinese posts page, at the locale pages' monthly priority.
  const strategy: MetadataRoute.Sitemap = [
    {
      url: absoluteSiteUrl("/zh/posts/"),
      lastModified: zhPostsContent.lastUpdated,
      changeFrequency: "monthly",
      priority: 0.6,
    },
  ];
  return [...primary, ...locales, ...strategy];
}

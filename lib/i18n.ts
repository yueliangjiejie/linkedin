/**
 * The site's locale layer.
 *
 * English is the default language of the exported site; Chinese is the
 * secondary locale, kept reachable through the header language toggle.
 *
 * The app is a static export — every URL is one prebuilt HTML document and no
 * server reads a cookie — so the layer runs in the visitor's browser:
 *
 *  1. The export is BUILT in the default locale: app/page.tsx overlays the
 *     root document's title/description/H1/hero with ROOT_PAGE_COPY.en, and
 *     lib/site-config.ts pins siteConfig.language to DEFAULT_LOCALE so every
 *     page emits lang="en" (PageRenderer, the 404 document, og:locale).
 *  2. localeBootstrapScript() (embedded once by app/layout.tsx) resolves the
 *     visitor's locale — ?lang= first, then localStorage, then the cookie,
 *     then English — applies <html lang> before first paint, swaps the root
 *     document's locale-owned copy to ROOT_PAGE_COPY.zh for Chinese readers,
 *     and mounts the toggle in the header's actions row.
 *  3. A choice is stored in BOTH localStorage and a cookie (one year), so a
 *     refresh keeps it; ?lang= pins one shareable URL (/?lang=zh), which is
 *     also the zh alternate in the root page's hreflang cluster.
 */

export type SiteLocale = "en" | "zh";

/** First visit has no stored preference, so English it is. */
export const DEFAULT_LOCALE: SiteLocale = "en";

export const SUPPORTED_LOCALES: readonly SiteLocale[] = ["en", "zh"];

/** localStorage key holding the visitor's language choice. */
export const LOCALE_STORAGE_KEY = "lio.locale";

/** Cookie holding the same choice (path=/, one year, SameSite=Lax). */
export const LOCALE_COOKIE = "lio_locale";

/** Query parameter that pins the locale for a visit: the shareable /?lang=zh. */
export const LOCALE_QUERY_PARAM = "lang";

/** The root document's locale-owned strings. zh carries the site's existing
 * Chinese copy verbatim — kept reachable through the toggle — and en is the
 * copy the export is built with. */
export const ROOT_PAGE_COPY: Record<
  SiteLocale,
  { title: string; description: string; h1: string; heroText: string }
> = {
  en: {
    title: "LinkedIn Optimizer | Free Score-by-Score Review and Rewrite Tool",
    description:
      "Score your LinkedIn profile or post dimension by dimension, for free: see exactly what is weak and get copy-ready rewrites. No sign-up, no usage limits — the Pro cloud rewrite returns a polished draft in seconds.",
    h1: "LinkedIn Optimizer: score every dimension, rewrite until it is ready to post",
    heroText:
      "Paste your profile or post text and the tool scores it on every dimension — from photo & banner, headline, and summary to post hooks and AI-flavored phrasing — showing where each one falls short and how to fix it. Scoring and the basic rewrites run on your device: no sign-up, no usage counter. When you want a publish-ready draft in seconds, step up to the Pro cloud rewrite.",
  },
  zh: {
    title: "Linkedin 优化｜免费逐项评分与改写工具",
    description:
      "免费逐项评分你的 LinkedIn 个人档案与帖子，指出问题、给可复制的改写建议；不用注册、不限次数。需要更地道的成品时，专业版在云端几秒完成。",
    h1: "LinkedIn 优化：逐项评分，改到能发布",
    heroText:
      "把你的个人档案或帖子文本粘进来，工具立即逐项打分：从头像与封面、专业标题、个人简介，到帖子钩子和去 AI 味，每项都说明差在哪、怎么改。评分和基础改写在你的设备上完成，不用注册，也没有使用计数；要几秒拿到可直接发布的成品时，再考虑专业版的云端改写。",
  },
};

/** The inline bootstrap: plain ES2017-style browser JS, no framework, so it
 * runs before hydration and can never break the page (every storage/URL
 * access is guarded). app/layout.tsx embeds the returned source once. */
export function localeBootstrapScript(): string {
  const payload = JSON.stringify({
    defaultLocale: DEFAULT_LOCALE,
    storageKey: LOCALE_STORAGE_KEY,
    cookie: LOCALE_COOKIE,
    param: LOCALE_QUERY_PARAM,
    rootPath: "/",
    htmlLang: { en: "en", zh: "zh" } as Record<SiteLocale, string>,
    switchLabel: { en: "中文", zh: "English" } as Record<SiteLocale, string>,
    switchAria: { en: "Switch to Chinese", zh: "Switch to English" } as Record<SiteLocale, string>,
    copy: ROOT_PAGE_COPY,
  });
  return `(function () {
  var P = ${payload};
  var LOCALES = ['en', 'zh'];
  function norm(v) { v = String(v || '').toLowerCase(); return LOCALES.indexOf(v) > -1 ? v : null; }
  function fromQuery() { try { return norm(new URLSearchParams(location.search).get(P.param)); } catch (e) { return null; } }
  function fromStorage() { try { return norm(window.localStorage.getItem(P.storageKey)); } catch (e) { return null; } }
  function fromCookie() {
    try {
      var m = document.cookie.match(new RegExp('(?:^|; )' + P.cookie + '=([A-Za-z]+)'));
      return m ? norm(m[1]) : null;
    } catch (e) { return null; }
  }
  function save(l) {
    try { window.localStorage.setItem(P.storageKey, l); } catch (e) {}
    try { document.cookie = P.cookie + '=' + l + ';path=/;max-age=31536000;samesite=lax'; } catch (e) {}
  }
  function active() { return fromQuery() || fromStorage() || fromCookie() || P.defaultLocale; }
  function isRoot() { return location.pathname === P.rootPath || location.pathname === P.rootPath + 'index.html'; }
  function applyDocument(l) {
    var root = document.documentElement;
    if (!root) return;
    root.setAttribute('lang', P.htmlLang[l] || l);
    root.setAttribute('data-locale', l);
  }
  function applyCopy(l) {
    if (!isRoot()) return;
    var c = P.copy && P.copy[l];
    if (!c) return;
    document.title = c.title;
    var meta = document.querySelector('meta[name="description"]');
    if (meta) meta.setAttribute('content', c.description);
    var h1 = document.querySelector('main h1') || document.querySelector('h1');
    if (h1) h1.textContent = c.h1;
    var lead = document.querySelector('.ss-hero-intro p');
    if (lead) lead.textContent = c.heroText;
  }
  function syncUrl(l) {
    try {
      var params = new URLSearchParams(location.search);
      if (l === P.defaultLocale) { params.delete(P.param); } else { params.set(P.param, l); }
      var q = params.toString();
      history.replaceState(null, '', location.pathname + (q ? '?' + q : '') + location.hash);
    } catch (e) {}
  }
  var button = null;
  function paintButton(l) {
    if (!button) return;
    button.textContent = P.switchLabel[l] || '';
    button.setAttribute('aria-label', P.switchAria[l] || '');
  }
  function toggle() {
    var next = active() === 'zh' ? 'en' : 'zh';
    save(next);
    syncUrl(next);
    applyDocument(next);
    applyCopy(next);
    paintButton(next);
  }
  function mount(l) {
    if (button || !isRoot()) return;
    var host = document.querySelector('.ss-header-actions');
    if (!host) return;
    button = document.createElement('button');
    button.type = 'button';
    button.className = 'lio-locale-toggle';
    button.addEventListener('click', toggle);
    host.appendChild(button);
    paintButton(l);
    var style = document.createElement('style');
    style.textContent = '.lio-locale-toggle{font:inherit;font-size:0.875rem;line-height:1;padding:8px 14px;border:1.5px solid currentColor;border-radius:10px;background:transparent;color:inherit;cursor:pointer;white-space:nowrap}.lio-locale-toggle:hover{opacity:0.75}';
    document.head.appendChild(style);
  }
  var initial = active();
  if (fromQuery()) { save(initial); }
  applyDocument(initial);
  function init() { applyCopy(initial); mount(initial); }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();`;
}

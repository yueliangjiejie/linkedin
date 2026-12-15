"use client";
// The owner's analytics ids live once in the site's own settings
// (lib/site-config.json, `analyticsTags` — the Cloudflare Web Analytics beacon
// token among them), so a later id change needs no code here — no id is
// written into this file or read from the environment. Mounted once by the root layout; renders nothing and, on the
// production build only (NEXT_PUBLIC_BUILD_ENV=production), never on a
// preview, installs each vendor's tag once:
//   GA4      — the gtag.js bootstrap in code, then googletagmanager.com/gtag/js?id=<ga4>;
//   Clarity  — the clarity stub in code, then clarity.ms/tag/<clarity>;
//   GTM      — the dataLayer gtm.start event in code, then googletagmanager.com/gtm.js?id=<gtm>;
//   Cloudflare — static.cloudflareinsights.com/beacon.min.js with data-cf-beacon;
//   Plausible — analyticsTags.plausible.src (read from the config) with data-domain.
// Every address in this file is one of these vendors'; the vendor bootstrap
// is ordinary code in the effect, never script text. The site's CSP
// (worker.mjs withMeasurementHosts) already allows these hosts and the
// config's Plausible host (scripts/csp-script-hosts.mjs).
import { useEffect } from "react";
import { siteConfig } from "../lib/site-config";

export function AnalyticsTags() {
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_BUILD_ENV !== "production") return;
    const tags = siteConfig.analyticsTags;
    if (!tags) return;
    const w = window as any;
    // Header, Footer and ToolFrame-style remounts must not stack tags: one install.
    if (w.__analyticsTagsInstalled) return;
    w.__analyticsTagsInstalled = true;
    const addScript = (src: string, attrs: Record<string, string> = {}) => {
      const script = document.createElement("script");
      script.src = src;
      script.async = true;
      for (const [name, value] of Object.entries(attrs)) script.setAttribute(name, value);
      document.head.appendChild(script);
    };
    if (tags.ga4) {
      w.dataLayer = w.dataLayer || [];
      w.gtag = function () {
        w.dataLayer.push(arguments);
      };
      w.gtag("js", new Date());
      w.gtag("config", tags.ga4);
      addScript(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(tags.ga4)}`);
    }
    if (tags.clarity) {
      // The vendor's queue shim as ordinary code, exactly as the measurement
      // contract writes it: calls made before the tag loads replay once
      // clarity.ms/tag/<clarity> arrives.
      w.clarity =
        w.clarity ||
        function () {
          (w.clarity.q = w.clarity.q || []).push(arguments);
        };
      addScript(`https://www.clarity.ms/tag/${encodeURIComponent(tags.clarity)}`);
    }
    if (tags.gtm) {
      w.dataLayer = w.dataLayer || [];
      w.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
      addScript(`https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(tags.gtm)}`);
    }
    if (tags.cloudflare) {
      addScript("https://static.cloudflareinsights.com/beacon.min.js", {
        "data-cf-beacon": JSON.stringify({ token: tags.cloudflare }),
      });
    }
    if (tags.plausible?.src) {
      addScript(tags.plausible.src, { "data-domain": tags.plausible.domain ?? "" });
    }
  }, []);
  return null;
}

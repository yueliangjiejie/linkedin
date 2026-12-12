// The selling funnel's one delegate (lib/shipsite-funnel.d.ts declares it). The platform's build writes this file
// fresh from its own source on every formal build, so this copy only keeps the local build green between builds.
// It reports paywall_shown and cta_click from the kit's marks (components/Paywall.tsx cardMarks / ctaMarks):
//   a card:    [data-shipsite-paywall] + data-shipsite-moment / data-shipsite-offer / data-shipsite-variant?
//   its CTA:   [data-shipsite-cta] with the same tags (+ data-shipsite-checkout, data-product).
// The first install on a page wins.

const TAG = /^[a-z0-9][a-z0-9_.-]{0,39}$/i;

const tag = (element, name) => {
  const value = String(element && element.getAttribute ? element.getAttribute(name) : "").trim();
  return TAG.test(value) ? value : "";
};

export function installShipsiteFunnel(track) {
  if (typeof window === "undefined" || typeof document === "undefined" || typeof track !== "function") return null;
  const holder = window;
  if (holder.__shipsiteFunnel) return null; // the first install on a page wins
  holder.__shipsiteFunnel = true;

  const reported = new WeakSet();

  const report = (card) => {
    if (reported.has(card)) return;
    const moment = tag(card, "data-shipsite-moment");
    if (!moment) return;
    reported.add(card);
    const props = { moment };
    const offer = tag(card, "data-shipsite-offer");
    if (offer) props.offer = offer;
    const variant = tag(card, "data-shipsite-variant");
    if (variant) props.variant = variant;
    track("paywall_shown", props);
  };

  // A card counts as shown when the page paints it: an IntersectionObserver reports at real visibility
  // (a card the visitor never scrolls to is not a paywall they saw).
  let observer = null;
  try {
    observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        report(entry.target);
        observer.unobserve(entry.target);
      }
    }, { threshold: 0.4 });
  } catch {
    observer = null;
  }

  const adopt = (root) => {
    const cards = root.querySelectorAll ? root.querySelectorAll("[data-shipsite-paywall]") : [];
    for (const card of cards) {
      if (observer) observer.observe(card);
      else report(card);
    }
  };

  adopt(document);
  const changes = new MutationObserver((list) => {
    for (const change of list) {
      if (change.type !== "childList") continue;
      change.addedNodes.forEach((node) => {
        if (node instanceof Element) {
          if (node.matches("[data-shipsite-paywall]")) {
            if (observer) observer.observe(node);
            else report(node);
          }
          adopt(node);
        }
      });
    }
  });
  changes.observe(document.documentElement, { subtree: true, childList: true });

  document.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    const cta = target && target.closest ? target.closest("[data-shipsite-cta]") : null;
    if (!cta) return;
    const moment = tag(cta, "data-shipsite-moment");
    const offer = tag(cta, "data-shipsite-offer");
    if (!moment && !offer) return;
    const props = {};
    if (moment) props.moment = moment;
    if (offer) props.offer = offer;
    const variant = tag(cta, "data-shipsite-variant");
    if (variant) props.variant = variant;
    track("cta_click", props);
  }, true);

  return { delegate: "shipsite-funnel", version: 1 };
}

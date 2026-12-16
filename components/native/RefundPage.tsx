import { pageLanguage } from "@/lib/i18n";
import type { Route } from "@/lib/content";
import LegalDocPage from "./LegalDocPage";

type SectionLike = { id?: string; title?: string; body?: string };
type DocContent = { sections?: SectionLike[] };

/**
 * The refund page renders the legal document verbatim, then hands pricing
 * readers to the LinkedIn 优化收费 guide: the hub /, the siblings /profile/
 * and /refund/, and the guide interlink. Appending the closing section here —
 * not in content/refund.json — keeps the frozen legal copy untouched while
 * the route still carries its outbound link. Links keep the reader's
 * language: /zh/ pages link into /zh/.
 */
export default function RefundPage({ route, content }: { route: Route; content: unknown }) {
  const zh = pageLanguage(route.path) === "zh";
  const c = (content ?? {}) as DocContent;
  const guideHref = zh ? "/zh/pricing-guide/" : "/pricing-guide/";
  const pricingHref = zh ? "/zh/pricing/" : "/pricing/";
  const withGuide = {
    ...c,
    sections: [
      ...(c.sections ?? []),
      {
        id: "pricing-guide",
        title: zh ? "收费有疑问？看收费指南" : "Pricing questions? Read the pricing guide",
        body: zh
          ? `LinkedIn 优化收费的整体说明——各档位收多少钱、免费范围有多大、什么时候值得付费——在[收费指南](${guideHref})里一次讲清；当前方案与额度仍以[价格页](${pricingHref})为准。`
          : `The [pricing guide](${guideHref}) explains LinkedIn optimization pricing in one place — what each tier costs, what stays free, and when paying is worth it; the [pricing page](${pricingHref}) remains the authoritative plan list.`,
      },
    ],
  };
  return <LegalDocPage route={route} content={withGuide} />;
}

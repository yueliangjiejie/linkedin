import { pageLanguage } from "@/lib/i18n";
import type { Route } from "@/lib/content";
import { inline } from "@/components/Layout";
import { SiteFooter, SiteHeader, SkipLink } from "@/components/site/SiteChrome";
import { siteConfig } from "@/lib/site-config";
import { uiStringsFor } from "@/lib/ui-strings";
import PricingPlans, { type PlanTier, type PricingLabels } from "./PricingPlans";
import RealResultsNote from "./RealResultsNote";

type CtaLike = { label: string; href: string; primary?: boolean };
type PricingSection = {
  id: string;
  title?: string;
  body?: string;
  items?: Array<{ title: string; body: string }>;
  table?: {
    caption?: string;
    columns: string[];
    rows: Array<{ cells: string[]; recordKey?: string }>;
    lastCheckedAt?: string;
  };
  caption?: string;
  lastCheckedAt?: string;
  faq?: Array<{ question: string; answer: string }>;
  ctas?: CtaLike[];
};
type PricingContent = {
  h1?: string;
  heroText?: string;
  ctas?: CtaLike[];
  sections?: PricingSection[];
};

/**
 * The pricing page. Tier numbers come from the pricing contract and are
 * rendered verbatim: the entry offer (first month $2) leads the professional
 * tier, the real price sits beside it struck through, and the annual tiers
 * show the per-month equivalent with the yearly total and the saving.
 * The site launches free-first (publicSalesAllowed=false, sign-in deferred):
 * paid tiers show the coming-soon note instead of a checkout control — no
 * link into /api/pay anywhere — until payments are turned on.
 */
export default function PricingPage({ route, content }: { route: Route; content: unknown }) {
  const zh = pageLanguage(route.path) === "zh";
  const c = content as PricingContent;
  const s = uiStringsFor(pageLanguage(route.path));

  const freeTier: PlanTier = {
    id: "free",
    name: zh ? "免费版" : "Free",
    headline: "$0",
    bullets: [
      zh ? "逐项评分不限次数" : "Unlimited reviews",
      zh ? "专业标题、个人简介、核心关键词、经历与技能四个维度" : "Headline, summary, keywords and experience",
      zh ? "无需注册，打开就能用" : "No account required",
      zh ? "文本全程不出设备" : "Your text stays on your device",
    ],
    freeNote: zh ? "免费档全程在你的设备上运行，文本不上传。" : "Free scoring runs on your device without uploading your text.",
  };

  const proBullets = [
    zh ? "改写配额按个人使用计算" : "Individual rewrite allowance",
    zh ? "八个维度与改写对照全部解锁" : "All eight dimensions and side-by-side rewrites",
    zh ? "改写对照一键复制，评分报告一键导出" : "Copy revisions and export your report",
    zh ? "云端改写排队优先" : "Priority cloud rewrites",
  ];
  const teamBullets = [
    zh ? "改写配额按团队共享" : "Shared rewrite allowance",
    zh ? "3 个席位，适合小团队" : "Three seats for small teams",
    zh ? "团队统一的语气规范与关键词库" : "Shared tone guidelines and keywords",
    zh ? "云端改写最高优先级" : "Highest priority for cloud rewrites",
  ];

  const month: PlanTier[] = [
    freeTier,
    {
      id: "pro",
      name: zh ? "专业版" : "Pro",
      headline: zh ? "首月 $2" : "$2 for the first month",
      strike: zh ? "$9/月" : "$9/month",
      note: zh ? "之后 $9/月，随时可取消" : "Then $9/month. Cancel anytime.",
      bullets: proBullets,
      marks: s.paymentMarks,
    },
    {
      id: "team",
      name: zh ? "团队版" : "Team",
      headline: "$29",
      unit: zh ? "/月" : "/month",
      bullets: teamBullets,
    },
  ];

  const year: PlanTier[] = [
    freeTier,
    {
      id: "pro-annual",
      name: zh ? "专业版 · 年付" : "Pro · Annual",
      headline: "$7.50",
      unit: zh ? "/月" : "/month",
      note: zh ? "按年 $90 计费 · 比月付省 17%" : "$90 billed annually · Save 17%",
      bullets: [...proBullets, zh ? "按年一次计费 $90" : "One annual payment of $90"],
      marks: s.paymentMarks,
    },
    {
      id: "team-annual",
      name: zh ? "团队版 · 年付" : "Team · Annual",
      headline: "$24.17",
      unit: zh ? "/月" : "/month",
      note: zh ? "按年 $290 计费 · 比月付省 17%" : "$290 billed annually · Save 17%",
      bullets: [...teamBullets, zh ? "按年一次计费 $290" : "One annual payment of $290"],
    },
  ];

  const labels: PricingLabels = {
    month: s.pricingMonth,
    year: s.pricingYear,
    groupAria: s.pricingToggleAria,
    comingSoon: s.plansProTeamPrefix + s.plansComingSoon,
  };


  return (
    <>
      <SkipLink />
      <SiteHeader config={siteConfig} />
      <main id="main">
        <article className="doc pricing">
          <header className="doc-head">
            <h1>{c.h1}</h1>
            {c.heroText ? <p className="doc-lede">{inline(c.heroText)}</p> : null}
          </header>
          {(c.sections ?? []).map((section) => (
            <section key={section.id} id={section.id} className="doc-section">
              {section.title ? <h2>{section.title}</h2> : null}
              {section.body ? <p>{inline(section.body)}</p> : null}
              {section.id === "plans" ? (
                <>
                  <PricingPlans labels={labels} month={month} year={year} />
                  {/* Refund and cancellation beside the offer (P44 wording
                      matches content/refund.json). */}
                  <p className="table-note">
                    {zh ? "两种订阅都可以随时取消，没有最短合约。取消在当前计费周期结束时生效；错误扣款的退款按" : "Cancel either plan at any time. Access ends at the end of the billing period. For billing errors, see "}
                    <a href="/refund/">{zh ? "退款与取消" : "Refunds and cancellations"}</a>{zh ? "的说明处理。" : "."}
                  </p>
                  <RealResultsNote language={pageLanguage(route.path)} />
                  <p className="table-note">
                    {zh ? "不知道从哪改起？先照" : "Not sure which plan fits? Start with the "}<a href="/profile/">{zh ? "个人主页优化指南" : "profile guide"}</a>{zh ? "逐项过一遍，再选方案。" : " before choosing a plan."}
                  </p>
                </>
              ) : null}
              {section.items ? (
                <div className="table-scroll">
                  <table className="compare-table doc-table">
                    <thead>
                      <tr>
                        <th scope="col">{zh ? "方案" : "Plan"}</th>
                        <th scope="col">{zh ? "说明" : "Details"}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {section.items.map((item) => (
                        <tr key={item.title}>
                          <th scope="row">{item.title}</th>
                          <td>{inline(item.body)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : null}
              {section.table ? (
                <div>
                  <div className="table-scroll">
                    <table className="compare-table">
                      {section.table.caption ? <caption>{section.table.caption}</caption> : null}
                      <thead>
                        <tr>
                          {section.table.columns.map((col) => (
                            <th key={col} scope="col">
                              {col}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {section.table.rows.map((row) => (
                          <tr key={row.recordKey ?? row.cells[0]}>
                            {row.cells.map((cell, cellIndex) => (
                              <td key={cellIndex}>{inline(cell)}</td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {section.table.lastCheckedAt ? (
                    <p className="table-note">
                      {zh ? "价格核对于" : "Prices checked on"}{" "}
                      <time dateTime={section.lastCheckedAt}>{section.lastCheckedAt}</time>
                      {zh ? "，如有调整以结账页为准。" : ". The checkout page shows the current price."}
                    </p>
                  ) : null}
                  {section.caption ? <p className="table-caption">{inline(section.caption)}</p> : null}
                </div>
              ) : null}
              {section.faq ? (
                <div className="faq-open">
                  {section.faq.map((entry) => (
                    <div key={entry.question} className="faq-item">
                      <h3>{entry.question}</h3>
                      <p>{inline(entry.answer)}</p>
                    </div>
                  ))}
                </div>
              ) : null}
              {section.ctas ? (
                <p className="doc-ctas">
                  {section.ctas.map((cta) => (
                    <a
                      key={cta.href}
                      className={cta.primary ? "ss-primary" : "ss-secondary"}
                      href={cta.href}
                    >
                      {cta.label}
                    </a>
                  ))}
                </p>
              ) : null}
            </section>
          ))}
          {c.ctas ? (
            <p className="doc-ctas">
              {c.ctas.map((cta) => (
                <a
                  key={cta.href}
                  className={cta.primary ? "ss-primary" : "ss-secondary"}
                  href={cta.href === "/" ? "/#tool" : cta.href}
                >
                  {cta.label}
                </a>
              ))}
            </p>
          ) : null}
        </article>
      </main>
      <SiteFooter config={siteConfig} />
    </>
  );
}

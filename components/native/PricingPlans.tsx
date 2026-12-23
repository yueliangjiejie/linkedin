"use client";

import { usePlan } from "./usePlan";
import { useEffect, useState } from "react";

export type PlanTier = {
  id: string;
  name: string;
  headline: string;
  unit?: string;
  strike?: string;
  note?: string;
  badge?: string;
  bullets: string[];
  freeNote?: string;
  /** The checkout methods' text marks, under the entry offer's card. */
  marks?: string;
};

export type PricingLabels = {
  month: string;
  year: string;
  groupAria: string;
  /** The paid plans' coming-soon line (the site launches free-first). */
  comingSoon: string;
};

export default function PricingPlans({
  labels,
  zh,
  month,
  year,
}: {
  zh: boolean;
  labels: PricingLabels;
  month: PlanTier[];
  year: PlanTier[];
}) {
  const { plan, pending } = usePlan();
  const [checkoutFailed, setCheckoutFailed] = useState(false);
  useEffect(() => {
    setCheckoutFailed(new URLSearchParams(location.search).get("checkout") === "failed");
  }, []);
  const home = zh ? "/zh/" : "/";
  const back = home + "pricing/";
  const [billing, setBilling] = useState<"month" | "year">("month");
  return (
    <div className="plans">
      {checkoutFailed && <p role="alert">
        {zh ? "暂时无法打开收银台，订阅未确认。请稍后重试，或" : "We couldn’t open checkout. Your subscription hasn’t been confirmed. Try again later or "}
        <a href={home + "contact/"}>{zh ? "联系支持" : "contact support"}</a>{zh ? "。" : "."}
      </p>}
      <div className="plan-toggle" role="group" aria-label={labels.groupAria}>
        <button
          type="button"
          className={billing === "month" ? "toggle-btn is-on" : "toggle-btn"}
          aria-pressed={billing === "month"}
          onClick={() => setBilling("month")}
        >
          {labels.month}
        </button>
        <button
          type="button"
          className={billing === "year" ? "toggle-btn is-on" : "toggle-btn"}
          aria-pressed={billing === "year"}
          onClick={() => setBilling("year")}
        >
          {labels.year}
        </button>
      </div>
      <ul data-price-table="" className="plans-grid" data-billing={billing}>
        {(billing === "month" ? month : year).map((tier, index) => (
          <PlanCard key={`${billing === "month" ? "m" : "y"}${index}-${tier.id}`} tier={tier}
            checkout={plan?.checkoutReady && !plan.paid && !pending && tier.id !== "free" ? (
              <a data-shipsite-checkout="" data-product={tier.id} data-shipsite-cta="" data-shipsite-offer={tier.id} data-shipsite-moment="pricing" className="ss-secondary plan-cta" href={plan.signedIn
                ? "/api/pay/checkout?plan=" + tier.id + "&from=" + encodeURIComponent(back)
                : "/api/auth/google/start?return=" + encodeURIComponent(back)}>
                {plan.signedIn ? (zh ? "订阅" : "Subscribe to") : (zh ? "登录后订阅" : "Sign in for")} {tier.name}
              </a>
            ) : null} />
        ))}
      </ul>
      <div className="plan-freenote plan-soon" role="status">
        {plan?.paid ? (
          <>
            <a className="ss-secondary" href={home + "#tool"}>{zh ? "使用 AI 改写" : "Use AI rewrite"}</a>{" "}
            <a href="/api/pay/portal">{zh ? "管理订阅" : "Manage subscription"}</a>
          </>
        ) : pending ? (zh ? "正在确认支付，请勿重复付款。稍后刷新查看。" : "Confirming payment. Please refresh later and do not pay again.")
          : !plan?.checkoutReady ? labels.comingSoon : null}
      </div>
    </div>
  );
}

function PlanCard({ tier, checkout }: { tier: PlanTier; checkout: React.ReactNode }) {
  return (
    <li className="plan-card" data-tier={tier.id}>
      <div className="plan-head">
        <h3>{tier.name}</h3>
        {tier.badge ? <span className="plan-badge">{tier.badge}</span> : null}
      </div>
      <p className="plan-price">
        <span className="plan-amount">{tier.headline}</span>
        {tier.unit ? <span className="plan-unit"> {tier.unit}</span> : null}
      </p>
      {tier.strike ? (
        <p className="plan-strike">
          <s>{tier.strike}</s>
        </p>
      ) : null}
      {tier.note ? <p className="plan-note">{tier.note}</p> : null}
      <ul className="plan-bullets">
        {tier.bullets.map((bullet) => (
          <li key={bullet}>{bullet}</li>
        ))}
      </ul>
      {tier.freeNote ? <p className="plan-freenote">{tier.freeNote}</p> : null}
      {tier.marks ? <p className="plan-marks">{tier.marks}</p> : null}
      {checkout}
    </li>
  );
}

"use client";

import { useState } from "react";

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
};

export type PricingLabels = {
  month: string;
  year: string;
  groupAria: string;
  /** The paid plans' coming-soon line (the site launches free-first). */
  comingSoon: string;
};

/**
 * The pricing surface: a billing-period toggle over five tiers (both the
 * monthly and the annual set are server-rendered into the HTML; the toggle
 * only switches which set is visible). The site launches free-first
 * (publicSalesAllowed=false): paid plans carry a coming-soon note instead of
 * a checkout control; the CTA markup goes in when payments are turned on.
 */
export default function PricingPlans({
  labels,
  month,
  year,
}: {
  labels: PricingLabels;
  month: PlanTier[];
  year: PlanTier[];
}) {
  const [billing, setBilling] = useState<"month" | "year">("month");
  return (
    <div className="plans">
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
      <ul className="plans-grid" data-billing={billing}>
        {month.map((tier, index) => (
          <PlanCard key={`m${index}-${tier.id}`} tier={tier} hidden={billing !== "month"} labels={labels} />
        ))}
        {year.map((tier, index) => (
          <PlanCard key={`y${index}-${tier.id}`} tier={tier} hidden={billing !== "year"} labels={labels} />
        ))}
      </ul>
    </div>
  );
}

function PlanCard({ tier, hidden, labels }: { tier: PlanTier; hidden: boolean; labels: PricingLabels }) {
  return (
    <li className="plan-card" hidden={hidden} data-tier={tier.id}>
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
      {tier.id !== "free" ? <p className="plan-freenote plan-soon">{labels.comingSoon}</p> : null}
      {tier.freeNote ? <p className="plan-freenote">{tier.freeNote}</p> : null}
    </li>
  );
}

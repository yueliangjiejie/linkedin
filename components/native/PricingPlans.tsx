"use client";

import { useState } from "react";
import { siteLanguage, uiStringsFor } from "@/lib/ui-strings";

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

/**
 * The pricing surface: a billing-period toggle over three tiers. Only the
 * active billing set is rendered, so each fact appears once in the HTML. The site launches free-first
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
  const s = uiStringsFor(siteLanguage);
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
        {(billing === "month" ? month : year).map((tier, index) => (
          <PlanCard key={`${billing === "month" ? "m" : "y"}${index}-${tier.id}`} tier={tier} labels={labels} />
        ))}
      </ul>
      {/* The paid tiers' coming-soon line, once for the grid — the site
          launches free-first, so no checkout control anywhere. The tiers'
          names come from the strings table so the line reads in the page's
          language; the period wording stays the page-provided label. */}
      <p className="plan-freenote plan-soon">
        {s.plansProTeamPrefix}
        {labels.comingSoon}
      </p>
    </div>
  );
}

function PlanCard({ tier, labels }: { tier: PlanTier; labels: PricingLabels }) {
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
    </li>
  );
}

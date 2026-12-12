"use client";

import { useEffect, useState } from "react";

/**
 * The real 7-day results count beside the pricing offer (conversion check
 * step 6, trust). Reads GET /api/_site/stats — the completed scoring runs the
 * site's own measurement recorded — and renders only when there are results
 * to show: a zero or failed fetch stays silent instead of showing a zero
 * count as social proof.
 */
export default function RealResultsNote() {
  const [results7d, setResults7d] = useState<number | null>(null);

  useEffect(() => {
    let alive = true;
    fetch("/api/_site/stats", { headers: { Accept: "application/json" } })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { results7d?: number } | null) => {
        if (!alive || !data) return;
        const n = data.results7d;
        if (typeof n === "number" && Number.isFinite(n)) setResults7d(n);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  if (results7d === null || results7d <= 0) return null;
  return <p className="table-note">近 7 天有 {results7d} 次真实评分结果。</p>;
}

"use client";

import { useEffect, useState } from "react";
import { fill, uiStringsFor } from "@/lib/ui-strings";

/**
 * The real 7-day results count beside the pricing offer (conversion check
 * step 6, trust). Reads GET /api/_site/stats — the completed scoring runs the
 * site's own measurement recorded — and renders only when there are results
 * to show: a zero or failed fetch stays silent instead of showing a zero
 * count as social proof. The line's words come from the UiStrings table in
 * the site's default language, so the note reads in English like the rest
 * of the chrome instead of a hardcoded string.
 */
export default function RealResultsNote({ language }: { language: string }) {
  const s = uiStringsFor(language);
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
  return <p className="table-note">{fill(s.realResultsNote, { n: results7d })}</p>;
}

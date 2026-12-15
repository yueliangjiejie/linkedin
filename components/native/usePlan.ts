import { useEffect, useState } from "react";

type Plan = {
  paid: boolean;
  signedIn: boolean;
  signInReady: boolean;
  checkoutReady: boolean;
  provider: string | null;
  limits: { cloud_generation: number };
  used: { cloud_generation: number };
};

export function usePlan() {
  const [plan, setPlan] = useState<Plan | null>(null);
  const [pending, setPending] = useState(false);
  useEffect(() => {
    const checkout = new URL(location.href).searchParams.get("checkout");
    const returned = checkout === "success" || checkout === "pending";
    setPending(returned);
    let timer: number;
    const controller = new AbortController();
    async function refresh(attempt: number) {
      try {
        const res = await fetch("/api/pay/plan", { cache: "no-store", signal: controller.signal });
        if (!res.ok) return;
        const data: Plan = await res.json();
        setPlan(data);
        if (returned && !data.paid && attempt < 6) {
          timer = window.setTimeout(() => refresh(attempt + 1), 2500);
        } else if (data.paid) {
          setPending(false);
        }
      } catch { /* A failed membership check must leave free scoring available. */ }
    }
    void refresh(0);
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, []);
  return { plan, pending };
}

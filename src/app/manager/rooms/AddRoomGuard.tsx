"use client";
import { useState } from "react";
import { AddUnitConfirm } from "@/components/manager/AddUnitConfirm";

/**
 * Gate around the "add room" action. For per_unit owners it fetches a cost
 * quote and shows AddUnitConfirm before proceeding; for legacy it proceeds
 * immediately. `children` is a render-prop receiving the trigger fn.
 */
export function AddRoomGuard({
  billingModel, onProceed, children,
}: {
  billingModel: "legacy" | "per_unit";
  onProceed: () => void;
  children: (trigger: () => void) => React.ReactNode;
}) {
  const [quote, setQuote] = useState<{ currentMonthly: number; nextMonthly: number; currency: "EUR" | "CHF" } | null>(null);

  async function trigger() {
    if (billingModel !== "per_unit") { onProceed(); return; }
    const res = await fetch("/api/stripe/quote");
    const q = await res.json();
    setQuote({ currentMonthly: q.monthly, nextMonthly: q.nextUnitMonthly, currency: (q.currency === "chf" ? "CHF" : "EUR") });
  }

  return (
    <>
      {children(trigger)}
      <AddUnitConfirm
        open={quote !== null}
        currentMonthly={quote?.currentMonthly ?? 0}
        nextMonthly={quote?.nextMonthly ?? 0}
        currency={quote?.currency ?? "EUR"}
        onConfirm={() => { setQuote(null); onProceed(); }}
        onCancel={() => setQuote(null)}
      />
    </>
  );
}

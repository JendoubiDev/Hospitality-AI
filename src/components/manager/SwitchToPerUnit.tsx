"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

type Quote = { monthly: number; currency: string } | null;

export function SwitchToPerUnit({
  newBillingEnabled,
  billingModel,
  currentLabel,
}: {
  newBillingEnabled: boolean;
  billingModel: "legacy" | "per_unit";
  currentLabel: string;
}) {
  const [quote, setQuote] = useState<Quote>(null);
  const [loading, setLoading] = useState(false);

  const eligible = newBillingEnabled && billingModel === "legacy";

  useEffect(() => {
    if (!eligible) return;
    fetch("/api/stripe/quote")
      .then((r) => r.json())
      .then((json) => setQuote({ monthly: json.monthly, currency: json.currency }))
      .catch(() => {});
  }, [eligible]);

  if (!eligible) return null;

  const sym = quote?.currency === "chf" ? "CHF " : "€";

  const handleSwitch = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/stripe/migrate-to-per-unit", { method: "POST" });
      if (res.ok) {
        toast.success("Switched to the new pricing");
        window.location.reload();
      } else {
        toast.error("Couldn't switch to the new pricing");
      }
    } catch {
      toast.error("Couldn't switch to the new pricing");
    }
    setLoading(false);
  };

  return (
    <Card>
      <CardContent className="p-5 space-y-3">
        <h3 className="text-lg font-bold text-foreground">Switch to the new pricing</h3>
        {quote && (
          <p className="text-sm text-foreground">
            Current: {currentLabel} → New: {sym}
            {quote.monthly}/mo
          </p>
        )}
        <p className="text-xs text-muted-foreground">Nothing changes until you confirm.</p>
        <Button onClick={handleSwitch} disabled={loading}>
          Switch to the new pricing
        </Button>
      </CardContent>
    </Card>
  );
}

"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

function readIntent(): string | null {
  if (typeof document === "undefined") return null;
  const m = document.cookie.match(/(?:^| )bedly_plan_intent=([^;]*)/);
  return m ? m[1] : null;
}
function clearIntent() {
  document.cookie = "bedly_plan_intent=; path=/; max-age=0; samesite=lax";
}

/**
 * Nudge shown in Settings → Billing when the host arrived via a "Start with
 * Pro" CTA (cookie `bedly_plan_intent=pro`) but is still on Free. Only renders
 * when the per-unit engine is active (NEW_BILLING_ENABLED). "Activate" runs the
 * normal per-unit checkout (POST /api/stripe/subscribe). Inert in production.
 */
export function ProIntentBanner({
  newBillingEnabled,
  isFree,
}: {
  newBillingEnabled: boolean;
  isFree: boolean;
}) {
  const [intent, setIntent] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    // Cookie is client-only; read after mount to avoid an SSR hydration
    // mismatch (server always renders null → banner hidden until hydrated).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setIntent(readIntent() === "pro");
  }, []);

  if (!newBillingEnabled || !isFree || !intent) return null;

  const activate = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/stripe/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan: "pro", billing: "monthly" }),
      });
      const json = await res.json();
      if (res.ok && json.url) {
        clearIntent();
        window.location.href = json.url;
      } else {
        toast.error(json.error || "Couldn't start activation");
        setLoading(false);
      }
    } catch {
      toast.error("Couldn't start activation");
      setLoading(false);
    }
  };

  const dismiss = () => {
    clearIntent();
    setIntent(false);
  };

  return (
    <Card className="border-primary">
      <CardContent className="p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-bold text-foreground">You chose Bedly Pro</p>
          <p className="text-sm text-muted-foreground">
            Activate it now — pay only for your size, cancel anytime.
          </p>
        </div>
        <div className="flex gap-2 shrink-0">
          <Button variant="ghost" onClick={dismiss} disabled={loading}>
            Not now
          </Button>
          <Button onClick={activate} disabled={loading}>
            Activate Bedly Pro
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

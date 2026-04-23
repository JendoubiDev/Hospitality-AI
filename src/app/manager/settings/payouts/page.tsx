"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import {
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  ExternalLink,
  Clock,
  Sparkles,
  ArrowRight,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Separator } from "@/components/ui/separator";
import {
  createConnectAccount,
  getOnboardingLink,
} from "@/lib/api/stripe-connect";
import type { StripeOnboardingStatus } from "@/lib/supabase/types";

type PropertyPayoutState = {
  id: string;
  name: string;
  stripe_account_id: string | null;
  stripe_onboarding_status: StripeOnboardingStatus;
  stripe_charges_enabled: boolean;
  stripe_payouts_enabled: boolean;
};

// Copy + visual per onboarding state. Centralised so the card body, the
// badge, and the CTA label all agree on the narrative for each state.
const STATUS_COPY: Record<
  StripeOnboardingStatus,
  {
    badge: string;
    badgeVariant: "secondary" | "default" | "destructive" | "outline";
    title: string;
    body: string;
    ctaLabel: string;
    icon: typeof CheckCircle2;
  }
> = {
  not_started: {
    badge: "Not connected",
    badgeVariant: "secondary",
    title: "Connect your payout account",
    body:
      "Link a bank account through Stripe to start accepting guest payments. Stripe handles compliance, ID verification, and payouts — it takes about 5 minutes.",
    ctaLabel: "Connect with Stripe",
    icon: Sparkles,
  },
  pending: {
    badge: "In progress",
    badgeVariant: "outline",
    title: "Finish your Stripe onboarding",
    body:
      "You started the onboarding flow but haven't completed it yet. Resume where you left off — your progress is saved on Stripe.",
    ctaLabel: "Resume onboarding",
    icon: Clock,
  },
  requires_action: {
    badge: "Action required",
    badgeVariant: "destructive",
    title: "Stripe needs a bit more info",
    body:
      "Your account is almost ready — Stripe needs an additional document or detail to activate charges and payouts. This usually takes 2 minutes.",
    ctaLabel: "Complete verification",
    icon: AlertCircle,
  },
  completed: {
    badge: "Connected",
    badgeVariant: "default",
    title: "You're all set",
    body:
      "Guest payments flow directly to your Stripe account. Manage your payout schedule, bank details, and balance from the Stripe Express dashboard.",
    ctaLabel: "Manage on Stripe",
    icon: CheckCircle2,
  },
  restricted: {
    badge: "Restricted",
    badgeVariant: "destructive",
    title: "Account temporarily restricted",
    body:
      "Stripe has paused charges or payouts on your account, usually pending a review. Contact Stripe support to resolve — Bedly can't unblock this directly.",
    ctaLabel: "Open Stripe support",
    icon: AlertTriangle,
  },
};

export default function PayoutsPage() {
  const router = useRouter();
  const params = useSearchParams();
  const [property, setProperty] = useState<PropertyPayoutState | null>(null);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchProperty = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/property", { credentials: "include" });
      if (!res.ok) throw new Error(`Failed to load property (${res.status})`);
      const data = await res.json();
      setProperty({
        id: data.id,
        name: data.name,
        stripe_account_id: data.stripe_account_id ?? null,
        stripe_onboarding_status: data.stripe_onboarding_status ?? "not_started",
        stripe_charges_enabled: Boolean(data.stripe_charges_enabled),
        stripe_payouts_enabled: Boolean(data.stripe_payouts_enabled),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't load property");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProperty();
  }, [fetchProperty]);

  // Return from Stripe onboarding — the webhook syncs status asynchronously,
  // so refresh + show a toast. If status isn't updated yet, the webhook is
  // in flight and the user can just reload.
  useEffect(() => {
    const from = params.get("from");
    if (from === "stripe") {
      toast.success("Welcome back — checking your Stripe status");
      fetchProperty();
      // Clear the query param so a reload doesn't keep re-firing the toast.
      router.replace("/manager/settings/payouts");
    }
  }, [params, fetchProperty, router]);

  const handleStart = async () => {
    if (!property) return;
    setStarting(true);
    setError(null);
    try {
      // Idempotent: BE returns the existing acct_* if one is already linked.
      if (!property.stripe_account_id) {
        await createConnectAccount({ propertyId: property.id });
      }
      const { url } = await getOnboardingLink({
        propertyId: property.id,
        returnUrl: `${window.location.origin}/manager/settings/payouts?from=stripe`,
        refreshUrl: `${window.location.origin}/manager/settings/payouts?from=refresh`,
      });
      // Account Links are one-shot and expire quickly — redirect straight away.
      window.location.href = url;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't start Stripe onboarding");
      setStarting(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-48" />
        <Card>
          <CardContent className="space-y-4">
            <Skeleton className="h-6 w-32" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-10 w-40" />
          </CardContent>
        </Card>
      </div>
    );
  }

  if (error || !property) {
    return (
      <Alert variant="destructive">
        <AlertCircle className="h-4 w-4" />
        <div>
          <AlertTitle>Couldn&apos;t load payouts</AlertTitle>
          <AlertDescription>{error ?? "Property not found."}</AlertDescription>
        </div>
      </Alert>
    );
  }

  const status = property.stripe_onboarding_status;
  const copy = STATUS_COPY[status];
  const Icon = copy.icon;
  const isTerminal = status === "completed" || status === "restricted";

  const handleCta = () => {
    if (status === "completed") {
      window.open("https://dashboard.stripe.com/express", "_blank", "noopener,noreferrer");
      return;
    }
    if (status === "restricted") {
      window.open("https://support.stripe.com", "_blank", "noopener,noreferrer");
      return;
    }
    handleStart();
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold text-foreground">Payouts</h1>
        <p className="text-sm text-muted-foreground">
          How guest payments reach your bank account.
        </p>
      </div>

      <Card>
        <CardContent className="space-y-6">
          <div className="flex items-start gap-4">
            <div className="rounded-full bg-muted p-3 text-foreground shrink-0">
              <Icon className="h-5 w-5" aria-hidden />
            </div>
            <div className="flex-1 space-y-2 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-medium text-foreground">{copy.title}</h2>
                <Badge variant={copy.badgeVariant}>{copy.badge}</Badge>
              </div>
              <p className="text-sm text-muted-foreground leading-relaxed">{copy.body}</p>
            </div>
          </div>

          <Separator />

          <div className="grid gap-3 sm:grid-cols-2">
            <StatusRow
              label="Charges enabled"
              value={property.stripe_charges_enabled}
              hint="Lets guests pay you through the booking widget."
            />
            <StatusRow
              label="Payouts enabled"
              value={property.stripe_payouts_enabled}
              hint="Lets Stripe transfer received funds to your bank."
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button onClick={handleCta} disabled={starting}>
              {isTerminal ? (
                <>
                  {copy.ctaLabel}
                  <ExternalLink className="h-4 w-4" />
                </>
              ) : (
                <>
                  {starting ? "Redirecting…" : copy.ctaLabel}
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </Button>
            {property.stripe_account_id && (
              <span className="text-xs text-muted-foreground font-mono">
                {property.stripe_account_id}
              </span>
            )}
          </div>

          {error && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <div>
                <AlertTitle>Something went wrong</AlertTitle>
                <AlertDescription>{error}</AlertDescription>
              </div>
            </Alert>
          )}
        </CardContent>
      </Card>

      <p className="text-xs text-muted-foreground">
        Bedly uses Stripe Connect Express. Funds flow directly from guest to your Stripe
        account — Bedly never holds your money. Stripe is regulated by the Central Bank
        of Ireland under PSD2.
      </p>
    </div>
  );
}

function StatusRow({
  label,
  value,
  hint,
}: {
  label: string;
  value: boolean;
  hint: string;
}) {
  return (
    <div className="space-y-1">
      <div className="flex items-center gap-2">
        {value ? (
          <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden />
        ) : (
          <Clock className="h-4 w-4 text-muted-foreground" aria-hidden />
        )}
        <span className="text-sm font-medium text-foreground">{label}</span>
        <Badge variant={value ? "default" : "secondary"} className="ml-auto">
          {value ? "On" : "Off"}
        </Badge>
      </div>
      <p className="text-xs text-muted-foreground pl-6">{hint}</p>
    </div>
  );
}

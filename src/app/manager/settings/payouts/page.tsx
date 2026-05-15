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
  RefreshCw,
  Banknote,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Separator } from "@/components/ui/separator";
import { SettingsHeader } from "@/components/manager/SettingsHeader";
import { useI18n } from "@/lib/i18n/context";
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
    badgeVariant: "secondary" | "default" | "destructive" | "outline" | "success" | "warning";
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
    // Soft "do this next" prompt — destructive (red) overstates the urgency
    // and clashes with `restricted` which is the real hard block. Warning
    // (amber) communicates "needs attention" without alarming.
    badgeVariant: "warning",
    title: "Stripe needs a bit more info",
    body:
      "Your account is almost ready — Stripe needs an additional document or detail to activate charges and payouts. This usually takes 2 minutes.",
    ctaLabel: "Complete verification",
    icon: AlertCircle,
  },
  completed: {
    badge: "Connected",
    // Use `success` (emerald) — `default` is the brand primary which competes
    // visually with the CTA on the same card and reads as "destructive-ish"
    // due to the Rausch hue.
    badgeVariant: "success",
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
  const { t } = useI18n();
  const [property, setProperty] = useState<PropertyPayoutState | null>(null);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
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

  const handleRefreshStatus = async () => {
    setRefreshing(true);
    setError(null);
    try {
      const res = await fetch("/api/stripe/connect/refresh-status", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Refresh failed");
      await fetchProperty();
      toast.success(
        data.stripe_charges_enabled
          ? "Account active — you can now accept bookings"
          : "Status refreshed"
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Refresh failed");
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div className="space-y-6">
      <SettingsHeader icon={Banknote} title={t("settings.payouts")} subtitle={t("settings.payoutsSubtitle")} />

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
            {property.stripe_account_id && status !== "completed" && status !== "restricted" && (
              // Self-service backstop for #110: when account.updated webhook
              // misses an event, the host can pull current state from Stripe
              // without contacting support.
              <Button variant="outline" onClick={handleRefreshStatus} disabled={refreshing}>
                <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
                {refreshing ? "Refreshing…" : "Refresh status"}
              </Button>
            )}
            {property.stripe_account_id && (
              // Hosts never need the raw acct_* id day-to-day — only when
              // contacting support. Hide behind a native disclosure so it's
              // there for copy-paste without visually crowding the CTA row.
              <details className="group">
                <summary className="cursor-pointer select-none text-xs text-muted-foreground hover:text-foreground transition-colors list-none">
                  {t("payouts.accountDetails")}
                </summary>
                <div className="mt-2 text-xs font-mono text-muted-foreground select-all">
                  {property.stripe_account_id}
                </div>
              </details>
            )}
          </div>

          {error && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <div>
                <AlertTitle>{t("payouts.errorTitle")}</AlertTitle>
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
  // Single signal (Badge) is enough — the previous icon + Badge combo had
  // two indicators saying the same thing AND the Badge used the brand
  // primary (red) which contradicted the green check next to it. Keep the
  // colour story in the DS Badge variants.
  return (
    <div className="space-y-1">
      <div className="flex items-center gap-2">
        <span className="text-sm font-medium text-foreground">{label}</span>
        <Badge variant={value ? "success" : "secondary"}>
          {value ? "On" : "Off"}
        </Badge>
      </div>
      <p className="text-xs text-muted-foreground">{hint}</p>
    </div>
  );
}

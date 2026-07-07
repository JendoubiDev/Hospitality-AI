"use client";

import { useState, useEffect } from "react";
import { useI18n } from "@/lib/i18n/context";
import { usePlan } from "@/lib/plans/context";
import { PLAN_LABELS } from "@/lib/plans/config";
import type { TranslationKey } from "@/lib/i18n/translations";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  CreditCard,
  FileText,
  ExternalLink,
  AlertTriangle,
  CheckCircle2,
  Receipt,
  Check,
  Settings as SettingsIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { SettingsHeader } from "@/components/manager/SettingsHeader";
import { SwitchToPerUnit } from "@/components/manager/SwitchToPerUnit";
import { ProIntentBanner } from "@/components/manager/ProIntentBanner";

type PlanKey = "free" | "pro" | "business";
type BillingInterval = "monthly" | "annual";

// Per-plan price book. Annual is shown as a per-month equivalent — the user
// is billed once for 12× this value. Stripe is the source of truth
// (api/stripe/subscribe mirrors these), this map only drives the display.
const PRICE_BOOK: Record<PlanKey, Record<BillingInterval, number>> = {
  free:     { monthly: 0,   annual: 0   },
  pro:      { monthly: 59,  annual: 49  },
  business: { monthly: 179, annual: 149 },
};

const ANNUAL_SAVINGS_PCT = Math.round(
  (1 - PRICE_BOOK.pro.annual / PRICE_BOOK.pro.monthly) * 100
);

// Plan ordering so we can compute "is the card a higher/lower tier than the
// user's current plan?" without sprinkling string compares everywhere.
const PLAN_RANK: Record<PlanKey, number> = { free: 0, pro: 1, business: 2 };

// Up to ~6 short bullets per plan — keep it scannable, the comparison page on
// the marketing site has the full feature matrix.
const PLAN_HIGHLIGHTS: Record<PlanKey, Array<{ key: TranslationKey; count?: number }>> = {
  free: [
    { key: "billing.feature.rooms", count: 3 },
    { key: "billing.feature.bookingsLimit", count: 10 },
    { key: "billing.feature.basicWidget" },
    { key: "billing.feature.csvExport" },
  ],
  pro: [
    { key: "billing.feature.rooms", count: 15 },
    { key: "billing.feature.unlimitedBookings" },
    { key: "billing.feature.aiReplies" },
    { key: "billing.feature.aiTranslate" },
    { key: "billing.feature.smartLock" },
    { key: "billing.feature.team" },
    { key: "billing.feature.customBranding" },
  ],
  business: [
    { key: "billing.feature.rooms", count: 50 },
    { key: "billing.feature.multiProperty" },
    { key: "billing.feature.aiConcierge" },
    { key: "billing.feature.otaSync" },
    { key: "billing.feature.pnl" },
    { key: "billing.feature.dedicatedSupport" },
  ],
};

type BillingData = {
  subscription: {
    id: string;
    status: string;
    currentPeriodEnd: number;
    cancelAtPeriodEnd: boolean;
    plan: string;
    interval: string;
    amount: number;
    currency: string;
  } | null;
  paymentMethod: {
    brand: string;
    last4: string;
    expMonth: number;
    expYear: number;
  } | null;
  invoices: Array<{
    id: string;
    date: number;
    amount: number;
    currency: string;
    status: string;
    pdfUrl: string | null;
  }>;
  newBillingEnabled?: boolean;
  billingModel?: "legacy" | "per_unit";
};

function formatCurrency(amount: number, currency: string) {
  const value = amount / 100;
  if (currency === "chf") return `CHF ${value.toFixed(2)}`;
  return `€${value.toFixed(2)}`;
}

export default function BillingPage() {
  const { t, locale } = useI18n();
  const { plan } = usePlan();
  const [data, setData] = useState<BillingData | null>(null);
  const [loading, setLoading] = useState(true);
  const [portalLoading, setPortalLoading] = useState(false);
  // Default to annual — that's the discounted option and the one we want to
  // nudge the user toward. They can always flip back to monthly with one tap.
  const [billingInterval, setBillingInterval] = useState<BillingInterval>("annual");

  const localeMap: Record<string, string> = { en: "en-GB", it: "it-IT", de: "de-DE", fr: "fr-FR" };
  const dateLocale = localeMap[locale] || "en-GB";

  useEffect(() => {
    fetch("/api/stripe/billing")
      .then((r) => r.json())
      .then((json) => {
        if (json.error) return;
        setData({
          subscription: json.subscription ?? null,
          paymentMethod: json.paymentMethod ?? null,
          invoices: Array.isArray(json.invoices) ? json.invoices : [],
          newBillingEnabled: json.newBillingEnabled ?? false,
          billingModel: json.billingModel ?? "legacy",
        });
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  // Once the subscription comes back, snap the toggle to whatever the user
  // is actually paying for so the "Active" badge lines up immediately. The
  // setState-in-effect rule fires here because seed-from-async is the
  // intended pattern — the user can still flip the toggle afterwards.
  useEffect(() => {
    const interval = data?.subscription?.interval;
    if (interval !== "year" && interval !== "month") return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setBillingInterval(interval === "year" ? "annual" : "monthly");
  }, [data?.subscription?.interval]);

  const openPortal = async () => {
    setPortalLoading(true);
    try {
      const res = await fetch("/api/stripe/portal", { method: "POST" });
      const json = await res.json();
      if (json.url) window.location.href = json.url;
      else toast.error(t("billing.portalError"));
    } catch {
      toast.error(t("billing.portalError"));
    }
    setPortalLoading(false);
  };

  // Plan-switch flow: open the Stripe portal directly on the "confirm this
  // price for your subscription" step. The generic portal config doesn't
  // expose plan switching, so calling /portal with no intent silently lands
  // the user on a page that only shows Cancel + Update card.
  const switchPlanInPortal = async (targetPlan: PlanKey, interval: BillingInterval) => {
    if (targetPlan === "free") {
      // Free isn't a paid Stripe plan — there's nothing to "switch to".
      // Cancellation belongs to the dedicated cancellation card below; the
      // user gets there via the generic portal.
      return openPortal();
    }
    setPortalLoading(true);
    try {
      const res = await fetch("/api/stripe/portal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          intent: "switch_to_plan",
          targetPlan,
          interval: interval === "annual" ? "year" : "month",
        }),
      });
      const json = await res.json();
      if (json.url) window.location.href = json.url;
      else toast.error(t("billing.portalError"));
    } catch {
      toast.error(t("billing.portalError"));
    }
    setPortalLoading(false);
  };

  const handleUpgrade = async (targetPlan: "pro" | "business") => {
    try {
      const res = await fetch("/api/stripe/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan: targetPlan, billing: billingInterval }),
      });
      const json = await res.json();
      if (json.url) window.location.href = json.url;
      else toast.error(t("billing.checkoutError"));
    } catch {
      toast.error(t("billing.checkoutError"));
    }
  };

  const formatDate = (ts: number) =>
    new Date(ts * 1000).toLocaleDateString(dateLocale, { day: "numeric", month: "short", year: "numeric" });

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-12 rounded-xl" />
        <Skeleton className="h-72 rounded-xl" />
        <Skeleton className="h-32 rounded-xl" />
      </div>
    );
  }

  const sub = data?.subscription;
  const pm = data?.paymentMethod;
  const invoices = data?.invoices || [];
  const displayPlan = plan as PlanKey;
  const isFree = displayPlan === "free";
  const isCancelling = sub?.cancelAtPeriodEnd === true;
  // Map Stripe's "month" / "year" to our local "monthly" / "annual".
  const currentInterval: BillingInterval =
    sub?.interval === "year" ? "annual" : "monthly";

  return (
    <div className="space-y-6">
      <SettingsHeader icon={CreditCard} title={t("billing.title")} subtitle={t("settings.billingSubtitle")} />

      {/* ══════ INTERVAL TOGGLE ══════ */}
      <div className="flex justify-center">
        <BillingIntervalToggle
          value={billingInterval}
          onChange={setBillingInterval}
          monthlyLabel={t("billing.monthly")}
          annualLabel={t("billing.annual")}
          savingsLabel={t("billing.saveAmount").replace("{percent}", String(ANNUAL_SAVINGS_PCT))}
        />
      </div>

      {/* ══════ "STARTED WITH PRO" INTENT NUDGE (new free signups) ══════ */}
      {data && (
        <ProIntentBanner newBillingEnabled={data.newBillingEnabled ?? false} isFree={isFree} />
      )}

      {/* ══════ SWITCH TO PER-UNIT PRICING (existing paying legacy hosts) ══════ */}
      {data && sub && (
        <SwitchToPerUnit
          newBillingEnabled={data.newBillingEnabled ?? false}
          billingModel={data.billingModel ?? "legacy"}
          currentLabel={PLAN_LABELS[displayPlan]}
        />
      )}

      {/* ══════ PLAN PICKER ══════ */}
      <div className="grid gap-4 md:grid-cols-3">
        {(["free", "pro", "business"] as PlanKey[]).map((p) => (
          <PlanCard
            key={p}
            plan={p}
            currentPlan={displayPlan}
            currentInterval={currentInterval}
            billingInterval={billingInterval}
            sub={sub ?? null}
            isCancelling={isCancelling}
            t={t}
            formatDate={formatDate}
            onUpgrade={handleUpgrade}
            onSwitchPlan={switchPlanInPortal}
            onPortal={openPortal}
            portalLoading={portalLoading}
          />
        ))}
      </div>

      {/* ══════ MANAGE SUBSCRIPTION ══════ */}
      {!isFree && (
        <Card>
          <div className="flex items-center gap-3 px-5 pt-5 pb-3">
            <div className="h-9 w-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
              <SettingsIcon size={18} className="text-primary" />
            </div>
            <div>
              <h3 className="font-semibold text-foreground text-sm">{t("billing.manageSubscription")}</h3>
              <p className="text-xs text-muted-foreground">{t("billing.manageSubscriptionDesc")}</p>
            </div>
          </div>
          <CardContent className="px-5 pb-5 pt-2 space-y-4">
            {pm ? (
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-14 rounded-lg border border-border flex items-center justify-center bg-muted/30">
                    <CreditCard size={20} className="text-muted-foreground" />
                  </div>
                  <div>
                    <div className="text-sm font-medium text-foreground capitalize">
                      {pm.brand} ····{pm.last4}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {t("billing.expires")} {String(pm.expMonth).padStart(2, "0")}/{pm.expYear}
                    </div>
                  </div>
                </div>
                <Button variant="outline" size="sm" onClick={openPortal} disabled={portalLoading}>
                  {t("billing.openPortal")} <ExternalLink size={12} className="ml-1" />
                </Button>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm text-muted-foreground">{t("billing.noPaymentMethod")}</p>
                <Button variant="outline" size="sm" onClick={openPortal} disabled={portalLoading}>
                  {t("billing.openPortal")} <ExternalLink size={12} className="ml-1" />
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* ══════ INVOICES ══════ */}
      <Card>
        <div className="flex items-center gap-3 px-5 pt-5 pb-3">
          <div className="h-9 w-9 rounded-lg bg-emerald-500/10 flex items-center justify-center shrink-0">
            <Receipt size={18} className="text-emerald-500" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-semibold text-foreground text-sm">{t("billing.invoices")}</h3>
              <Badge variant="secondary" className="text-xs">{invoices.length}</Badge>
            </div>
          </div>
        </div>
        <CardContent className="px-5 pb-5 pt-2">
          {invoices.length > 0 ? (
            <div className="rounded-lg border border-border overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("billing.date")}</TableHead>
                    <TableHead>{t("billing.amount")}</TableHead>
                    <TableHead>{t("billing.status")}</TableHead>
                    <TableHead className="text-right">{t("billing.actions")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {invoices.map((inv) => (
                    <TableRow key={inv.id}>
                      <TableCell className="text-sm">{formatDate(inv.date)}</TableCell>
                      <TableCell className="text-sm font-medium">
                        {formatCurrency(inv.amount, inv.currency)}
                      </TableCell>
                      <TableCell>
                        <Badge variant={inv.status === "paid" ? "success" : "secondary"} className="text-xs">
                          {inv.status === "paid" ? (
                            <><CheckCircle2 size={10} className="mr-1" /> {t("billing.paid")}</>
                          ) : (
                            t("billing.open")
                          )}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        {inv.pdfUrl ? (
                          <Button variant="ghost" size="sm" asChild>
                            <a href={inv.pdfUrl} target="_blank" rel="noopener noreferrer">
                              <FileText size={14} className="mr-1" /> {t("billing.view")}
                            </a>
                          </Button>
                        ) : null}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground py-4 text-center">{t("billing.noInvoices")}</p>
          )}
        </CardContent>
      </Card>

      {/* ══════ CANCELLATION ══════ */}
      {!isFree && (
        <Card className="border-destructive/20">
          <div className="flex items-center gap-3 px-5 pt-5 pb-3">
            <div className="h-9 w-9 rounded-lg bg-destructive/10 flex items-center justify-center shrink-0">
              <AlertTriangle size={18} className="text-destructive" />
            </div>
            <h3 className="font-semibold text-foreground text-sm">{t("billing.cancellation")}</h3>
          </div>
          <CardContent className="px-5 pb-5 pt-2">
            {isCancelling ? (
              <div className="space-y-3">
                <p className="text-sm text-muted-foreground">{t("billing.cancelledDesc")}</p>
                <Button variant="outline" size="sm" onClick={openPortal} disabled={portalLoading}>
                  {t("billing.reactivate")}
                </Button>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-4">
                <p className="text-sm text-muted-foreground">{t("billing.cancelDesc")}</p>
                <Button
                  variant="outline"
                  size="sm"
                  className="text-destructive border-destructive/30 hover:bg-destructive/5 shrink-0"
                  onClick={openPortal}
                  disabled={portalLoading}
                >
                  {t("billing.cancelPlan")}
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function PlanCard({
  plan,
  currentPlan,
  currentInterval,
  billingInterval,
  sub,
  isCancelling,
  t,
  formatDate,
  onUpgrade,
  onSwitchPlan,
  onPortal,
  portalLoading,
}: {
  plan: PlanKey;
  currentPlan: PlanKey;
  currentInterval: BillingInterval;
  billingInterval: BillingInterval;
  sub: BillingData["subscription"];
  isCancelling: boolean;
  t: (key: TranslationKey) => string;
  formatDate: (ts: number) => string;
  onUpgrade: (plan: "pro" | "business") => Promise<void>;
  onSwitchPlan: (plan: PlanKey, interval: BillingInterval) => Promise<void>;
  onPortal: () => Promise<void>;
  portalLoading: boolean;
}) {
  const isFree = plan === "free";
  const isCurrent = plan === currentPlan;
  const isCurrentExactInterval = isCurrent && currentInterval === billingInterval;
  const rank = PLAN_RANK[plan];
  const currentRank = PLAN_RANK[currentPlan];
  const isHigherTier = rank > currentRank;
  const isLowerTier = rank < currentRank;
  const isProCard = plan === "pro";
  const price = PRICE_BOOK[plan][billingInterval];
  const label = PLAN_LABELS[plan];

  // Feature replacement supports a single {count} token. Keeping the helper
  // local since the plan card is the only consumer.
  const renderFeature = (key: TranslationKey, count?: number) => {
    const raw = t(key);
    return count != null ? raw.replace("{count}", String(count)) : raw;
  };

  // CTA decision tree — see comments inline. We always render a CTA so the
  // card heights line up across the grid.
  let cta: React.ReactNode;
  if (isCurrentExactInterval) {
    // Already on this exact plan + interval. Show the active state and (if
    // there's a real Stripe subscription) the renewal/cancellation date.
    cta = (
      <Button variant="outline" disabled className="w-full">
        <Check size={14} /> {t("billing.activePlan")}
      </Button>
    );
  } else if (isCurrent && !isCurrentExactInterval) {
    // Same plan, other billing interval. Drop the user straight onto the
    // Stripe-hosted "confirm new price" step (subscription_update_confirm)
    // — the generic portal hides this UI behind a config toggle and most
    // users would otherwise land on a page with no apparent next step.
    cta = (
      <Button
        variant="default"
        className="w-full"
        onClick={() => onSwitchPlan(plan, billingInterval)}
        disabled={portalLoading}
      >
        {billingInterval === "annual"
          ? t("billing.switchToAnnual")
          : t("billing.switchToMonthly")}
      </Button>
    );
  } else if (isHigherTier) {
    // Free → Pro/Business spawns a fresh Stripe Checkout (the user has no
    // subscription yet). Pro → Business reuses the existing subscription
    // and switches its line item via the portal — Stripe handles the
    // prorated math.
    const handler =
      currentPlan === "free" && (plan === "pro" || plan === "business")
        ? () => onUpgrade(plan)
        : () => onSwitchPlan(plan, billingInterval);
    cta = (
      <Button className="w-full" onClick={handler} disabled={portalLoading}>
        {t("billing.upgradeTo").replace("{plan}", label)}
      </Button>
    );
  } else if (isLowerTier) {
    // Same flow as upgrade for paid → paid; Stripe applies the downgrade
    // at the end of the period. For Free downgrades we fall back to the
    // generic portal so the user can cancel through the dedicated flow.
    const handler =
      plan === "free" ? onPortal : () => onSwitchPlan(plan, billingInterval);
    cta = (
      <Button variant="outline" className="w-full" onClick={handler} disabled={portalLoading}>
        {t("billing.downgradeTo").replace("{plan}", label)}
      </Button>
    );
  }

  return (
    <Card
      className={cn(
        "flex flex-col",
        isCurrentExactInterval && "ring-2 ring-primary border-primary",
        isProCard && !isCurrentExactInterval && "border-primary/40"
      )}
    >
      <CardContent className="p-5 flex flex-col flex-1 gap-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-lg font-bold text-foreground">{label}</h3>
          {isProCard && !isCurrentExactInterval && (
            <Badge variant="success" className="text-[10px] py-0 px-1.5 h-5 shrink-0">
              {t("billing.mostPopular")}
            </Badge>
          )}
          {isCurrentExactInterval && (
            <Badge variant="success" className="text-[10px] py-0 px-1.5 h-5 shrink-0">
              {t("billing.activePlan")}
            </Badge>
          )}
        </div>

        <div>
          <div className="flex items-baseline gap-1">
            <span className="text-3xl font-bold text-foreground">€{price}</span>
            {!isFree && (
              <span className="text-sm text-muted-foreground">{t("billing.perMonth")}</span>
            )}
          </div>
          {!isFree && (
            <p className="text-xs text-muted-foreground mt-0.5">
              {billingInterval === "annual"
                ? t("billing.billedAnnually")
                : t("billing.billedMonthly")}
            </p>
          )}
        </div>

        <ul className="space-y-2 text-sm flex-1">
          {PLAN_HIGHLIGHTS[plan].map((f, i) => (
            <li key={i} className="flex items-start gap-2">
              <Check size={14} className="text-primary mt-0.5 shrink-0" />
              <span className="text-foreground">{renderFeature(f.key, f.count)}</span>
            </li>
          ))}
        </ul>

        {cta}

        {isCurrentExactInterval && sub && (
          <p className="text-xs text-muted-foreground text-center">
            {isCancelling
              ? `${t("billing.cancelsOn")} ${formatDate(sub.currentPeriodEnd)}`
              : `${t("billing.renewsOn")} ${formatDate(sub.currentPeriodEnd)}`}
          </p>
        )}
      </CardContent>
    </Card>
  );
}

function BillingIntervalToggle({
  value,
  onChange,
  monthlyLabel,
  annualLabel,
  savingsLabel,
}: {
  value: BillingInterval;
  onChange: (next: BillingInterval) => void;
  monthlyLabel: string;
  annualLabel: string;
  savingsLabel: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label="Billing interval"
      className="inline-flex items-center gap-1 bg-muted/50 p-1 rounded-full"
    >
      <button
        role="radio"
        type="button"
        aria-checked={value === "monthly"}
        onClick={() => onChange("monthly")}
        className={cn(
          "px-4 py-1.5 rounded-full text-sm font-medium transition-colors",
          value === "monthly" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"
        )}
      >
        {monthlyLabel}
      </button>
      <button
        role="radio"
        type="button"
        aria-checked={value === "annual"}
        onClick={() => onChange("annual")}
        className={cn(
          "px-4 py-1.5 rounded-full text-sm font-medium transition-colors flex items-center gap-1.5",
          value === "annual" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"
        )}
      >
        {annualLabel}
        <Badge variant="success" className="text-[10px] py-0 px-1.5 h-4">{savingsLabel}</Badge>
      </button>
    </div>
  );
}

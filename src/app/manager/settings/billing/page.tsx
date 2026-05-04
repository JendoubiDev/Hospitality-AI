"use client";

import { useState, useEffect } from "react";
import { useI18n } from "@/lib/i18n/context";
import { usePlan } from "@/lib/plans/context";
import { PLAN_LABELS, PLAN_PRICES } from "@/lib/plans/config";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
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
  ArrowRight,
  ExternalLink,
  AlertTriangle,
  CheckCircle2,
  Crown,
  Receipt,
} from "lucide-react";
import { cn } from "@/lib/utils";

// Per-plan price book. Annual is shown as a per-month equivalent — the
// user is billed once for 12× this value. Stripe is the source of truth
// (api/stripe/subscribe mirrors these), this map only drives the display.
const PRICE_BOOK = {
  pro:      { monthly: 59,  annual: 49  },
  business: { monthly: 179, annual: 149 },
} as const;

const ANNUAL_SAVINGS_PCT = Math.round(
  (1 - PRICE_BOOK.pro.annual / PRICE_BOOK.pro.monthly) * 100
);

type BillingInterval = "monthly" | "annual";
import { toast } from "sonner";
import { SettingsHeader } from "@/components/manager/SettingsHeader";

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
};

function formatCurrency(amount: number, currency: string) {
  const value = amount / 100;
  if (currency === "chf") return `CHF ${value.toFixed(2)}`;
  return `€${value.toFixed(2)}`;
}

// Note (#50): we used to synthesize a fake "pro €29 invoices" data set when
// /api/stripe/billing returned empty, which contradicted the config's
// €49/month label. Displaying phantom invoices is a legal risk — the number
// shown to a user must only ever be what Stripe actually charged. Empty
// accounts now render the honest "no billing history yet" state below.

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
        // When Stripe returns a real subscription we show it; otherwise we
        // leave `data` null so the Free-plan empty states render. Never
        // fabricate invoices.
        if (json.error) return;
        setData({
          subscription: json.subscription ?? null,
          paymentMethod: json.paymentMethod ?? null,
          invoices: Array.isArray(json.invoices) ? json.invoices : [],
        });
      })
      .catch(() => {
        // Network blip: keep data null, user will see Free/empty state —
        // still safer than minting fake invoices.
      })
      .finally(() => setLoading(false));
  }, []);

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
        <Skeleton className="h-32 rounded-xl" />
        <Skeleton className="h-48 rounded-xl" />
        <Skeleton className="h-20 rounded-xl" />
      </div>
    );
  }

  const sub = data?.subscription;
  const pm = data?.paymentMethod;
  const invoices = data?.invoices || [];
  // displayPlan is always the real plan — no more demo override that
  // displayed "Pro €49/month" above €29 mock invoices (#50).
  const displayPlan = plan;
  const isFree = displayPlan === "free";
  const isCancelling = sub?.cancelAtPeriodEnd === true;
  const planDesc = displayPlan === "pro" ? t("billing.proDesc") : displayPlan === "business" ? t("billing.businessDesc") : null;

  return (
    <div className="space-y-6">
      <SettingsHeader icon={CreditCard} title={t("billing.title")} subtitle={t("settings.billingSubtitle")} />
      {/* ══════ PLAN & PAYMENT ══════ */}
      <Card>
        <div className="flex items-center gap-3 px-5 pt-5 pb-3">
          <div className="h-9 w-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
            <Crown size={18} className="text-primary" />
          </div>
          <div>
            <h3 className="font-semibold text-foreground text-sm">{t("billing.planPayment")}</h3>
            <p className="text-xs text-muted-foreground">{t("billing.planPaymentDesc")}</p>
          </div>
        </div>
        <CardContent className="px-5 pb-5 pt-2 space-y-6">
          {/* Current Plan */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-medium text-foreground">{t("billing.currentPlan")}</h4>
              {!isFree && (
                <Button variant="outline" size="sm" onClick={openPortal} disabled={portalLoading}>
                  {t("billing.changePlan")} <ExternalLink size={12} className="ml-1" />
                </Button>
              )}
            </div>

            <div className="flex items-center gap-4 rounded-xl bg-muted/30 p-4">
              <div className="h-11 w-11 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                <Crown size={20} className="text-primary" />
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-lg font-bold text-foreground">{PLAN_LABELS[displayPlan]}</span>
                  <span className="text-sm text-muted-foreground">€{PLAN_PRICES[displayPlan]}{t("billing.perMonth")}</span>
                </div>
                {sub && !isCancelling && (
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {t("billing.renewsOn")} {formatDate(sub.currentPeriodEnd)}
                  </p>
                )}
                {sub && isCancelling && (
                  <p className="text-xs text-destructive mt-0.5">
                    {t("billing.cancelsOn")} {formatDate(sub.currentPeriodEnd)}
                  </p>
                )}
              </div>
            </div>

            {/* Billing-interval toggle — surfaced whenever an upgrade CTA
                is visible (Free → Pro/Business, or Pro → Business). Annual
                is the default since that's the discounted option we want to
                nudge users toward. */}
            {(isFree || displayPlan === "pro") && (
              <BillingIntervalToggle
                value={billingInterval}
                onChange={setBillingInterval}
                monthlyLabel={t("billing.monthly")}
                annualLabel={t("billing.annual")}
                savingsLabel={t("billing.saveAmount").replace("{percent}", String(ANNUAL_SAVINGS_PCT))}
              />
            )}

            {isFree && (
              <>
                <p className="text-sm text-muted-foreground">{t("billing.freeDesc")}</p>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" onClick={() => handleUpgrade("pro")}>
                    {t("billing.upgrade")} Pro · €{PRICE_BOOK.pro[billingInterval]}{t("billing.perMonth")}
                    <ArrowRight size={14} />
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => handleUpgrade("business")}>
                    {t("billing.upgrade")} Business · €{PRICE_BOOK.business[billingInterval]}{t("billing.perMonth")}
                    <ArrowRight size={14} />
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  {billingInterval === "annual" ? t("billing.billedAnnually") : t("billing.billedMonthly")}
                </p>
              </>
            )}

            {planDesc && !isFree && (
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <p className="text-sm text-muted-foreground">{planDesc}</p>
                {displayPlan === "pro" && (
                  <div className="flex flex-col items-end gap-1">
                    <Button variant="outline" size="sm" onClick={() => handleUpgrade("business")}>
                      {t("billing.upgrade")} Business · €{PRICE_BOOK.business[billingInterval]}{t("billing.perMonth")}
                      <ArrowRight size={14} />
                    </Button>
                    <span className="text-xs text-muted-foreground">
                      {billingInterval === "annual" ? t("billing.billedAnnually") : t("billing.billedMonthly")}
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>

          <Separator />

          {/* Payment Method */}
          <div className="space-y-3">
            <h4 className="text-sm font-medium text-foreground">{t("billing.payment")}</h4>

            {pm ? (
              <div className="flex items-center justify-between">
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
                  {t("billing.updateCard")}
                </Button>
              </div>
            ) : (
              <div className="flex items-center justify-between">
                <p className="text-sm text-muted-foreground">{t("billing.noPaymentMethod")}</p>
                {!isFree && (
                  <Button variant="outline" size="sm" onClick={openPortal} disabled={portalLoading}>
                    {t("billing.addPaymentMethod")}
                  </Button>
                )}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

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

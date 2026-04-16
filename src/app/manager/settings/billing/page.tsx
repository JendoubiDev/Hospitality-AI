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
import { Alert, AlertTitle } from "@/components/ui/alert";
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
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";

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

// Mock data for demo mode
function getMockBillingData(): BillingData {
  const now = Math.floor(Date.now() / 1000);
  const month = 30 * 24 * 60 * 60;
  return {
    subscription: {
      id: "sub_demo_123",
      status: "active",
      currentPeriodEnd: now + 14 * 24 * 60 * 60, // 14 days from now
      cancelAtPeriodEnd: false,
      plan: "pro",
      interval: "month",
      amount: 2900,
      currency: "eur",
    },
    paymentMethod: {
      brand: "visa",
      last4: "4242",
      expMonth: 12,
      expYear: 2027,
    },
    invoices: [
      { id: "inv_1", date: now - 2 * 24 * 60 * 60, amount: 2900, currency: "eur", status: "paid", pdfUrl: null },
      { id: "inv_2", date: now - month, amount: 2900, currency: "eur", status: "paid", pdfUrl: null },
      { id: "inv_3", date: now - 2 * month, amount: 2900, currency: "eur", status: "paid", pdfUrl: null },
      { id: "inv_4", date: now - 3 * month, amount: 0, currency: "eur", status: "paid", pdfUrl: null },
    ],
  };
}

export default function BillingPage() {
  const { t, locale } = useI18n();
  const { plan } = usePlan();
  const [data, setData] = useState<BillingData | null>(null);
  const [loading, setLoading] = useState(true);
  const [portalLoading, setPortalLoading] = useState(false);
  const [isDemo, setIsDemo] = useState(false);

  const localeMap: Record<string, string> = { en: "en-GB", it: "it-IT", de: "de-DE", fr: "fr-FR" };
  const dateLocale = localeMap[locale] || "en-GB";

  useEffect(() => {
    fetch("/api/stripe/billing")
      .then((r) => r.json())
      .then((json) => {
        if (json.error || (!json.subscription && !json.paymentMethod && json.invoices?.length === 0)) {
          // No real Stripe data — use mock for demo
          setData(getMockBillingData());
          setIsDemo(true);
        } else {
          setData(json);
        }
      })
      .catch(() => {
        setData(getMockBillingData());
        setIsDemo(true);
      })
      .finally(() => setLoading(false));
  }, []);

  const openPortal = async () => {
    if (isDemo) {
      toast.info(t("demo.banner"));
      return;
    }
    setPortalLoading(true);
    try {
      const res = await fetch("/api/stripe/portal", { method: "POST" });
      const json = await res.json();
      if (json.url) window.location.href = json.url;
      else toast.error(json.error || "Failed to open billing portal");
    } catch {
      toast.error("Failed to open billing portal");
    }
    setPortalLoading(false);
  };

  const handleUpgrade = async (targetPlan: "pro" | "business") => {
    if (isDemo) {
      toast.info(t("demo.banner"));
      return;
    }
    try {
      const res = await fetch("/api/stripe/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan: targetPlan }),
      });
      const json = await res.json();
      if (json.url) window.location.href = json.url;
      else toast.error(json.error || "Failed to start checkout");
    } catch {
      toast.error("Failed to start checkout");
    }
  };

  const formatDate = (ts: number) =>
    new Date(ts * 1000).toLocaleDateString(dateLocale, { day: "numeric", month: "short", year: "numeric" });

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-28 rounded-xl" />
        <Skeleton className="h-20 rounded-xl" />
        <Skeleton className="h-48 rounded-xl" />
        <Skeleton className="h-20 rounded-xl" />
      </div>
    );
  }

  const sub = data?.subscription;
  const pm = data?.paymentMethod;
  const invoices = data?.invoices || [];
  const displayPlan = isDemo ? "pro" : plan;
  const isFree = displayPlan === "free";
  const isCancelling = sub?.cancelAtPeriodEnd === true;

  return (
    <div className="space-y-6">
      {/* Demo banner */}
      {isDemo && (
        <Alert variant="info">
          <Sparkles size={16} />
          <AlertTitle>{t("demo.banner")}</AlertTitle>
        </Alert>
      )}

      {/* ── Current Plan ── */}
      <Card>
        <CardContent className="p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-foreground">{t("billing.currentPlan")}</h3>
            {!isFree && (
              <Button variant="outline" size="sm" onClick={openPortal} disabled={portalLoading}>
                {t("billing.changePlan")} <ExternalLink size={12} className="ml-1" />
              </Button>
            )}
          </div>

          <div className="flex items-center gap-4">
            <div className="h-12 w-12 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
              <Crown size={22} className="text-primary" />
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <span className="text-lg font-bold text-foreground">{PLAN_LABELS[displayPlan]}</span>
                <Badge variant={isFree ? "secondary" : "default"}>
                  €{PLAN_PRICES[displayPlan]}{t("billing.perMonth")}
                </Badge>
              </div>
              {sub && !isCancelling && (
                <p className="text-sm text-muted-foreground mt-0.5">
                  {t("billing.renewsOn")} {formatDate(sub.currentPeriodEnd)}
                </p>
              )}
              {sub && isCancelling && (
                <p className="text-sm text-destructive mt-0.5">
                  {t("billing.cancelsOn")} {formatDate(sub.currentPeriodEnd)}
                </p>
              )}
            </div>
          </div>

          {isFree && (
            <>
              <Separator />
              <p className="text-sm text-muted-foreground">{t("billing.freeDesc")}</p>
              <div className="flex gap-2">
                <Button size="sm" onClick={() => handleUpgrade("pro")}>
                  {t("billing.upgrade")} Pro <ArrowRight size={14} />
                </Button>
                <Button variant="outline" size="sm" onClick={() => handleUpgrade("business")}>
                  {t("billing.upgrade")} Business <ArrowRight size={14} />
                </Button>
              </div>
            </>
          )}

          {displayPlan === "pro" && (
            <>
              <Separator />
              <div className="flex items-center justify-between">
                <p className="text-sm text-muted-foreground">
                  5 rooms, AI features, 0% fees
                </p>
                <Button variant="outline" size="sm" onClick={() => handleUpgrade("business")}>
                  {t("billing.upgrade")} Business <ArrowRight size={14} />
                </Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* ── Payment Method ── */}
      <Card>
        <CardContent className="p-5 space-y-4">
          <h3 className="font-semibold text-foreground">{t("billing.payment")}</h3>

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
                    {String(pm.expMonth).padStart(2, "0")}/{pm.expYear}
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
        </CardContent>
      </Card>

      {/* ── Invoices ── */}
      <Card>
        <CardContent className="p-5 space-y-4">
          <h3 className="font-semibold text-foreground">{t("billing.invoices")}</h3>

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
                        ) : isDemo ? (
                          <Button variant="ghost" size="sm" disabled className="text-muted-foreground">
                            <FileText size={14} className="mr-1" /> {t("billing.view")}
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

      {/* ── Cancellation ── */}
      {!isFree && (
        <Card className="border-destructive/20">
          <CardContent className="p-5 space-y-3">
            <h3 className="font-semibold text-foreground">{t("billing.cancellation")}</h3>

            {isCancelling ? (
              <>
                <div className="flex items-start gap-2">
                  <AlertTriangle size={16} className="text-destructive shrink-0 mt-0.5" />
                  <p className="text-sm text-muted-foreground">{t("billing.cancelledDesc")}</p>
                </div>
                <Button variant="outline" size="sm" onClick={openPortal} disabled={portalLoading}>
                  {t("billing.reactivate")}
                </Button>
              </>
            ) : (
              <div className="flex items-center justify-between">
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

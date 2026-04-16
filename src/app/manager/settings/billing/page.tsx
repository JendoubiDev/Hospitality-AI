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
  Receipt,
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

function getMockBillingData(): BillingData {
  const now = Math.floor(Date.now() / 1000);
  const month = 30 * 24 * 60 * 60;
  return {
    subscription: {
      id: "sub_demo_123",
      status: "active",
      currentPeriodEnd: now + 14 * 24 * 60 * 60,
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
    if (isDemo) { toast.info(t("demo.banner")); return; }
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
    if (isDemo) { toast.info(t("demo.banner")); return; }
    try {
      const res = await fetch("/api/stripe/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan: targetPlan }),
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
  const displayPlan = isDemo ? "pro" : plan;
  const isFree = displayPlan === "free";
  const isCancelling = sub?.cancelAtPeriodEnd === true;
  const planDesc = displayPlan === "pro" ? t("billing.proDesc") : displayPlan === "business" ? t("billing.businessDesc") : null;

  return (
    <div className="space-y-6">
      {/* Demo banner */}
      {isDemo && (
        <Alert variant="info">
          <Sparkles size={16} />
          <AlertTitle>{t("demo.banner")}</AlertTitle>
        </Alert>
      )}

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
                  <Badge variant={isFree ? "secondary" : "default"}>
                    €{PLAN_PRICES[displayPlan]}{t("billing.perMonth")}
                  </Badge>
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

            {isFree && (
              <>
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

            {planDesc && !isFree && (
              <div className="flex items-center justify-between">
                <p className="text-sm text-muted-foreground">{planDesc}</p>
                {displayPlan === "pro" && (
                  <Button variant="outline" size="sm" onClick={() => handleUpgrade("business")}>
                    {t("billing.upgrade")} Business <ArrowRight size={14} />
                  </Button>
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

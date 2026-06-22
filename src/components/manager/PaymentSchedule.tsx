"use client";

import { useEffect, useState } from "react";
import { useI18n } from "@/lib/i18n/context";
import { formatMoney, type BookingCurrency } from "@/lib/currency";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2, Clock, XCircle, Zap } from "lucide-react";
import { toast } from "sonner";

interface PaymentRow {
  id: string;
  amount: number;
  kind: "full" | "deposit" | "balance";
  status: "scheduled" | "completed" | "failed" | string;
  due_at: string | null;
  attempt_count: number;
  failure_reason: string | null;
}

export function PaymentSchedule({ bookingId, currency = "EUR" }: { bookingId: string; currency?: BookingCurrency }) {
  const { t } = useI18n();
  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [charging, setCharging] = useState(false);

  const load = async () => {
    try {
      const res = await fetch(`/api/bookings/payments?booking_id=${bookingId}`);
      if (!res.ok) return;
      const data = await res.json();
      setPayments(data.payments || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookingId]);

  const handleChargeBalance = async () => {
    setCharging(true);
    try {
      const res = await fetch("/api/bookings/charge-balance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ booking_id: bookingId }),
      });
      const data = await res.json();
      if (res.ok) {
        toast.success(`Balance of ${formatMoney(data.charged, currency)} charged.`);
        load();
      } else {
        toast.error(data.error || "Charge failed");
      }
    } finally {
      setCharging(false);
    }
  };

  if (loading) return null;
  // Hide schedule entirely for legacy full-payment bookings (single completed 'full' row)
  if (payments.length <= 1 && payments[0]?.kind === "full") return null;
  if (payments.length === 0) return null;

  const balanceRow = payments.find((p) => p.kind === "balance");
  const canChargeNow = balanceRow && (balanceRow.status === "scheduled" || balanceRow.status === "failed");

  return (
    <Card>
      <CardContent className="p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-foreground">{t("paymentSchedule.title")}</h3>
        </div>
        <div className="space-y-2">
          {payments
            .sort((a, b) => {
              const order = { deposit: 0, full: 0, balance: 1 } as Record<string, number>;
              return (order[a.kind] ?? 9) - (order[b.kind] ?? 9);
            })
            .map((p) => {
              const icon =
                p.status === "completed" ? (
                  <CheckCircle2 size={16} className="text-success-foreground shrink-0" />
                ) : p.status === "failed" ? (
                  <XCircle size={16} className="text-destructive shrink-0" />
                ) : (
                  <Clock size={16} className="text-warning-foreground shrink-0" />
                );
              const label =
                p.kind === "deposit"
                  ? "Deposit"
                  : p.kind === "balance"
                    ? "Balance"
                    : "Full payment";
              const statusLabel =
                p.status === "completed"
                  ? "Paid"
                  : p.status === "failed"
                    ? `Failed (${p.failure_reason || "error"})`
                    : p.due_at
                      ? `Due ${new Date(p.due_at).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}`
                      : "Scheduled";
              return (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-3 py-2 px-3 rounded-lg bg-muted/40"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {icon}
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-foreground">{label} · {formatMoney(p.amount, currency)}</div>
                      <div className="text-sm text-muted-foreground">{statusLabel}</div>
                    </div>
                  </div>
                  <Badge variant={p.status === "completed" ? "success" : p.status === "failed" ? "destructive" : "secondary"}>
                    {p.status}
                  </Badge>
                </div>
              );
            })}
        </div>
        {canChargeNow && (
          <Button size="sm" onClick={handleChargeBalance} disabled={charging} className="w-full">
            <Zap size={14} className="mr-1.5" />
            {charging ? "Charging…" : `Charge balance (${formatMoney(balanceRow?.amount ?? 0, currency)}) now`}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}

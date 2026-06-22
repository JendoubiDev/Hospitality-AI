"use client";

import { useEffect, useState } from "react";
import { useI18n } from "@/lib/i18n/context";
import { formatMoney, type BookingCurrency } from "@/lib/currency";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Building2, Clock, FileCheck, Check, X, ExternalLink } from "lucide-react";
import { toast } from "sonner";

interface PendingInfo {
  pending_payment_method: string | null;
  payment_due_at: string | null;
  payment_receipt_url: string | null;
  receipt_signed_url: string | null;
  amount_due: number;
  iban_pretty: string;
  booking_ref: string;
}

export function BankTransferPending({ bookingId, currency = "EUR" }: { bookingId: string; currency?: BookingCurrency }) {
  const { t } = useI18n();
  const [info, setInfo] = useState<PendingInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [acting, setActing] = useState(false);

  const load = async () => {
    try {
      const res = await fetch(`/api/bookings/pending-info?id=${bookingId}`);
      if (!res.ok) return;
      const data = await res.json();
      setInfo(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookingId]);

  const act = async (action: "confirm" | "cancel") => {
    setActing(true);
    try {
      const res = await fetch("/api/bookings/pending-action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ booking_id: bookingId, action }),
      });
      const data = await res.json();
      if (res.ok) {
        toast.success(action === "confirm" ? "Booking confirmed." : "Booking cancelled.");
        load();
      } else {
        toast.error(data.error || "Action failed");
      }
    } finally {
      setActing(false);
    }
  };

  if (loading) return null;
  if (!info || info.pending_payment_method !== "bank_transfer") return null;

  const dueDate = info.payment_due_at ? new Date(info.payment_due_at) : null;
  const isOverdue = dueDate && dueDate.getTime() < Date.now();

  return (
    <Card className="border-warning-foreground/20 bg-warning/40">
      <CardContent className="p-4 space-y-3">
        <div className="flex items-center gap-2">
          <Building2 size={18} className="text-warning-foreground" />
          <h3 className="font-semibold text-foreground">{t("bankTransfer.title")}</h3>
          <Badge variant={isOverdue ? "destructive" : "secondary"} className="ml-auto">
            {isOverdue ? t("bankTransfer.overdue") : t("bankTransfer.awaiting")}
          </Badge>
        </div>

        <div className="grid grid-cols-2 gap-3 text-sm">
          <div>
            <div className="text-xs uppercase tracking-wider text-muted-foreground">{t("bankTransfer.amount")}</div>
            <div className="font-semibold text-foreground">{formatMoney(info.amount_due, currency)}</div>
          </div>
          {dueDate && (
            <div>
              <div className="text-xs uppercase tracking-wider text-muted-foreground">{t("bankTransfer.dueBy")}</div>
              <div className="font-semibold text-foreground flex items-center gap-1.5">
                <Clock size={12} />
                {dueDate.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
              </div>
            </div>
          )}
          <div className="col-span-2">
            <div className="text-xs uppercase tracking-wider text-muted-foreground">{t("bankTransfer.reference")}</div>
            <code className="text-sm font-mono text-foreground">{info.booking_ref}</code>
          </div>
        </div>

        {info.receipt_signed_url ? (
          <div className="rounded-lg border border-border p-3 bg-card">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm">
                <FileCheck size={16} className="text-success-foreground" />
                <span className="text-foreground font-medium">{t("bankTransfer.receiptUploaded")}</span>
              </div>
              <Button variant="outline" size="sm" asChild>
                <a href={info.receipt_signed_url} target="_blank" rel="noopener noreferrer">
                  <ExternalLink size={12} className="mr-1.5" /> {t("bankTransfer.view")}
                </a>
              </Button>
            </div>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            {t("bankTransfer.noReceipt").replace("{ref}", info.booking_ref)}
          </p>
        )}

        <div className="flex gap-2 pt-1">
          <Button
            className="flex-1"
            variant="default"
            disabled={acting}
            onClick={() => act("confirm")}
          >
            <Check size={14} className="mr-1.5" />
            {t("bankTransfer.markPaid")}
          </Button>
          <Button
            className="flex-1"
            variant="outline"
            disabled={acting}
            onClick={() => act("cancel")}
          >
            <X size={14} className="mr-1.5" />
            {t("bankTransfer.cancel")}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

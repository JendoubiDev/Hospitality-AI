"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
  ResponsiveDialogDescription,
  ResponsiveDialogFooter,
} from "@/components/ui/responsive-dialog";
import { Receipt, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "@/lib/i18n/context";
import { formatMoney, type BookingCurrency } from "@/lib/currency";

interface Props {
  bookingId: string;
  guestEmail: string | null;
  amount: number;
  currency?: BookingCurrency;
}

/**
 * Manager button to fire `sendPaymentReceipt` for a pay-at-property
 * booking (no Stripe payment intent → no automatic receipt). Visible
 * on the booking detail page when the visibility gate matches in
 * page.tsx. Re-send is allowed; rate-limited server-side.
 */
export function SendReceiptButton({ bookingId, guestEmail, amount, currency = "EUR" }: Props) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [sentAt, setSentAt] = useState<Date | null>(null);

  async function handleSend() {
    if (!guestEmail) {
      toast.error(t("receipt.toastNoEmail"));
      return;
    }
    setSending(true);
    try {
      const res = await fetch(`/api/manager/bookings/${bookingId}/send-receipt`, {
        method: "POST",
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        toast.error(body.error ?? t("receipt.toastError"));
        return;
      }
      setSentAt(new Date());
      setOpen(false);
      toast.success(t("receipt.toastSent"));
    } catch {
      toast.error(t("receipt.toastError"));
    } finally {
      setSending(false);
    }
  }

  const label = sentAt ? t("receipt.resendButton") : t("receipt.sendButton");

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        onClick={() => setOpen(true)}
        disabled={!guestEmail}
      >
        <Receipt size={14} />
        {label}
      </Button>
      <ResponsiveDialog open={open} onOpenChange={setOpen}>
        <ResponsiveDialogContent>
          <ResponsiveDialogHeader>
            <ResponsiveDialogTitle>{t("receipt.dialogTitle")}</ResponsiveDialogTitle>
            <ResponsiveDialogDescription>
              {t("receipt.dialogBody")
                .replace("{formattedAmount}", formatMoney(amount, currency))
                .replace("{email}", guestEmail ?? "")}
            </ResponsiveDialogDescription>
          </ResponsiveDialogHeader>
          <ResponsiveDialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)} disabled={sending}>
              {t("common.cancel")}
            </Button>
            <Button onClick={handleSend} disabled={sending}>
              {sending && <Loader2 size={14} className="animate-spin" />}
              {t("receipt.confirmCta")}
            </Button>
          </ResponsiveDialogFooter>
        </ResponsiveDialogContent>
      </ResponsiveDialog>
    </>
  );
}

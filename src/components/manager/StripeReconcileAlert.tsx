"use client";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n/context";

interface Props {
  visible: boolean;
  reconciling: boolean;
  onReconcile: () => void;
}

/**
 * Pending-payment Stripe-fallback Alert. Extracted from the inline
 * JSX in src/app/manager/bookings/[id]/page.tsx. Same copy and same
 * onReconcile handler — just isolated so the page orchestrator stays
 * slim. Returns null when !visible.
 */
export function StripeReconcileAlert({ visible, reconciling, onReconcile }: Props) {
  const { t } = useI18n();
  if (!visible) return null;
  return (
    <Alert>
      <AlertTitle>{t("bookingDetail.paymentPending")}</AlertTitle>
      <AlertDescription>
        {t("bookingDetail.paymentPendingDesc")}
        <div className="mt-3">
          <Button size="sm" variant="outline" disabled={reconciling} onClick={onReconcile}>
            {reconciling ? "Verifying…" : "Verify with Stripe"}
          </Button>
        </div>
      </AlertDescription>
    </Alert>
  );
}

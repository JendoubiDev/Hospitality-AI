"use client";

import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { useI18n } from "@/lib/i18n/context";
import type { Locale } from "@/lib/i18n/translations";
import { formatMoney, type BookingCurrency } from "@/lib/currency";

interface Props {
  total: number;
  paid: number;
  refunded?: number;
  refundedAt?: string | null;
  currency?: BookingCurrency;
}

const LOCALE_BCP47: Record<Locale, string> = {
  en: "en-GB",
  it: "it-IT",
  de: "de-DE",
  fr: "fr-FR",
};

type Variant = "unpaid" | "partial" | "paid" | "refunded";

function deriveVariant(total: number, paid: number, refunded: number): Variant {
  if (refunded > 0) return "refunded";
  if (paid >= total) return "paid";
  if (paid > 0) return "partial";
  return "unpaid";
}

/**
 * State-driven payment block. Tone communicates the financial state
 * at a glance using DS tokens (success/destructive/warning/muted).
 */
export function BookingPaymentCard({ total, paid, refunded = 0, refundedAt, currency = "EUR" }: Props) {
  const { t, locale } = useI18n();
  const safeTotal = Math.max(0, Number(total) || 0);
  const safePaid = Math.max(0, Number(paid) || 0);
  const safeRefunded = Math.max(0, Number(refunded) || 0);
  const variant = deriveVariant(safeTotal, safePaid, safeRefunded);

  const tone =
    variant === "unpaid"
      ? "bg-destructive/10 border-destructive/30"
      : variant === "partial"
        ? "bg-warning/40 border-warning-foreground/30"
        : variant === "paid"
          ? "bg-success/40 border-success-foreground/30"
          : "bg-muted border-border";

  const formattedDate = refundedAt
    ? new Date(refundedAt).toLocaleDateString(LOCALE_BCP47[locale], {
        day: "numeric",
        month: "short",
      })
    : "";

  return (
    <Card className={tone}>
      <CardContent className="space-y-2">
        <div className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          {t("bookingDetail.total")}
        </div>
        <div className="flex items-end justify-between gap-2">
          <div
            className={
              "text-2xl font-bold " +
              (variant === "refunded" ? "line-through text-muted-foreground" : "text-foreground")
            }
          >
            {formatMoney(safeTotal, currency)}
          </div>
          {variant === "unpaid" && (
            <Badge variant="destructive">{t("bookingDetail.toPay")}</Badge>
          )}
          {variant === "paid" && (
            <Badge variant="success">{t("bookingDetail.fullyPaid")}</Badge>
          )}
          {variant === "partial" && (
            <Badge variant="warning">
              {t("bookingDetail.paidOf", {
                paid: formatMoney(safePaid, currency),
                total: formatMoney(safeTotal, currency),
              })}
            </Badge>
          )}
          {variant === "refunded" && (
            <Badge variant="outline">
              {t("bookingDetail.refunded", { amount: formatMoney(safeRefunded, currency) })}
            </Badge>
          )}
        </div>
        {variant === "partial" && (
          <Progress value={Math.round((safePaid / safeTotal) * 100)} />
        )}
        {variant === "refunded" && safeRefunded > 0 && (
          <p className="text-xs text-muted-foreground">
            {t("bookingDetail.refundedOn", {
              amount: formatMoney(safeRefunded, currency),
              date: formattedDate,
            })}
          </p>
        )}
      </CardContent>
    </Card>
  );
}

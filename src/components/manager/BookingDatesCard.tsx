"use client";

import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { useI18n } from "@/lib/i18n/context";
import type { Locale } from "@/lib/i18n/translations";

interface Props {
  checkInDate: string;
  checkInTime?: string | null;
  checkOutDate: string;
  checkOutTime?: string | null;
  metaLine: string;
}

const LOCALE_BCP47: Record<Locale, string> = {
  en: "en-GB",
  it: "it-IT",
  de: "de-DE",
  fr: "fr-FR",
};

function formatShort(date: string, locale: Locale): string {
  try {
    return new Date(`${date}T00:00:00`).toLocaleDateString(LOCALE_BCP47[locale], {
      weekday: "short",
      day: "numeric",
      month: "short",
    });
  } catch {
    return date;
  }
}

/**
 * Compact dates card. Locale-aware weekday + day + month, with the
 * default check-in/out times from the property. Below the divider,
 * the meta line (room name · nights · guests · channel).
 */
export function BookingDatesCard({
  checkInDate,
  checkInTime,
  checkOutDate,
  checkOutTime,
  metaLine,
}: Props) {
  const { t, locale } = useI18n();
  return (
    <Card>
      <CardContent className="space-y-3">
        <div className="flex items-center gap-2">
          <div className="flex-1">
            <div className="text-[10px] uppercase tracking-wider font-medium text-muted-foreground">
              {t("bookingDetail.checkIn")}
            </div>
            <div className="text-sm font-semibold text-foreground">
              {formatShort(checkInDate, locale)}
              {checkInTime ? ` · ${checkInTime}` : ""}
            </div>
          </div>
          <div className="text-muted-foreground text-lg" aria-hidden="true">
            →
          </div>
          <div className="flex-1 text-right">
            <div className="text-[10px] uppercase tracking-wider font-medium text-muted-foreground">
              {t("bookingDetail.checkOut")}
            </div>
            <div className="text-sm font-semibold text-foreground">
              {formatShort(checkOutDate, locale)}
              {checkOutTime ? ` · ${checkOutTime}` : ""}
            </div>
          </div>
        </div>
        <Separator />
        <div className="text-sm text-muted-foreground">{metaLine}</div>
      </CardContent>
    </Card>
  );
}

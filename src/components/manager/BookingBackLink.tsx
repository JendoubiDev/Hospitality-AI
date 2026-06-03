"use client";

import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { useI18n } from "@/lib/i18n/context";

/**
 * Back link above the sticky header. Replaces the
 * "Prenotazioni › #{ref}" breadcrumb (the ref appeared twice).
 * iOS-style: chevron + label, 38px tall touch target.
 */
export function BookingBackLink() {
  const { t } = useI18n();
  return (
    <Link
      href="/manager/bookings"
      className="inline-flex items-center gap-1 px-2 py-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
    >
      <ChevronLeft size={16} />
      {t("bookingDetail.backToBookings")}
    </Link>
  );
}

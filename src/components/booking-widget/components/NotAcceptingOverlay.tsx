"use client";

import { CalendarX } from "lucide-react";
import { t as translate, type Locale } from "@/lib/i18n/translations";

/**
 * Shown inside the booking widget when the property has no way to collect
 * payment — no Stripe Connect, no pay-at-property, no bank transfer.
 *
 * Previously the widget walked the guest through all 5 steps and minted a
 * fake confirmation ref in `store.ts`, making them think they'd booked.
 * See QA P0-6 (PR #57 BE, this PR FE).
 */
export default function NotAcceptingOverlay({ propertyName }: { propertyName?: string }) {
  const locale: Locale = (() => {
    if (typeof window === "undefined") return "en";
    const saved = localStorage.getItem("locale") as Locale | null;
    return saved && ["en", "it", "de", "fr"].includes(saved) ? saved : "en";
  })();
  const tt = (key: Parameters<typeof translate>[0]) => translate(key, locale);
  return (
    <div className="flex-1 flex flex-col items-center justify-center px-6 text-center gap-4">
      <div className="h-16 w-16 rounded-full bg-muted flex items-center justify-center">
        <CalendarX className="h-7 w-7 text-muted-foreground" aria-hidden />
      </div>
      <div className="space-y-2">
        <h2 className="text-xl font-bold text-foreground">
          {propertyName || "This property"} isn&apos;t accepting bookings yet
        </h2>
        <p className="text-sm text-muted-foreground max-w-sm">
          {tt("widget.notAccepting")}
        </p>
      </div>
    </div>
  );
}

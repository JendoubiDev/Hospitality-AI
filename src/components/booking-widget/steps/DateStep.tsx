"use client";

import { useCallback } from "react";
import { useBookingStore } from "../store";
import Calendar from "../components/Calendar";
import GuestCount from "../components/GuestCount";
import { useWidgetData } from "../WidgetDataProvider";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { analytics } from "@/lib/analytics/events";
import { localISODate } from "@/lib/utils/local-date";
import { t as translate, type Locale } from "@/lib/i18n/translations";
import { calculateRoomTotal } from "@/lib/pricing/booking-total";
import { formatMoney } from "@/lib/currency";
import { useWidgetLocale } from "../use-widget-locale";

const DATE_BCP47: Record<Locale, string> = { en: "en-GB", it: "it-IT", de: "de-DE", fr: "fr-FR" };

function formatDate(d: Date | null, locale: Locale): string {
  if (!d) return translate("widget.date.selectDate", locale);
  return d.toLocaleDateString(DATE_BCP47[locale] ?? "en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

export default function DateStep() {
  const {
    checkIn,
    checkOut,
    setCheckIn,
    setCheckOut,
    nights,
    next,
    adults,
    children: childrenCount,
    childrenUnderAgeCount,
    setAdults,
    setChildren,
    setChildrenUnderAgeCount,
  } = useBookingStore();

  // Auto-detects locale via the 5-step fallback chain (URL ?lang →
  // localStorage → property default → browser → "en"). Fixes the bug
  // where Italian guests landing on a host's /book/[id] would see EN
  // by default; the host's own settings.language now seeds the widget.
  const locale: Locale = useWidgetLocale();
  const tt = (key: Parameters<typeof translate>[0]) => translate(key, locale);

  const handleSelect = useCallback(
    (date: Date) => {
      if (!checkIn || (checkIn && checkOut)) {
        setCheckIn(date);
        setCheckOut(null);
      } else {
        if (date > checkIn) {
          setCheckOut(date);
        } else {
          setCheckIn(date);
          setCheckOut(null);
        }
      }
    },
    [checkIn, checkOut, setCheckIn, setCheckOut]
  );

  const { lowestPrice, unavailableDates, dayPrices, rooms, maxBookingWindowDays, currency } = useWidgetData();
  // Require at least one adult — adults start at 0 so the guest must actively
  // pick the party size (accurate count for pricing + police registration).
  const canContinue = checkIn && checkOut && nights > 0 && adults >= 1;

  // Party-aware "lowest per-night" — for each room compute the per-night
  // total at the current adults/children/childrenUnderAgeCount, then take
  // the minimum. Falls back to the legacy lowestPrice when rooms aren't
  // loaded yet (initial render). Capacity-incompatible rooms are skipped
  // so we never quote a price for a room that wouldn't fit the party.
  const partySize = adults + childrenCount;
  const lowestNightlyForParty = (() => {
    if (rooms.length === 0) return lowestPrice;
    const candidates = rooms
      .filter((r) => r.max_guests >= partySize)
      .map((r) =>
        calculateRoomTotal(
          {
            price: r.pricePerNight,
            base_guests: r.base_guests,
            extra_adult_fee: r.extra_adult_fee,
            child_fee: r.child_fee,
            child_free_under_age: r.child_free_under_age,
            weekend_price: r.weekend_price,
            weekend_days: r.weekend_days,
            rate_periods: r.ratePeriods ?? undefined,
          },
          { adults, children: childrenCount, children_under_age_count: childrenUnderAgeCount },
          nights || 1,
          {
            checkIn: checkIn ? localISODate(checkIn) : undefined,
            checkOut: checkOut ? localISODate(checkOut) : undefined,
          }
        ).total
      );
    return candidates.length > 0 ? Math.round((Math.min(...candidates) / (nights || 1)) * 100) / 100 : lowestPrice;
  })();

  // Single-room shortcut for the "Of which under {age} years" sub-counter.
  // If the property has exactly one room AND that room has a free-under-age
  // threshold AND the guest has booked at least one child, we show the
  // sub-counter directly in DateStep so the discount is visible up-front.
  // Multi-room properties keep the sub-counter in ReviewStep — different
  // rooms could have different thresholds, so showing one here would be
  // misleading.
  const soleRoomThreshold =
    rooms.length === 1 ? rooms[0].child_free_under_age : null;

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 overflow-y-auto px-6 pt-4 pb-4">
        <h2 className="text-xl font-bold text-foreground mb-1">
          {tt("widget.date.title")}
        </h2>
        <p className="text-base text-muted-foreground mb-5">
          {tt("widget.date.subtitle")}
        </p>

        {/* Date pills */}
        <div className="flex gap-3 mb-5">
          <Card className="flex-1">
            <CardContent className="p-3">
              <div className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-0.5">
                {tt("widget.date.checkIn")}
              </div>
              <div className={cn("text-sm font-semibold", checkIn ? "text-foreground" : "text-muted-foreground")}>
                {formatDate(checkIn, locale)}
              </div>
            </CardContent>
          </Card>
          <Card className="flex-1">
            <CardContent className="p-3">
              <div className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-0.5">
                {tt("widget.date.checkOut")}
              </div>
              <div className={cn("text-sm font-semibold", checkOut ? "text-foreground" : "text-muted-foreground")}>
                {formatDate(checkOut, locale)}
              </div>
            </CardContent>
          </Card>
        </div>

        <Calendar
          checkIn={checkIn}
          checkOut={checkOut}
          onSelectDate={handleSelect}
          bookedDates={unavailableDates}
          dayPrices={dayPrices}
          maxBookingWindowDays={maxBookingWindowDays}
          currency={currency}
        />

        <div className="mt-5">
          <GuestCount
            adults={adults}
            childrenCount={childrenCount}
            onAdults={setAdults}
            onChildren={setChildren}
            childFreeUnderAge={soleRoomThreshold}
            childrenUnderAgeCount={childrenUnderAgeCount}
            onChildrenUnderAgeCount={setChildrenUnderAgeCount}
            labels={{
              title: tt("guests.partyTitle"),
              adults: tt("guests.adults"),
              adultsHint: tt("guests.adultsHint"),
              children: tt("guests.children"),
              // Hide the "Under 12" hint that was hardcoded — the actual
              // threshold lives on the room (child_free_under_age) and is
              // surfaced in the dedicated sub-counter below when set.
              childrenHint: undefined,
              childrenUnderAge: tt("widget.review.ofWhichUnderAge").replace(
                "{age}",
                String(soleRoomThreshold ?? 0)
              ),
              childrenUnderAgeHint: tt("widget.review.ofWhichUnderAgeHint"),
              // Pre-localized aria-labels — keep verb+noun in the same
              // language so screen-readers don't announce e.g.
              // "Decrease Adulti" (audit G1-001).
              decreaseAdults: tt("widget.guests.decreaseAdults"),
              increaseAdults: tt("widget.guests.increaseAdults"),
              decreaseChildren: tt("widget.guests.decreaseChildren"),
              increaseChildren: tt("widget.guests.increaseChildren"),
              decreaseChildrenUnderAge: tt("widget.guests.decreaseChildrenUnderAge"),
              increaseChildrenUnderAge: tt("widget.guests.increaseChildrenUnderAge"),
            }}
          />
        </div>
      </div>

      {/* Bottom bar */}
      <div className="border-t border-border px-6 py-4 bg-card">
        <div className="flex items-center justify-between mb-3">
          <div>
            {nights > 0 ? (
              <span className="text-sm font-semibold text-foreground">
                {(nights === 1 ? tt("widget.date.nightsLabel") : tt("widget.date.nightsLabelPlural")).replace("{n}", String(nights))}
              </span>
            ) : (
              <span className="text-sm text-muted-foreground">
                {tt("widget.date.selectDates")}
              </span>
            )}
          </div>
          <div className="text-sm text-muted-foreground">
            {nights > 0 ? (
              lowestNightlyForParty > 0 ? (
                <>
                  {tt("widget.date.fromPrefix")}{" "}
                  <span className="font-semibold text-foreground">
                    {formatMoney(lowestNightlyForParty * nights, currency)}
                  </span>
                  {" "}{(nights === 1 ? tt("widget.date.forNightSuffix") : tt("widget.date.forNightsSuffix")).replace("{n}", String(nights))}
                </>
              ) : null
            ) : (
              lowestNightlyForParty > 0 ? (
                <>
                  {tt("widget.date.fromPrefix")}{" "}
                  <span className="font-semibold text-foreground">
                    {formatMoney(lowestNightlyForParty, currency)}
                  </span>
                  {tt("widget.date.perNightSuffix")}
                </>
              ) : null
            )}
          </div>
        </div>
        <Button
          disabled={!canContinue}
          onClick={() => { analytics.bookingDatesSelected(checkIn ? localISODate(checkIn) : "", checkOut ? localISODate(checkOut) : "", nights); next(); }}
          className="w-full rounded-xl py-3.5 h-auto"
        >
          {canContinue && lowestNightlyForParty > 0 ? tt("widget.date.continueFrom").replace("{total}", formatMoney(lowestNightlyForParty * nights, currency)) : tt("widget.common.continue")}
        </Button>
      </div>
    </div>
  );
}

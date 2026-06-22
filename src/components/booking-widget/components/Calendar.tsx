"use client";

import { useMemo } from "react";
import { Calendar as DSCalendar } from "@/components/ui/calendar";
import type { DateRange } from "react-day-picker";
import { de, enUS, fr, it } from "date-fns/locale";
import { localISODate } from "@/lib/utils/local-date";
import { maxCheckInDate } from "@/lib/booking-window";
import { cn } from "@/lib/utils";
import { t as translate, type Locale } from "@/lib/i18n/translations";
import { useWidgetLocale } from "../use-widget-locale";
import { type BookingCurrency, formatMoney } from "@/lib/currency";

// Maps the widget locale (en/it/de/fr) to the corresponding date-fns
// Locale object react-day-picker expects. Wiring this prop is the single
// biggest fix for audit G1-001: it localizes every weekday header
// ("Sun/Mon/..." → "Dom/Lun/...") and every day-cell aria-label
// ("Sunday, April 26th, 2026" → "domenica 26 aprile 2026") with no other
// code changes. Falls back to en-US for any unrecognized locale.
const LOCALE_MAP = { en: enUS, it, de, fr } as const;

interface CalendarProps {
  checkIn: Date | null;
  checkOut: Date | null;
  onSelectDate: (date: Date) => void;
  /** Dates where every room is booked. Rendered with a strikethrough so
   *  guests can tell "fully booked" from "in the past" at a glance, and
   *  also passed to react-day-picker's `disabled` matcher to block
   *  selection. */
  bookedDates?: Set<string>;
  /** Map of YYYY-MM-DD → lowest per-night quote. Shown under the day
   *  number, Airbnb-style. Missing entries render no price. */
  dayPrices?: Map<string, number>;
  /** Per-property cap on how far ahead `check_in` can be picked. Falls
   *  back to the global ceiling (540 days) when omitted. */
  maxBookingWindowDays?: number;
  /** Property billing currency — used to format per-day price badges. */
  currency?: BookingCurrency;
}

export default function Calendar({
  checkIn,
  checkOut,
  onSelectDate,
  bookedDates,
  dayPrices,
  maxBookingWindowDays,
  currency = "EUR",
}: CalendarProps) {
  // Auto-detects locale via the shared 5-step fallback chain:
  // URL ?lang → localStorage → property default → browser → "en".
  // See use-widget-locale.ts for the rationale.
  const locale: Locale = useWidgetLocale();
  const tt = (key: Parameters<typeof translate>[0]) => translate(key, locale);
  const dfnsLocale = LOCALE_MAP[locale] ?? enUS;
  const today = useMemo(() => new Date(), []);
  const maxDate = useMemo(
    () => maxCheckInDate(today, maxBookingWindowDays),
    [today, maxBookingWindowDays],
  );

  const selected: DateRange | undefined = checkIn
    ? { from: checkIn, to: checkOut ?? undefined }
    : undefined;

  // Disabled matcher: past dates, dates beyond the booking-window cap,
  // and fully booked dates. All three block clicks; the visual difference
  // between past/booked is handled by the custom DayButton below.
  const disabledMatcher = useMemo(() => {
    const matchers: Array<
      { before: Date } | { after: Date } | ((date: Date) => boolean)
    > = [{ before: today }, { after: maxDate }];
    if (bookedDates && bookedDates.size > 0) {
      matchers.push((date: Date) => bookedDates.has(localISODate(date)));
    }
    return matchers;
  }, [today, maxDate, bookedDates]);

  return (
    <DSCalendar
      mode="range"
      locale={dfnsLocale}
      selected={selected}
      onSelect={(range) => {
        if (!range) return;
        if (range.from && !range.to) {
          onSelectDate(range.from);
        }
        if (range.from && range.to) {
          if (checkIn && range.from.getTime() !== checkIn.getTime()) {
            onSelectDate(range.from);
          } else {
            onSelectDate(range.to);
          }
        }
      }}
      disabled={disabledMatcher}
      modifiers={{
        booked: (date: Date) => bookedDates?.has(localISODate(date)) ?? false,
      }}
      className="w-full"
      classNames={{
        month_grid: "w-full",
        // Show the formatted month/year label between the chevrons.
        // The DS keeps it hidden by default because the manager-side
        // DatePickers use captionLayout="dropdown" — there the same class
        // names a label INSIDE the <select> pill (would duplicate text).
        // The widget calendar uses the default label layout, so unhiding
        // here is safe and lets guests see which month they're navigating.
        caption_label: "text-sm font-medium",
        week: "flex w-full justify-between pt-2",
        weekdays: "flex w-full justify-between",
        weekday: "text-muted-foreground w-10 font-normal text-xs text-center",
        day: "relative p-0 text-center text-sm focus-within:relative focus-within:z-20 [&:has([aria-selected])]:bg-accent first:[&:has([aria-selected])]:rounded-l-lg last:[&:has([aria-selected])]:rounded-r-lg",
        // Bumped from h-10 to h-12 so day-number + price stack legibly.
        day_button:
          "inline-flex flex-col items-center justify-center h-12 w-10 p-0 font-normal rounded-lg transition-colors leading-tight hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring aria-selected:opacity-100",
      }}
      components={{
        DayButton: ({ day, modifiers, className, ...props }) => {
          const dateStr = localISODate(day.date);
          const price = dayPrices?.get(dateStr);
          const isBooked = modifiers.booked === true;
          const isPast = modifiers.disabled === true && !isBooked;
          const isOutside = modifiers.outside === true;
          // Hide price on selected/range cells — the bottom bar already
          // shows the total, and the inverted color makes a tiny price
          // hard to read. Same for outside-month and disabled.
          const showPrice =
            price != null &&
            !isBooked &&
            !isPast &&
            !isOutside &&
            !modifiers.selected &&
            !modifiers.range_middle &&
            !modifiers.range_start &&
            !modifiers.range_end;
          return (
            <button
              {...props}
              className={cn(
                className,
                isBooked && "line-through text-muted-foreground",
              )}
              aria-label={
                isBooked
                  ? `${props["aria-label"] ?? day.date.toDateString()} — ${tt("widget.common.fullyBooked")}`
                  : props["aria-label"]
              }
              title={isBooked ? tt("widget.common.fullyBooked") : undefined}
            >
              <span className="text-sm">{day.date.getDate()}</span>
              {showPrice && (
                <span className="text-xs text-muted-foreground">{formatMoney(price, currency)}</span>
              )}
            </button>
          );
        },
      }}
    />
  );
}

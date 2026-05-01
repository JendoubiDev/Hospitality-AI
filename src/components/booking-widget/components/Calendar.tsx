"use client";

import { useMemo } from "react";
import { Calendar as DSCalendar } from "@/components/ui/calendar";
import type { DateRange } from "react-day-picker";
import { localISODate } from "@/lib/utils/local-date";

interface CalendarProps {
  checkIn: Date | null;
  checkOut: Date | null;
  onSelectDate: (date: Date) => void;
  disabledDates?: Set<string>;
}

export default function Calendar({ checkIn, checkOut, onSelectDate, disabledDates }: CalendarProps) {
  const today = useMemo(() => new Date(), []);

  const selected: DateRange | undefined =
    checkIn
      ? { from: checkIn, to: checkOut ?? undefined }
      : undefined;

  // Build disabled matcher: past dates + fully booked dates
  const disabledMatcher = useMemo(() => {
    const matchers: Array<{ before: Date } | ((date: Date) => boolean)> = [
      { before: today },
    ];

    if (disabledDates && disabledDates.size > 0) {
      matchers.push((date: Date) => {
        // Local date string — must match the keys in disabledDates which
        // come from server (already YYYY-MM-DD). UTC conversion would
        // shift dates by one day for east-of-UTC users (#112).
        const dateStr = localISODate(date);
        return disabledDates.has(dateStr);
      });
    }

    return matchers;
  }, [today, disabledDates]);

  return (
    <DSCalendar
      mode="range"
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
      className="w-full"
      classNames={{
        month_grid: "w-full",
        week: "flex w-full justify-between pt-2",
        weekdays: "flex w-full justify-between",
        weekday: "text-muted-foreground w-10 font-normal text-xs text-center",
        day: "relative p-0 text-center text-sm focus-within:relative focus-within:z-20 [&:has([aria-selected])]:bg-accent first:[&:has([aria-selected])]:rounded-l-lg last:[&:has([aria-selected])]:rounded-r-lg",
        day_button: "inline-flex items-center justify-center h-10 w-10 p-0 font-normal rounded-lg transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring aria-selected:opacity-100",
      }}
    />
  );
}

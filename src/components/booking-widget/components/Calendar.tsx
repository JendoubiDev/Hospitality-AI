"use client";

import { useMemo } from "react";
import { Calendar as DSCalendar } from "@/components/ui/calendar";
import type { DateRange } from "react-day-picker";

interface CalendarProps {
  checkIn: Date | null;
  checkOut: Date | null;
  onSelectDate: (date: Date) => void;
}

export default function Calendar({ checkIn, checkOut, onSelectDate }: CalendarProps) {
  const today = useMemo(() => new Date(), []);

  const selected: DateRange | undefined =
    checkIn
      ? { from: checkIn, to: checkOut ?? undefined }
      : undefined;

  return (
    <DSCalendar
      mode="range"
      selected={selected}
      onSelect={(range) => {
        if (!range) return;
        // When user picks a new "from" date (range resets)
        if (range.from && !range.to) {
          onSelectDate(range.from);
        }
        // When user picks the "to" date
        if (range.from && range.to) {
          // If "from" changed, treat as new start
          if (checkIn && range.from.getTime() !== checkIn.getTime()) {
            onSelectDate(range.from);
          } else {
            onSelectDate(range.to);
          }
        }
      }}
      disabled={{ before: today }}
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

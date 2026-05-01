"use client";

import { useCallback } from "react";
import { useBookingStore } from "../store";
import Calendar from "../components/Calendar";
import { useWidgetData } from "../WidgetDataProvider";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { analytics } from "@/lib/analytics/events";
import { localISODate } from "@/lib/utils/local-date";

function formatDate(d: Date | null): string {
  if (!d) return "Select date";
  return d.toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

export default function DateStep() {
  const { checkIn, checkOut, setCheckIn, setCheckOut, nights, next } =
    useBookingStore();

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

  const { lowestPrice, unavailableDates } = useWidgetData();
  const canContinue = checkIn && checkOut && nights > 0;

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 overflow-y-auto px-6 pt-4 pb-4">
        <h2 className="text-xl font-bold text-foreground mb-1">
          Select your dates
        </h2>
        <p className="text-base text-muted-foreground mb-5">
          Tap a date for check-in, then tap another for check-out.
        </p>

        {/* Date pills */}
        <div className="flex gap-3 mb-5">
          <Card className="flex-1">
            <CardContent className="p-3">
              <div className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-0.5">
                Check-in
              </div>
              <div className={cn("text-sm font-semibold", checkIn ? "text-foreground" : "text-muted-foreground")}>
                {formatDate(checkIn)}
              </div>
            </CardContent>
          </Card>
          <Card className="flex-1">
            <CardContent className="p-3">
              <div className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-0.5">
                Check-out
              </div>
              <div className={cn("text-sm font-semibold", checkOut ? "text-foreground" : "text-muted-foreground")}>
                {formatDate(checkOut)}
              </div>
            </CardContent>
          </Card>
        </div>

        <Calendar
          checkIn={checkIn}
          checkOut={checkOut}
          onSelectDate={handleSelect}
          disabledDates={unavailableDates}
        />
      </div>

      {/* Bottom bar */}
      <div className="border-t border-border px-6 py-4 bg-card">
        <div className="flex items-center justify-between mb-3">
          <div>
            {nights > 0 ? (
              <span className="text-sm font-semibold text-foreground">
                {nights} night{nights !== 1 ? "s" : ""}
              </span>
            ) : (
              <span className="text-sm text-muted-foreground">
                Select dates
              </span>
            )}
          </div>
          <div className="text-sm text-muted-foreground">
            From{" "}
            <span className="font-semibold text-foreground">
              &euro;{lowestPrice}
            </span>
            /night
          </div>
        </div>
        <Button
          disabled={!canContinue}
          onClick={() => { analytics.bookingDatesSelected(checkIn ? localISODate(checkIn) : "", checkOut ? localISODate(checkOut) : "", nights); next(); }}
          className="w-full rounded-xl py-3.5 h-auto"
        >
          {canContinue ? `Continue · From €${lowestPrice}/night` : "Continue"}
        </Button>
      </div>
    </div>
  );
}

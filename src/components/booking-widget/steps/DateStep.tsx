"use client";

import { useCallback } from "react";
import { useBookingStore } from "../store";
import Calendar from "../components/Calendar";
import { ROOMS } from "../data";

function formatDate(d: Date | null): string {
  if (!d) return "---";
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
        // Start new selection
        setCheckIn(date);
        setCheckOut(null);
      } else {
        // Second tap
        if (date > checkIn) {
          setCheckOut(date);
        } else {
          // If before check-in, restart
          setCheckIn(date);
          setCheckOut(null);
        }
      }
    },
    [checkIn, checkOut, setCheckIn, setCheckOut]
  );

  const lowestPrice = Math.min(...ROOMS.map((r) => r.pricePerNight));
  const canContinue = checkIn && checkOut && nights > 0;

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 overflow-y-auto px-6 pt-4 pb-4">
        <h2 className="text-xl font-bold text-foreground mb-1">
          Select your dates
        </h2>
        <p className="text-sm text-muted-foreground mb-5">
          Tap a date for check-in, then tap another for check-out.
        </p>

        {/* Date pills */}
        <div className="flex gap-3 mb-5">
          <div className="flex-1 rounded-xl border border-border bg-card p-3">
            <div className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground mb-0.5">
              Check-in
            </div>
            <div className="text-sm font-semibold text-foreground">
              {formatDate(checkIn)}
            </div>
          </div>
          <div className="flex-1 rounded-xl border border-border bg-card p-3">
            <div className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground mb-0.5">
              Check-out
            </div>
            <div className="text-sm font-semibold text-foreground">
              {formatDate(checkOut)}
            </div>
          </div>
        </div>

        <Calendar
          checkIn={checkIn}
          checkOut={checkOut}
          onSelectDate={handleSelect}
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
        <button
          type="button"
          disabled={!canContinue}
          onClick={next}
          className="w-full rounded-xl bg-primary py-3.5 text-sm font-semibold text-primary-foreground disabled:opacity-40 disabled:cursor-not-allowed hover:opacity-90 transition-opacity"
        >
          Continue
        </button>
      </div>
    </div>
  );
}

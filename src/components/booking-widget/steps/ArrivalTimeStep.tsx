"use client";

import { useEffect } from "react";
import { useBookingStore } from "../store";
import { useWidgetData } from "../WidgetDataProvider";
import { Button } from "@/components/ui/button";
import { computeLateCheckinFee } from "@/lib/types/late-checkin";
import { AlertTriangle, Clock } from "lucide-react";
import { useI18n } from "@/lib/i18n/context";

/** Generate 30-minute time slots from startTime (inclusive) through "23:30" (inclusive). */
function generateSlots(startTime: string): string[] {
  const slots: string[] = [];
  const [startH, startM] = startTime.split(":").map(Number);
  for (let h = startH; h < 24; h++) {
    const minutes = h === startH && startM > 0 ? [30] : [0, 30];
    for (const m of minutes) {
      if (h === startH && startM > 0 && m < startM) continue;
      slots.push(`${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`);
    }
  }
  return slots;
}

export default function ArrivalTimeStep() {
  const { t } = useI18n();
  const {
    expectedArrivalTime,
    setExpectedArrivalTime,
    setLateCheckinFee,
    lateCheckinFee,
    next,
    hasLateCheckinTiers,
    setHasLateCheckinTiers,
  } = useBookingStore();

  const { lateCheckinTiers } = useWidgetData();

  // Sync tiers into the store so next()/back() can skip this step correctly.
  useEffect(() => {
    const hasTiers = Array.isArray(lateCheckinTiers) && lateCheckinTiers.length > 0;
    setHasLateCheckinTiers(hasTiers);
    if (!hasTiers) {
      // No tiers — auto-advance. The store's next() will skip this step for
      // future navigation; here we ensure the widget never stops on it.
      next();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lateCheckinTiers]);

  if (!lateCheckinTiers || lateCheckinTiers.length === 0) {
    // Render nothing — useEffect above calls next() immediately.
    return null;
  }

  // Determine the earliest slot: use the first tier's "from" as the start of the late window.
  // We show all slots from property check-in time; slots before the first tier have no fee.
  // For simplicity, start from midnight if no info available, or from the first tier start.
  const earliestTierStart = lateCheckinTiers[0].from;
  const lastTierEnd = lateCheckinTiers[lateCheckinTiers.length - 1].to;
  const slots = generateSlots("00:00");

  const handleSelect = (time: string) => {
    setExpectedArrivalTime(time);
    const fee = computeLateCheckinFee(lateCheckinTiers, time);
    setLateCheckinFee(fee ?? 0);
  };

  const isAfterLastTier = (time: string) => time >= lastTierEnd;
  const isContactHost = expectedArrivalTime ? isAfterLastTier(expectedArrivalTime) : false;
  const canContinue = expectedArrivalTime !== null && !isContactHost;

  const getFeeForSlot = (time: string): number | null => {
    return computeLateCheckinFee(lateCheckinTiers, time);
  };

  const getSlotLabel = (time: string): string => {
    if (isAfterLastTier(time)) return time;
    const fee = getFeeForSlot(time);
    if (fee === null || fee === 0) return time;
    return `${time} — +€${fee}`;
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 overflow-y-auto px-6 pt-4 pb-4">
        <div className="flex items-center gap-2 mb-1">
          <Clock size={20} className="text-primary shrink-0" />
          <h2 className="text-xl font-bold text-foreground">
            {t("widget.arrivalTime.title")}
          </h2>
        </div>
        <p className="text-sm text-muted-foreground mb-5">
          {t("widget.arrivalTime.noFee")}
        </p>

        <div className="grid grid-cols-2 gap-2">
          {slots.map((slot) => {
            const fee = getFeeForSlot(slot);
            const afterLast = isAfterLastTier(slot);
            const isSelected = expectedArrivalTime === slot;

            let badgeText: string | null = null;
            if (afterLast) {
              badgeText = "!";
            } else if (fee !== null && fee > 0) {
              badgeText = `+€${fee}`;
            }

            return (
              <button
                key={slot}
                type="button"
                onClick={() => handleSelect(slot)}
                className={[
                  "rounded-xl border px-3 py-2.5 text-left transition-all",
                  isSelected
                    ? afterLast
                      ? "border-destructive bg-destructive/10 text-foreground"
                      : "border-primary bg-primary/5 text-foreground"
                    : "border-border text-muted-foreground hover:border-foreground/30",
                ].join(" ")}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-sm font-medium tabular-nums">{slot}</span>
                  {badgeText && (
                    <span
                      className={[
                        "text-xs font-semibold px-1.5 py-0.5 rounded-full",
                        afterLast
                          ? "bg-destructive/10 text-destructive"
                          : "bg-amber-500/10 text-amber-700",
                      ].join(" ")}
                    >
                      {badgeText}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* Fee / contact-host feedback */}
        {expectedArrivalTime && (
          <div className="mt-4">
            {isContactHost ? (
              <div className="flex items-start gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4">
                <AlertTriangle size={18} className="text-destructive shrink-0 mt-0.5" />
                <p className="text-sm text-destructive">
                  {t("widget.arrivalTime.contactHost")}
                </p>
              </div>
            ) : lateCheckinFee > 0 ? (
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4">
                <p className="text-sm font-medium text-amber-700">
                  {t("widget.arrivalTime.fee").replace("{fee}", String(lateCheckinFee))}
                </p>
              </div>
            ) : (
              <div className="rounded-xl border border-border bg-muted/30 p-4">
                <p className="text-sm text-muted-foreground">
                  {t("widget.arrivalTime.noFee")}
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Bottom bar */}
      <div className="border-t border-border px-6 py-4 bg-card">
        <Button
          onClick={next}
          disabled={!canContinue}
          className="w-full rounded-xl py-3.5 h-auto"
        >
          Continue
        </Button>
      </div>
    </div>
  );
}

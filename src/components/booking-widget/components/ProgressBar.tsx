"use client";

import { useBookingStore, type Step } from "../store";
import { useWidgetData } from "../WidgetDataProvider";
import { cn } from "@/lib/utils";

const BASE_STEPS: { key: Step; label: string }[] = [
  { key: "dates", label: "Dates" },
  { key: "rooms", label: "Room" },
  { key: "extras", label: "Extras" },
  { key: "guest-info", label: "Details" },
  { key: "review", label: "Review" },
];

const STEPS_WITH_ARRIVAL: { key: Step; label: string }[] = [
  { key: "dates", label: "Dates" },
  { key: "rooms", label: "Room" },
  { key: "extras", label: "Extras" },
  { key: "arrival-time", label: "Arrival" },
  { key: "guest-info", label: "Details" },
  { key: "review", label: "Review" },
];

export default function ProgressBar() {
  const step = useBookingStore((s) => s.step);
  const hasLateCheckinTiers = useBookingStore((s) => s.hasLateCheckinTiers);
  const adults = useBookingStore((s) => s.adults);
  const children = useBookingStore((s) => s.children);
  const { rooms } = useWidgetData();
  if (step === "confirmation") return null;

  // Pick the right step list based on late check-in tiers, then filter out
  // the room picker for single-room properties that auto-skip it, and
  // the guest-list step for single-person stays (booker only — captured
  // in guest-info already).
  const allSteps = hasLateCheckinTiers ? STEPS_WITH_ARRIVAL : BASE_STEPS;
  const partySize = adults + children;
  const withGuestList: typeof allSteps =
    partySize > 1
      ? [
          ...allSteps.slice(0, -1),
          { key: "guest-list" as Step, label: "Guests" },
          allSteps[allSteps.length - 1],
        ]
      : allSteps;
  const STEPS = rooms.length === 1
    ? withGuestList.filter((s) => s.key !== "rooms")
    : withGuestList;

  const currentIdx = STEPS.findIndex((s) => s.key === step);
  const safeIdx = currentIdx < 0 ? 0 : currentIdx;

  return (
    <div className="px-6 pt-3 pb-2 shrink-0">
      {/* Step counter */}
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs font-semibold text-primary">
          Step {safeIdx + 1} of {STEPS.length}
        </span>
        <span className="text-xs font-medium text-muted-foreground">
          {STEPS[safeIdx]?.label}
        </span>
      </div>

      {/* Segmented progress bar */}
      <div className="flex gap-1.5">
        {STEPS.map((s, i) => (
          <div key={s.key} className="flex-1 h-1.5 rounded-full overflow-hidden bg-muted">
            <div
              className={cn(
                "h-full rounded-full transition-all duration-500 ease-out",
                i < safeIdx ? "bg-primary w-full" :
                i === safeIdx ? "bg-primary animate-[progress-fill_0.4s_ease-out_forwards]" :
                "w-0"
              )}
              style={i === safeIdx ? { width: "100%" } : undefined}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

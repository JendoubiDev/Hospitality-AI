"use client";

import { useBookingStore, type Step } from "../store";
import { cn } from "@/lib/utils";

const STEPS: { key: Step; label: string }[] = [
  { key: "dates", label: "Dates" },
  { key: "rooms", label: "Room" },
  { key: "extras", label: "Extras" },
  { key: "guest-info", label: "Details" },
  { key: "review", label: "Review" },
];

export default function ProgressBar() {
  const step = useBookingStore((s) => s.step);
  if (step === "confirmation") return null;

  const currentIdx = STEPS.findIndex((s) => s.key === step);
  const progress = ((currentIdx + 1) / STEPS.length) * 100;

  return (
    <div className="px-6 pt-3 pb-2 shrink-0">
      {/* Step counter */}
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs font-semibold text-primary">
          Step {currentIdx + 1} of {STEPS.length}
        </span>
        <span className="text-xs font-medium text-muted-foreground">
          {STEPS[currentIdx]?.label}
        </span>
      </div>

      {/* Segmented progress bar */}
      <div className="flex gap-1.5">
        {STEPS.map((s, i) => (
          <div key={s.key} className="flex-1 h-1.5 rounded-full overflow-hidden bg-muted">
            <div
              className={cn(
                "h-full rounded-full transition-all duration-500 ease-out",
                i < currentIdx ? "bg-primary w-full" :
                i === currentIdx ? "bg-primary animate-[progress-fill_0.4s_ease-out_forwards]" :
                "w-0"
              )}
              style={i === currentIdx ? { width: "100%" } : undefined}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

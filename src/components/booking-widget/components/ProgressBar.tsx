"use client";

import { useBookingStore, type Step } from "../store";

const STEPS: { key: Step; label: string }[] = [
  { key: "dates", label: "Dates" },
  { key: "rooms", label: "Room" },
  { key: "extras", label: "Extras" },
  { key: "guest-info", label: "Info" },
  { key: "review", label: "Review" },
];

export default function ProgressBar() {
  const step = useBookingStore((s) => s.step);
  if (step === "confirmation") return null;

  const currentIdx = STEPS.findIndex((s) => s.key === step);
  const progress = ((currentIdx + 1) / STEPS.length) * 100;

  return (
    <div className="px-6 pt-2 pb-1">
      <div className="h-1 w-full rounded-full bg-muted overflow-hidden">
        <div
          className="h-full rounded-full bg-primary transition-all duration-300 ease-out"
          style={{ width: `${progress}%` }}
        />
      </div>
      <div className="flex justify-between mt-1.5">
        {STEPS.map((s, i) => (
          <span
            key={s.key}
            className={`text-[10px] font-medium uppercase tracking-wider transition-colors ${
              i <= currentIdx ? "text-primary" : "text-muted-foreground"
            }`}
          >
            {s.label}
          </span>
        ))}
      </div>
    </div>
  );
}

"use client";

import { Button } from "@/components/ui/button";
import { Minus, Plus } from "lucide-react";

interface CounterRowProps {
  label: string;
  hint?: string;
  value: number;
  onChange: (n: number) => void;
  min: number;
  max: number;
}

function CounterRow({ label, hint, value, onChange, min, max }: CounterRowProps) {
  return (
    <div className="flex items-center justify-between py-3">
      <div>
        <div className="text-base font-medium text-foreground">{label}</div>
        {hint && <div className="text-xs text-muted-foreground mt-0.5">{hint}</div>}
      </div>
      <div className="flex items-center gap-3">
        <Button
          variant="outline"
          size="icon"
          className="h-9 w-9"
          disabled={value <= min}
          onClick={() => onChange(value - 1)}
          aria-label={`Decrease ${label}`}
        >
          <Minus size={14} />
        </Button>
        <span className="min-w-[24px] text-center text-base font-semibold text-foreground tabular-nums">
          {value}
        </span>
        <Button
          variant="outline"
          size="icon"
          className="h-9 w-9"
          disabled={value >= max}
          onClick={() => onChange(value + 1)}
          aria-label={`Increase ${label}`}
        >
          <Plus size={14} />
        </Button>
      </div>
    </div>
  );
}

interface GuestCountProps {
  adults: number;
  childrenCount: number;
  onAdults: (n: number) => void;
  onChildren: (n: number) => void;
  /** Optional max-guest cap from the selected room. When set, both
      counters disable on +/- past the limit. */
  maxGuests?: number;
  labels: {
    title: string;
    adults: string;
    children: string;
    adultsHint?: string;
    childrenHint?: string;
    maxGuestsLabel?: string;
  };
}

export default function GuestCount({
  adults,
  childrenCount,
  onAdults,
  onChildren,
  maxGuests,
  labels,
}: GuestCountProps) {
  const total = adults + childrenCount;
  const adultsMax = maxGuests ? Math.max(1, maxGuests - childrenCount) : 20;
  const childrenMax = maxGuests ? Math.max(0, maxGuests - adults) : 20;

  return (
    <div>
      <h3 className="text-sm font-semibold text-foreground mb-2">{labels.title}</h3>
      <div className="rounded-xl border border-border bg-card divide-y divide-border px-4">
        <CounterRow
          label={labels.adults}
          hint={labels.adultsHint}
          value={adults}
          onChange={onAdults}
          min={1}
          max={adultsMax}
        />
        <CounterRow
          label={labels.children}
          hint={labels.childrenHint}
          value={childrenCount}
          onChange={onChildren}
          min={0}
          max={childrenMax}
        />
      </div>
      {maxGuests && total >= maxGuests && labels.maxGuestsLabel && (
        <p className="text-xs text-muted-foreground mt-2">{labels.maxGuestsLabel}</p>
      )}
    </div>
  );
}

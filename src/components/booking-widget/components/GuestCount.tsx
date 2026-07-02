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
  /** Fully-localized aria-labels for the -/+ buttons. Pre-fix this was
   *  computed inline as `Decrease ${label}` which concatenated an English
   *  verb with a locale-correct noun ("Decrease Adulti") — mixed-language
   *  for screen-reader users (audit G1-001). Callers now pass complete
   *  localized strings. */
  decreaseLabel: string;
  increaseLabel: string;
}

function CounterRow({
  label,
  hint,
  value,
  onChange,
  min,
  max,
  decreaseLabel,
  increaseLabel,
}: CounterRowProps) {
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
          aria-label={decreaseLabel}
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
          aria-label={increaseLabel}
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
  /** When set, an extra sub-counter appears asking how many of the
      booked children are below this age threshold (those are free per
      the room's pricing policy). Tracked separately on the booking so
      ReviewStep can show "X children free under {age}y". */
  childFreeUnderAge?: number | null;
  childrenUnderAgeCount?: number;
  onChildrenUnderAgeCount?: (n: number) => void;
  labels: {
    title: string;
    adults: string;
    children: string;
    adultsHint?: string;
    childrenHint?: string;
    maxGuestsLabel?: string;
    childrenUnderAge?: string;       // "Of which under {age} years (free)"
    childrenUnderAgeHint?: string;   // small caption underneath
    /** Pre-localized aria-labels for each counter's +/- buttons. Required
     *  to keep screen-reader announcements in the active locale (audit
     *  G1-001 caught "Decrease Adulti" — EN verb + IT noun). */
    decreaseAdults: string;
    increaseAdults: string;
    decreaseChildren: string;
    increaseChildren: string;
    decreaseChildrenUnderAge?: string;
    increaseChildrenUnderAge?: string;
  };
}

export default function GuestCount({
  adults,
  childrenCount,
  onAdults,
  onChildren,
  maxGuests,
  childFreeUnderAge,
  childrenUnderAgeCount = 0,
  onChildrenUnderAgeCount,
  labels,
}: GuestCountProps) {
  const total = adults + childrenCount;
  const adultsMax = maxGuests ? Math.max(1, maxGuests - childrenCount) : 20;
  const childrenMax = maxGuests ? Math.max(0, maxGuests - adults) : 20;
  const showFreeChildrenSubCounter =
    typeof childFreeUnderAge === "number" &&
    childFreeUnderAge > 0 &&
    childrenCount > 0 &&
    typeof onChildrenUnderAgeCount === "function";

  return (
    <div>
      <h3 className="text-sm font-semibold text-foreground mb-2">{labels.title}</h3>
      <div className="rounded-xl border border-border bg-card divide-y divide-border px-4">
        <CounterRow
          label={labels.adults}
          hint={labels.adultsHint}
          value={adults}
          onChange={onAdults}
          min={0}
          max={adultsMax}
          decreaseLabel={labels.decreaseAdults}
          increaseLabel={labels.increaseAdults}
        />
        <CounterRow
          label={labels.children}
          hint={labels.childrenHint}
          value={childrenCount}
          onChange={onChildren}
          min={0}
          max={childrenMax}
          decreaseLabel={labels.decreaseChildren}
          increaseLabel={labels.increaseChildren}
        />
        {showFreeChildrenSubCounter && (
          <CounterRow
            label={(labels.childrenUnderAge ?? "Of which under {age} years (free)").replace(
              "{age}",
              String(childFreeUnderAge)
            )}
            hint={labels.childrenUnderAgeHint}
            value={childrenUnderAgeCount}
            onChange={onChildrenUnderAgeCount!}
            min={0}
            max={childrenCount}
            decreaseLabel={labels.decreaseChildrenUnderAge ?? labels.decreaseChildren}
            increaseLabel={labels.increaseChildrenUnderAge ?? labels.increaseChildren}
          />
        )}
      </div>
      {maxGuests && total >= maxGuests && labels.maxGuestsLabel && (
        <p className="text-xs text-muted-foreground mt-2">{labels.maxGuestsLabel}</p>
      )}
    </div>
  );
}

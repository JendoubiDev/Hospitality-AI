"use client";

import { useBookingStore, type Step } from "../store";
import { useWidgetData } from "../WidgetDataProvider";
import { cn } from "@/lib/utils";
import { t as translate, type Locale, type TranslationKey } from "@/lib/i18n/translations";
import { useWidgetLocale } from "../use-widget-locale";
import { deriveUnitTerm, getUnitForms, unitParams } from "@/lib/i18n/unit-lexicon";
import type { PropertyType } from "@/lib/supabase/types";

// Step → translation-key map. The progress bar previously held English
// labels inline; routing them through the widget i18n layer closes part
// of audit G1-001 ("Step 1 of 6" / "Dates" / "Room" rendered in EN even
// when the rest of the widget was in IT).
const STEP_LABEL_KEY: Record<Step, TranslationKey> = {
  dates: "widget.progress.step.dates",
  rooms: "widget.progress.step.rooms",
  extras: "widget.progress.step.extras",
  "arrival-time": "widget.progress.step.arrivalTime",
  "guest-info": "widget.progress.step.guestInfo",
  "guest-list": "widget.progress.step.guestList",
  review: "widget.progress.step.review",
  confirmation: "widget.progress.step.review",
};

const BASE_STEPS: { key: Step }[] = [
  { key: "dates" },
  { key: "rooms" },
  { key: "extras" },
  { key: "guest-info" },
  { key: "review" },
];

const STEPS_WITH_ARRIVAL: { key: Step }[] = [
  { key: "dates" },
  { key: "rooms" },
  { key: "extras" },
  { key: "arrival-time" },
  { key: "guest-info" },
  { key: "review" },
];

export default function ProgressBar() {
  const step = useBookingStore((s) => s.step);
  const hasLateCheckinTiers = useBookingStore((s) => s.hasLateCheckinTiers);
  const adults = useBookingStore((s) => s.adults);
  const children = useBookingStore((s) => s.children);
  const { rooms, extras } = useWidgetData();

  const { propertyType } = useWidgetData();
  const locale: Locale = useWidgetLocale();
  const unitForms = getUnitForms(
    deriveUnitTerm([{
      propertyType: (propertyType as PropertyType | null) ?? null,
      unitKinds: {
        room: rooms.filter((r) => r.unit_kind !== "unit").length,
        unit: rooms.filter((r) => r.unit_kind === "unit").length,
      },
    }]),
    locale
  );
  const up = unitParams(unitForms);
  const tt = (key: TranslationKey) => translate(key, locale, up);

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
          { key: "guest-list" as Step },
          allSteps[allSteps.length - 1],
        ]
      : allSteps;
  const withoutExtras = extras.length === 0
    ? withGuestList.filter((s) => s.key !== "extras")
    : withGuestList;
  const STEPS = rooms.length === 1
    ? withoutExtras.filter((s) => s.key !== "rooms")
    : withoutExtras;

  const currentIdx = STEPS.findIndex((s) => s.key === step);
  const safeIdx = currentIdx < 0 ? 0 : currentIdx;

  return (
    <div className="px-6 pt-3 pb-2 shrink-0">
      {/* Step counter */}
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs font-semibold text-primary">
          {tt("widget.progress.stepIndicator")
            .replace("{current}", String(safeIdx + 1))
            .replace("{total}", String(STEPS.length))}
        </span>
        <span className="text-xs font-medium text-muted-foreground">
          {STEPS[safeIdx] ? tt(STEP_LABEL_KEY[STEPS[safeIdx].key]) : ""}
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

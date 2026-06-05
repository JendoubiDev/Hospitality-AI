"use client";

import type { PropertyType, UnitKind } from "@/lib/supabase/types";
import { useI18n } from "@/lib/i18n/context";
import type { TranslationKey } from "@/lib/i18n/translations";
import { cn } from "@/lib/utils";

type Category = {
  type: PropertyType;
  labelKey: TranslationKey;
  icon: string;
  descriptionKey: TranslationKey;
};

const CATEGORIES: Category[] = [
  { type: "bnb",            labelKey: "setup.types.bnb.label",            icon: "🍃", descriptionKey: "setup.types.bnb.description" },
  { type: "boutique_hotel", labelKey: "setup.types.boutique_hotel.label", icon: "🏨", descriptionKey: "setup.types.boutique_hotel.description" },
  { type: "apartment",      labelKey: "setup.types.apartment.label",      icon: "🏡", descriptionKey: "setup.types.apartment.description" },
  { type: "villa",          labelKey: "setup.types.villa.label",          icon: "🏖", descriptionKey: "setup.types.villa.description" },
  { type: "farm_stay",      labelKey: "setup.types.farm_stay.label",      icon: "🌾", descriptionKey: "setup.types.farm_stay.description" },
  { type: "other",          labelKey: "setup.types.other.label",          icon: "✨", descriptionKey: "setup.types.other.description" },
];

// Default kind for NEW units of a property of this type. Each unit can
// override in its own form — that's what enables mixed inventory.
export const DEFAULT_UNIT_KIND: Record<PropertyType, UnitKind> = {
  bnb: "room",
  boutique_hotel: "room",
  farm_stay: "room",
  apartment: "unit",
  villa: "unit",
  other: "unit",
};

interface Props {
  selectedType: PropertyType | null;
  onChange: (type: PropertyType) => void;
}

export default function PropertyTypePicker({ selectedType, onChange }: Props) {
  const { t } = useI18n();
  return (
    <div className="grid grid-cols-2 gap-3">
      {CATEGORIES.map((cat) => {
        const isSelected = selectedType === cat.type;
        return (
          <button
            key={cat.type}
            type="button"
            onClick={() => onChange(cat.type)}
            className={cn(
              "flex flex-col items-start gap-2 rounded-xl border-2 p-4 text-left transition-all min-h-[112px]",
              isSelected
                ? "border-primary bg-primary/5"
                : "border-border bg-background hover:border-primary/30"
            )}
          >
            <span className="text-2xl" aria-hidden>{cat.icon}</span>
            <div className="space-y-0.5">
              <div className="font-semibold text-sm text-foreground">{t(cat.labelKey)}</div>
              <div className="text-xs text-muted-foreground leading-snug">{t(cat.descriptionKey)}</div>
            </div>
          </button>
        );
      })}
    </div>
  );
}

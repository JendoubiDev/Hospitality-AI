"use client";

import type { PropertyType, BookingModel } from "@/lib/supabase/types";
import { useI18n } from "@/lib/i18n/context";
import type { TranslationKey } from "@/lib/i18n/translations";
import { cn } from "@/lib/utils";

type Category = {
  type: PropertyType;
  labelKey: TranslationKey;
  icon: string;
  descriptionKey: TranslationKey;
  defaultModel: BookingModel;
  modelFlexible: boolean;
};

const CATEGORIES: Category[] = [
  { type: "bnb",            labelKey: "setup.types.bnb.label",            icon: "🍃", descriptionKey: "setup.types.bnb.description",            defaultModel: "room_by_room", modelFlexible: false },
  { type: "boutique_hotel", labelKey: "setup.types.boutique_hotel.label", icon: "🏨", descriptionKey: "setup.types.boutique_hotel.description", defaultModel: "room_by_room", modelFlexible: false },
  { type: "apartment",      labelKey: "setup.types.apartment.label",      icon: "🏡", descriptionKey: "setup.types.apartment.description",      defaultModel: "entire_unit",  modelFlexible: false },
  { type: "villa",          labelKey: "setup.types.villa.label",          icon: "🏖", descriptionKey: "setup.types.villa.description",          defaultModel: "entire_unit",  modelFlexible: true  },
  { type: "farm_stay",      labelKey: "setup.types.farm_stay.label",      icon: "🌾", descriptionKey: "setup.types.farm_stay.description",      defaultModel: "room_by_room", modelFlexible: false },
  { type: "other",          labelKey: "setup.types.other.label",          icon: "✨", descriptionKey: "setup.types.other.description",          defaultModel: "entire_unit",  modelFlexible: true  },
];

interface Props {
  selectedType: PropertyType | null;
  selectedModel: BookingModel | null;
  onChange: (type: PropertyType, model: BookingModel) => void;
}

export default function PropertyTypePicker({ selectedType, selectedModel, onChange }: Props) {
  const { t } = useI18n();
  const selectedCategory = CATEGORIES.find((c) => c.type === selectedType);
  const showModelSubquestion = selectedCategory?.modelFlexible ?? false;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3">
        {CATEGORIES.map((cat) => {
          const isSelected = selectedType === cat.type;
          return (
            <button
              key={cat.type}
              type="button"
              onClick={() => onChange(cat.type, cat.defaultModel)}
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

      {showModelSubquestion && selectedType && (
        <div className="rounded-xl border border-border p-4 space-y-3">
          <div className="text-sm font-medium text-foreground">
            {t("setup.bookingModel.question")}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onChange(selectedType, "entire_unit")}
              className={cn(
                "rounded-lg border-2 p-3 text-left text-sm transition-all",
                selectedModel === "entire_unit"
                  ? "border-primary bg-primary/5"
                  : "border-border hover:border-primary/30"
              )}
            >
              <div className="font-medium text-foreground">{t("setup.bookingModel.entire")}</div>
              <div className="text-xs text-muted-foreground mt-0.5">{t("setup.bookingModel.entireHint")}</div>
            </button>
            <button
              type="button"
              onClick={() => onChange(selectedType, "room_by_room")}
              className={cn(
                "rounded-lg border-2 p-3 text-left text-sm transition-all",
                selectedModel === "room_by_room"
                  ? "border-primary bg-primary/5"
                  : "border-border hover:border-primary/30"
              )}
            >
              <div className="font-medium text-foreground">{t("setup.bookingModel.rooms")}</div>
              <div className="text-xs text-muted-foreground mt-0.5">{t("setup.bookingModel.roomsHint")}</div>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

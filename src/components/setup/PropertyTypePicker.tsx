"use client";

import type { PropertyType, BookingModel } from "@/lib/supabase/types";
import { cn } from "@/lib/utils";

type Category = {
  type: PropertyType;
  label: string;
  icon: string;
  description: string;
  defaultModel: BookingModel;
  modelFlexible: boolean;
};

const CATEGORIES: Category[] = [
  { type: "bnb",            label: "Bed & Breakfast",  icon: "🍃", description: "Rooms with breakfast service",  defaultModel: "room_by_room", modelFlexible: false },
  { type: "boutique_hotel", label: "Boutique hotel",   icon: "🏨", description: "Small inn, multiple rooms",      defaultModel: "room_by_room", modelFlexible: false },
  { type: "apartment",      label: "Apartment",         icon: "🏡", description: "Whole apartment or flat",        defaultModel: "entire_unit",  modelFlexible: false },
  { type: "villa",          label: "Villa / Guesthouse",icon: "🏖", description: "Entire place or individual rooms", defaultModel: "entire_unit",  modelFlexible: true  },
  { type: "farm_stay",      label: "Agriturismo",       icon: "🌾", description: "Farm stay with rooms",            defaultModel: "room_by_room", modelFlexible: false },
  { type: "other",          label: "Other",             icon: "✨", description: "Cabin, boat, treehouse, etc.",    defaultModel: "entire_unit",  modelFlexible: true  },
];

interface Props {
  selectedType: PropertyType | null;
  selectedModel: BookingModel | null;
  onChange: (type: PropertyType, model: BookingModel) => void;
}

export default function PropertyTypePicker({ selectedType, selectedModel, onChange }: Props) {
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
                <div className="font-semibold text-sm text-foreground">{cat.label}</div>
                <div className="text-xs text-muted-foreground leading-snug">{cat.description}</div>
              </div>
            </button>
          );
        })}
      </div>

      {showModelSubquestion && selectedType && (
        <div className="rounded-xl border border-border p-4 space-y-3">
          <div className="text-sm font-medium text-foreground">
            How do guests book it?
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
              <div className="font-medium text-foreground">Whole place</div>
              <div className="text-xs text-muted-foreground mt-0.5">One booking for the entire property</div>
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
              <div className="font-medium text-foreground">Individual rooms</div>
              <div className="text-xs text-muted-foreground mt-0.5">One booking per room</div>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PhotoUpload } from "@/components/ui/photo-upload";
import { AMENITIES } from "@/lib/amenities";
import { useI18n } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";

export type EntireUnitData = {
  maxGuests: string;
  bedrooms: string;
  sizeSqm: string;
  pricePerNight: string;
  description: string;
  amenities: string[];
  photos: string[];
};

export function emptyUnit(): EntireUnitData {
  return {
    maxGuests: "2",
    bedrooms: "1",
    sizeSqm: "",
    pricePerNight: "",
    description: "",
    amenities: [],
    photos: [],
  };
}

interface Props {
  value: EntireUnitData;
  onChange: (value: EntireUnitData) => void;
  showErrors: boolean;
}

export default function EntireUnitForm({ value, onChange, showErrors }: Props) {
  const { t } = useI18n();
  const update = <K extends keyof EntireUnitData>(key: K, v: EntireUnitData[K]) =>
    onChange({ ...value, [key]: v });

  const toggleAmenity = (name: string) => {
    const current = new Set(value.amenities);
    if (current.has(name)) current.delete(name);
    else current.add(name);
    update("amenities", Array.from(current));
  };

  const invalidMaxGuests = showErrors && (!value.maxGuests || Number(value.maxGuests) < 1);
  const invalidBedrooms = showErrors && (!value.bedrooms || Number(value.bedrooms) < 1);
  const invalidPrice = showErrors && (!value.pricePerNight || Number(value.pricePerNight) <= 0);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="max-guests">{t("setup.unit.maxGuests")} <span className="text-destructive">*</span></Label>
          <Input
            id="max-guests"
            type="number"
            min={1}
            max={50}
            value={value.maxGuests}
            onChange={(e) => update("maxGuests", e.target.value)}
            className={cn(invalidMaxGuests && "border-destructive")}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="bedrooms">{t("setup.unit.bedrooms")} <span className="text-destructive">*</span></Label>
          <Input
            id="bedrooms"
            type="number"
            min={1}
            max={50}
            value={value.bedrooms}
            onChange={(e) => update("bedrooms", e.target.value)}
            className={cn(invalidBedrooms && "border-destructive")}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="size-sqm">{t("setup.unit.size")} <span className="text-muted-foreground font-normal">{t("setup.opt")}</span></Label>
          <Input
            id="size-sqm"
            type="number"
            min={1}
            value={value.sizeSqm}
            onChange={(e) => update("sizeSqm", e.target.value)}
            placeholder="80"
          />
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="price-per-night">{t("setup.unit.pricePerNight")} <span className="text-destructive">*</span></Label>
        <Input
          id="price-per-night"
          type="number"
          min={0}
          step={0.01}
          value={value.pricePerNight}
          onChange={(e) => update("pricePerNight", e.target.value)}
          placeholder="180"
          className={cn(invalidPrice && "border-destructive")}
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <Label>{t("setup.room.amenities")} <span className="text-muted-foreground font-normal">{t("setup.optional")}</span></Label>
        <div className="flex flex-wrap gap-2">
          {AMENITIES.map((amenity) => {
            const selected = value.amenities.includes(amenity.name);
            const Icon = amenity.icon;
            return (
              <button
                key={amenity.name}
                type="button"
                onClick={() => toggleAmenity(amenity.name)}
                className={cn(
                  "inline-flex items-center gap-1.5 px-3 py-2 rounded-full text-sm font-medium border-2 transition-all min-h-[44px]",
                  selected
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border bg-background text-foreground hover:border-primary/30"
                )}
              >
                <Icon size={15} />
                {t(amenity.labelKey as Parameters<typeof t>[0])}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="unit-description">{t("setup.basics.description")} <span className="text-muted-foreground font-normal">{t("setup.optional")}</span></Label>
        <Textarea
          id="unit-description"
          value={value.description}
          onChange={(e) => update("description", e.target.value)}
          placeholder={t("setup.unit.descriptionPlaceholder")}
          rows={3}
        />
      </div>

      <div>
        <Label className="mb-2 block">{t("setup.room.photos")} <span className="text-muted-foreground font-normal">{t("setup.optional")}</span></Label>
        <PhotoUpload
          photos={value.photos}
          onPhotosChange={(p) => update("photos", p)}
        />
      </div>
    </div>
  );
}

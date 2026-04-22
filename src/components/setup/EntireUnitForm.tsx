"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PhotoUpload } from "@/components/ui/photo-upload";
import { AMENITIES } from "@/lib/amenities";
import { cn } from "@/lib/utils";

export type EntireUnitData = {
  name: string;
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
    name: "",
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
  const update = <K extends keyof EntireUnitData>(key: K, v: EntireUnitData[K]) =>
    onChange({ ...value, [key]: v });

  const toggleAmenity = (name: string) => {
    const current = new Set(value.amenities);
    if (current.has(name)) current.delete(name);
    else current.add(name);
    update("amenities", Array.from(current));
  };

  const invalidName = showErrors && !value.name.trim();
  const invalidMaxGuests = showErrors && (!value.maxGuests || Number(value.maxGuests) < 1);
  const invalidBedrooms = showErrors && (!value.bedrooms || Number(value.bedrooms) < 1);
  const invalidPrice = showErrors && (!value.pricePerNight || Number(value.pricePerNight) <= 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="unit-name">Name <span className="text-destructive">*</span></Label>
        <Input
          id="unit-name"
          value={value.name}
          onChange={(e) => update("name", e.target.value)}
          placeholder="e.g. Villa Rosa, Attic Loft"
          className={cn(invalidName && "border-destructive")}
        />
        {invalidName && <p className="text-xs text-destructive">Required</p>}
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="max-guests">Max guests <span className="text-destructive">*</span></Label>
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
          <Label htmlFor="bedrooms">Bedrooms <span className="text-destructive">*</span></Label>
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
          <Label htmlFor="size-sqm">Size (m²) <span className="text-muted-foreground font-normal">opt.</span></Label>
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
        <Label htmlFor="price-per-night">Price per night (€) <span className="text-destructive">*</span></Label>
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
        <Label>Amenities <span className="text-muted-foreground font-normal">optional</span></Label>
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
                {amenity.name}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="unit-description">Description <span className="text-muted-foreground font-normal">optional</span></Label>
        <Textarea
          id="unit-description"
          value={value.description}
          onChange={(e) => update("description", e.target.value)}
          placeholder="Describe your place…"
          rows={3}
        />
      </div>

      <div>
        <Label className="mb-2 block">Photos <span className="text-muted-foreground font-normal">optional</span></Label>
        <PhotoUpload
          photos={value.photos}
          onPhotosChange={(p) => update("photos", p)}
        />
      </div>
    </div>
  );
}

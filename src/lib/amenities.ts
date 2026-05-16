import {
  Wifi,
  Wind,
  Flame,
  Sun,
  TreePine,
  Waves,
  GlassWater,
  ShieldCheck,
  Tv,
  CookingPot,
  Bath,
  Brush,
  Shirt,
  Lamp,
  Baby,
  type LucideIcon,
} from "lucide-react";

export interface AmenityDef {
  /** Stable English identifier persisted on `rooms.amenities`. Don't change. */
  name: string;
  /** i18n key for the display label. Caller does `t(amenity.labelKey)`. */
  labelKey: string;
  icon: LucideIcon;
}

// `name` stays English (DB identity). `labelKey` drives the rendered label.
// Brand-name amenities (Wi-Fi, A/C, TV) reuse their identifier as the
// translation falls back to English in any locale.
export const AMENITIES: AmenityDef[] = [
  { name: "Wi-Fi",            labelKey: "amenity.wifi",            icon: Wifi },
  { name: "A/C",              labelKey: "amenity.ac",              icon: Wind },
  { name: "Heating",          labelKey: "amenity.heating",         icon: Flame },
  { name: "Balcony",          labelKey: "amenity.balcony",         icon: Sun },
  { name: "Terrace",          labelKey: "amenity.terrace",         icon: TreePine },
  { name: "Garden View",      labelKey: "amenity.gardenView",      icon: TreePine },
  { name: "Sea View",         labelKey: "amenity.seaView",         icon: Waves },
  { name: "Mini Bar",         labelKey: "amenity.miniBar",         icon: GlassWater },
  { name: "Safe",             labelKey: "amenity.safe",            icon: ShieldCheck },
  { name: "TV",               labelKey: "amenity.tv",              icon: Tv },
  { name: "Kitchenette",      labelKey: "amenity.kitchenette",     icon: CookingPot },
  { name: "Private Bathroom", labelKey: "amenity.privateBathroom", icon: Bath },
  { name: "Hair Dryer",       labelKey: "amenity.hairDryer",       icon: Brush },
  { name: "Iron",             labelKey: "amenity.iron",            icon: Shirt },
  { name: "Desk",             labelKey: "amenity.desk",            icon: Lamp },
  { name: "Crib",             labelKey: "amenity.crib",            icon: Baby },
];

export function getAmenityIcon(name: string): LucideIcon | null {
  return AMENITIES.find((a) => a.name === name)?.icon || null;
}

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
  name: string;
  icon: LucideIcon;
}

export const AMENITIES: AmenityDef[] = [
  { name: "Wi-Fi", icon: Wifi },
  { name: "A/C", icon: Wind },
  { name: "Heating", icon: Flame },
  { name: "Balcony", icon: Sun },
  { name: "Terrace", icon: TreePine },
  { name: "Garden View", icon: TreePine },
  { name: "Sea View", icon: Waves },
  { name: "Mini Bar", icon: GlassWater },
  { name: "Safe", icon: ShieldCheck },
  { name: "TV", icon: Tv },
  { name: "Kitchenette", icon: CookingPot },
  { name: "Private Bathroom", icon: Bath },
  { name: "Hair Dryer", icon: Brush },
  { name: "Iron", icon: Shirt },
  { name: "Desk", icon: Lamp },
  { name: "Crib", icon: Baby },
];

export function getAmenityIcon(name: string): LucideIcon | null {
  return AMENITIES.find((a) => a.name === name)?.icon || null;
}

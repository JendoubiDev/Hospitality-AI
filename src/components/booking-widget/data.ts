export interface Room {
  id: string;
  name: string;
  emoji: string;
  type: string;
  pricePerNight: number;
  maxGuests: number;
  sizeSqm: number;
  amenities: string[];
  description: string;
  image?: string;
  // Tiered pricing (Model C, optional). When unset the widget shows the
  // legacy flat price; when set the GuestCount sub-counter for "free
  // children under N years" appears and ReviewStep itemises the
  // surcharges.
  baseGuests?: number | null;
  extraAdultFee?: number | null;
  childFee?: number | null;
  childFreeUnderAge?: number | null;
  weekendPrice?: number | null;
  weekendDays?: number[] | null;
  ratePeriods?: Array<{
    id?: string;
    start_date: string;
    end_date: string;
    nightly_price: number;
    weekend_price?: number | null;
    recurring_yearly?: boolean;
  }> | null;
  unit_kind?: "room" | "unit";
  bedrooms?: number | null;
  bathrooms?: number | null;
}

export interface Extra {
  id: string;
  name: string;
  icon: string;
  price: number;
  unit: "person/night" | "night" | "one-way" | "flat";
  description: string;
}

export const ROOMS: Room[] = [
  {
    id: "olive-suite",
    name: "Olive Suite",
    emoji: "\u{1FAD2}",
    type: "Double",
    pricePerNight: 89,
    maxGuests: 2,
    sizeSqm: 28,
    amenities: ["Wi-Fi", "A/C", "Balcony", "Mini Bar"],
    description:
      "A sun-drenched suite with olive grove views, king bed, and a private balcony perfect for morning espresso.",
    image: "https://images.unsplash.com/photo-1590490360182-c33d57733427?w=400&q=80&auto=format&fit=crop",
  },
  {
    id: "lavender-room",
    name: "Lavender Room",
    emoji: "\uD83D\uDC9C",
    type: "Twin",
    pricePerNight: 72,
    maxGuests: 2,
    sizeSqm: 22,
    amenities: ["Wi-Fi", "A/C", "Garden View"],
    description:
      "A cozy twin room overlooking the lavender garden, ideal for friends traveling together.",
    image: "https://images.unsplash.com/photo-1618773928121-c32242e63f39?w=400&q=80&auto=format&fit=crop",
  },
  {
    id: "rosemary-loft",
    name: "Rosemary Loft",
    emoji: "\uD83C\uDF3F",
    type: "Family",
    pricePerNight: 115,
    maxGuests: 4,
    sizeSqm: 38,
    amenities: ["Wi-Fi", "A/C", "Kitchenette", "Terrace", "Crib"],
    description:
      "A spacious loft with full kitchenette and terrace, designed for families with young children.",
    image: "https://images.unsplash.com/photo-1566665797739-1674de7a421a?w=400&q=80&auto=format&fit=crop",
  },
];

export const EXTRAS: Extra[] = [
  {
    id: "breakfast",
    name: "Daily Breakfast",
    icon: "\uD83E\uDD50",
    price: 12,
    unit: "person/night",
    description: "Fresh pastries, fruit, eggs & coffee served 7-10am",
  },
  {
    id: "parking",
    name: "Private Parking",
    icon: "\uD83C\uDD7F\uFE0F",
    price: 8,
    unit: "night",
    description: "Reserved spot in our gated lot",
  },
  {
    id: "transfer",
    name: "Airport Transfer",
    icon: "\uD83D\uDE90",
    price: 35,
    unit: "one-way",
    description: "Private van pickup from the airport",
  },
  {
    id: "late-checkout",
    name: "Late Check-out (2pm)",
    icon: "\uD83D\uDD50",
    price: 20,
    unit: "flat",
    description: "Extend your stay until 2pm on checkout day",
  },
];

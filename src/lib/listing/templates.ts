/**
 * Platform-specific listing templates for Booking.com and Airbnb.
 * Used by the AI Listing Generator to format content correctly per platform.
 */

import { formatMoney, normalizeCurrency } from "@/lib/currency";

export type Platform = "booking" | "airbnb";

export interface ListingContent {
  platform: Platform;
  title: string;
  description: string;
  sections: { label: string; content: string }[];
  amenitiesMapping: string[];
  houseRules: string;
  cancellationPolicy: string;
  checkInInstructions: string;
  photoOrder: string[];
  pricingSuggestion: string;
}

export interface PropertyData {
  name: string;
  address: string;
  description: string;
  photos: string[];
  settings: Record<string, unknown>;
  /** ISO currency code — used to label prices in AI prompts. Defaults to EUR. */
  currency?: string;
  rooms: {
    name: string;
    type: string;
    price: number;
    max_guests: number;
    size_sqm?: number;
    amenities: string[];
    description?: string;
    photos: string[];
  }[];
}

/* ─── PLATFORM RULES ─── */

export const PLATFORM_RULES: Record<Platform, {
  label: string;
  titleMaxChars: number;
  descriptionMaxChars: number;
  descriptionFormat: string;
  sections: string[];
  signupUrl: string;
  icalNote: string;
}> = {
  booking: {
    label: "Booking.com",
    titleMaxChars: 80,
    descriptionMaxChars: 400,
    descriptionFormat: "Structured, factual, keyword-rich. No first-person. Focus on location, amenities, and nearby attractions.",
    sections: [
      "Property description (400 chars max)",
      "Room-level descriptions",
      "Facility checkboxes list",
      "House rules",
      "Check-in / Check-out instructions",
    ],
    signupUrl: "https://join.booking.com",
    icalNote: "After approval, go to Property > Rates & Availability > Sync calendars to get your iCal URL.",
  },
  airbnb: {
    label: "Airbnb",
    titleMaxChars: 50,
    descriptionMaxChars: 2000,
    descriptionFormat: "Storytelling format, warm and inviting. First-person OK. Paint a picture of the experience.",
    sections: [
      "The space",
      "Guest access",
      "Other things to note",
      "Room descriptions",
      "House rules",
    ],
    signupUrl: "https://airbnb.com/host",
    icalNote: "Go to Calendar > Availability settings > Import/export to get your iCal URL.",
  },
};

/* ─── SYSTEM PROMPT ─── */

export function buildSystemPrompt(platform: Platform): string {
  const rules = PLATFORM_RULES[platform];
  return `You are an expert hospitality copywriter who specializes in creating high-converting OTA listings.

PLATFORM: ${rules.label}
TITLE: max ${rules.titleMaxChars} characters. Include location keywords and property type.
DESCRIPTION: max ${rules.descriptionMaxChars} characters. ${rules.descriptionFormat}
SECTIONS TO GENERATE: ${rules.sections.join(", ")}

RULES:
- Write in the language of the property's country (detect from address). If Italian address → write in Italian. If German/Swiss → German. If French → French. Otherwise English.
- Be specific: mention real amenities, room sizes, guest capacity.
- Include SEO keywords naturally (city name, "B&B", "boutique hotel", nearby landmarks).
- For pricing suggestions, consider the property type, location, and room quality.
- Photo order: suggest hero image first (best exterior or signature room), then rooms, common areas, surroundings.
- Format output as JSON matching the ListingContent schema exactly.`;
}

export function buildUserPrompt(property: PropertyData): string {
  const priceLabel = (price: number) => formatMoney(price, normalizeCurrency(property.currency));
  const rooms = property.rooms.map((r) =>
    `- ${r.name} (${r.type}): ${priceLabel(r.price)}/night, max ${r.max_guests} guests${r.size_sqm ? `, ${r.size_sqm}m²` : ""}, amenities: ${r.amenities.join(", ")}${r.description ? `. ${r.description}` : ""}`
  ).join("\n");

  const settings = property.settings || {};

  return `Generate a complete OTA listing for this property:

PROPERTY NAME: ${property.name}
ADDRESS: ${property.address}
DESCRIPTION: ${property.description || "Not provided"}
CHECK-IN: ${(settings as Record<string, string>).checkInTime || "15:00"}
CHECK-OUT: ${(settings as Record<string, string>).checkOutTime || "11:00"}
HOUSE RULES: ${(settings as Record<string, string>).houseRules || "Not specified"}
CANCELLATION POLICY: ${(settings as Record<string, string>).cancellation_policy || "Flexible"}

ROOMS:
${rooms || "No rooms configured yet"}

PHOTOS AVAILABLE: ${property.photos?.length || 0} property photos, ${property.rooms.reduce((sum, r) => sum + (r.photos?.length || 0), 0)} room photos

Return a JSON object with these exact keys:
{
  "title": "SEO-optimized title",
  "description": "Main property description",
  "sections": [{"label": "Section name", "content": "Section content"}],
  "amenitiesMapping": ["Amenity 1", "Amenity 2"],
  "houseRules": "Formatted house rules",
  "cancellationPolicy": "Suggested policy",
  "checkInInstructions": "Check-in instructions",
  "photoOrder": ["hero: best exterior shot", "room 1", "room 2", "common area", "surroundings"],
  "pricingSuggestion": "Brief pricing analysis and suggestion"
}`;
}

/* ─── PUBLISHING GUIDE STEPS ─── */

export interface GuideStep {
  step: number;
  titleKey: string;
  descriptionKey: string;
  copyField?: string; // field from ListingContent to copy
}

export const BOOKING_GUIDE_STEPS: GuideStep[] = [
  { step: 1, titleKey: "visibility.guide.booking.step1.title", descriptionKey: "visibility.guide.booking.step1.desc" },
  { step: 2, titleKey: "visibility.guide.booking.step2.title", descriptionKey: "visibility.guide.booking.step2.desc" },
  { step: 3, titleKey: "visibility.guide.booking.step3.title", descriptionKey: "visibility.guide.booking.step3.desc", copyField: "title" },
  { step: 4, titleKey: "visibility.guide.booking.step4.title", descriptionKey: "visibility.guide.booking.step4.desc", copyField: "description" },
  { step: 5, titleKey: "visibility.guide.booking.step5.title", descriptionKey: "visibility.guide.booking.step5.desc" },
  { step: 6, titleKey: "visibility.guide.booking.step6.title", descriptionKey: "visibility.guide.booking.step6.desc" },
  { step: 7, titleKey: "visibility.guide.booking.step7.title", descriptionKey: "visibility.guide.booking.step7.desc", copyField: "houseRules" },
  { step: 8, titleKey: "visibility.guide.booking.step8.title", descriptionKey: "visibility.guide.booking.step8.desc" },
  { step: 9, titleKey: "visibility.guide.booking.step9.title", descriptionKey: "visibility.guide.booking.step9.desc" },
];

export const AIRBNB_GUIDE_STEPS: GuideStep[] = [
  { step: 1, titleKey: "visibility.guide.airbnb.step1.title", descriptionKey: "visibility.guide.airbnb.step1.desc" },
  { step: 2, titleKey: "visibility.guide.airbnb.step2.title", descriptionKey: "visibility.guide.airbnb.step2.desc" },
  { step: 3, titleKey: "visibility.guide.airbnb.step3.title", descriptionKey: "visibility.guide.airbnb.step3.desc", copyField: "title" },
  { step: 4, titleKey: "visibility.guide.airbnb.step4.title", descriptionKey: "visibility.guide.airbnb.step4.desc", copyField: "description" },
  { step: 5, titleKey: "visibility.guide.airbnb.step5.title", descriptionKey: "visibility.guide.airbnb.step5.desc" },
  { step: 6, titleKey: "visibility.guide.airbnb.step6.title", descriptionKey: "visibility.guide.airbnb.step6.desc" },
  { step: 7, titleKey: "visibility.guide.airbnb.step7.title", descriptionKey: "visibility.guide.airbnb.step7.desc" },
];

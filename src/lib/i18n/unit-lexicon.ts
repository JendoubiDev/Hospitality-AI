// Dynamic inventory lexicon (spec 2026-06-05-unit-inventory-design.md).
// Pure module — shared by the manager hook (useUnitLexicon) and the guest
// widget (which has no scope provider). No React imports here.

import type { Locale } from "./translations";
import type { PropertyType, UnitKind } from "@/lib/supabase/types";

export type UnitTerm = "room" | "apartment" | "accommodation";

export type UnitForms = {
  singular: string;
  plural: string;
  singularCap: string;
  pluralCap: string;
  /** Indefinite article + noun ("una camera", "eine Wohnung", "an apartment").
   *  Carries the gender/article so interpolated phrases stay grammatical. */
  indef: string;
  indefCap: string;
};

export type InventoryProperty = {
  propertyType: PropertyType | null;
  unitKinds: { room: number; unit: number };
};

// Default kind for NEW units of a property of this type. Single source of
// truth — PropertyTypePicker re-exports this.
export const DEFAULT_UNIT_KIND: Record<PropertyType, UnitKind> = {
  bnb: "room",
  boutique_hotel: "room",
  farm_stay: "room",
  apartment: "unit",
  villa: "unit",
  other: "unit",
};

const LEXICON: Record<UnitTerm, Record<Locale, { singular: string; plural: string; indef: string }>> = {
  room: {
    en: { singular: "room", plural: "rooms", indef: "a room" },
    it: { singular: "camera", plural: "camere", indef: "una camera" },
    de: { singular: "Zimmer", plural: "Zimmer", indef: "ein Zimmer" },
    fr: { singular: "chambre", plural: "chambres", indef: "une chambre" },
  },
  apartment: {
    en: { singular: "apartment", plural: "apartments", indef: "an apartment" },
    it: { singular: "appartamento", plural: "appartamenti", indef: "un appartamento" },
    de: { singular: "Wohnung", plural: "Wohnungen", indef: "eine Wohnung" },
    fr: { singular: "appartement", plural: "appartements", indef: "un appartement" },
  },
  accommodation: {
    en: { singular: "unit", plural: "units", indef: "a unit" },
    it: { singular: "alloggio", plural: "alloggi", indef: "un alloggio" },
    de: { singular: "Unterkunft", plural: "Unterkünfte", indef: "eine Unterkunft" },
    fr: { singular: "logement", plural: "logements", indef: "un logement" },
  },
};

/** Derive the display term from the in-scope inventory. Aggregate scope just
 *  feeds the combined list — homogeneous apartment hosts still see "Appartamenti". */
export function deriveUnitTerm(inScope: InventoryProperty[]): UnitTerm {
  if (inScope.length === 0) return "accommodation";

  const totalRooms = inScope.reduce((s, p) => s + p.unitKinds.room, 0);
  const totalUnits = inScope.reduce((s, p) => s + p.unitKinds.unit, 0);
  const allApartment = inScope.every((p) => p.propertyType === "apartment");

  // No inventory yet (incomplete setup): fall back to property_type defaults.
  if (totalRooms === 0 && totalUnits === 0) {
    const kinds = new Set(
      inScope.map((p) => DEFAULT_UNIT_KIND[p.propertyType ?? "bnb"]),
    );
    if (kinds.size > 1) return "accommodation";
    if (kinds.has("room")) return "room";
    return allApartment ? "apartment" : "accommodation";
  }

  if (totalUnits === 0) return "room";
  if (totalRooms === 0 && allApartment) return "apartment";
  return "accommodation";
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function getUnitForms(term: UnitTerm, locale: Locale): UnitForms {
  const base = LEXICON[term][locale] ?? LEXICON[term].en;
  return {
    singular: base.singular,
    plural: base.plural,
    singularCap: cap(base.singular),
    pluralCap: cap(base.plural),
    indef: base.indef,
    indefCap: cap(base.indef),
  };
}

/** Convenience: the params object for t() interpolation. */
export function unitParams(forms: UnitForms): Record<string, string> {
  return {
    unit: forms.singular,
    units: forms.plural,
    unitCap: forms.singularCap,
    unitsCap: forms.pluralCap,
    indefUnit: forms.indef,
    indefUnitCap: forms.indefCap,
  };
}

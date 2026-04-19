export type ExtraUnit = "person/night" | "night" | "one-way" | "flat";

export interface ExtraPriceInput {
  price: number;
  unit: ExtraUnit | string | null | undefined;
}

/**
 * Calculates the total price for an extra based on its unit.
 * Must match the UI calculation in ReviewStep.tsx exactly so that
 * server total, Stripe line items, and UI all agree.
 */
export function calcExtraPrice(extra: ExtraPriceInput, nights: number): number {
  const n = Math.max(1, nights);
  switch (extra.unit) {
    case "person/night":
    case "night":
      return extra.price * n;
    case "one-way":
    case "flat":
    default:
      return extra.price;
  }
}

// Tourist tax (Kurtaxe / tassa di soggiorno) — pure math, single source of
// truth for widget display, server booking creation, and the monthly report.
// Config lives in properties.settings.city_tax (jsonb):
//   { enabled: boolean, adult_rate: number, child_rate: number, collect: "online" | "onsite" }
// We tax the booking's adults/children counts (ages are not collected);
// child_rate=0 (the default) means children are exempt.

export type CityTaxCollect = "online" | "onsite";

export interface CityTaxConfig {
  enabled: true;
  adult_rate: number;
  child_rate: number;
  collect: CityTaxCollect;
}

/** Parse + validate the settings blob. Returns null unless a fully valid, enabled config exists. */
export function readCityTaxConfig(settings: unknown): CityTaxConfig | null {
  if (!settings || typeof settings !== "object") return null;
  const raw = (settings as Record<string, unknown>).city_tax;
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  if (o.enabled !== true) return null;
  const adult = Number(o.adult_rate);
  const child = Number(o.child_rate ?? 0);
  if (!Number.isFinite(adult) || adult < 0 || !Number.isFinite(child) || child < 0) return null;
  if (o.collect !== "online" && o.collect !== "onsite") return null;
  return { enabled: true, adult_rate: adult, child_rate: child, collect: o.collect };
}

export function calcCityTax(
  config: CityTaxConfig,
  party: { adults: number; children: number },
  nights: number,
): number {
  if (nights <= 0) return 0;
  const amount = (config.adult_rate * Math.max(0, party.adults) + config.child_rate * Math.max(0, party.children)) * nights;
  return Math.round(amount * 100) / 100;
}

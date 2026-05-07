export interface LateCheckinTier {
  from: string; // HH:MM 24h
  to: string;   // HH:MM 24h
  fee: number;  // >= 0
}

/**
 * Given a sorted list of tiers and an arrival time (HH:MM), returns the
 * applicable late check-in fee, or null when the time falls outside all tiers.
 */
export function computeLateCheckinFee(
  tiers: LateCheckinTier[],
  arrivalTime: string // HH:MM
): number | null {
  for (const tier of tiers) {
    if (arrivalTime >= tier.from && arrivalTime < tier.to) {
      return tier.fee;
    }
  }
  return null; // outside all tiers — host should block or show "contact host"
}

/**
 * Validates a list of tiers. Returns an error string, or null when valid.
 * Rules: HH:MM format, from < to, fee >= 0, no overlapping ranges.
 */
export function validateTiers(tiers: LateCheckinTier[]): string | null {
  for (let i = 0; i < tiers.length; i++) {
    const t = tiers[i];
    if (!/^\d{2}:\d{2}$/.test(t.from) || !/^\d{2}:\d{2}$/.test(t.to))
      return "Times must be in HH:MM format";
    const fromHour = parseInt(t.from.split(":")[0], 10);
    const toHour = parseInt(t.to.split(":")[0], 10);
    if (fromHour > 23 || toHour > 23) return "Hours must be between 00 and 23";
    if (t.from >= t.to) return "from must be before to";
    if (t.fee < 0) return "Fee must be non-negative";
    if (i > 0 && t.from < tiers[i - 1].to)
      return "Tiers must not overlap";
  }
  return null;
}

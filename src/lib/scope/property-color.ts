/**
 * Deterministic color + label for a property, used by PropertyBadge.
 *
 * Color is derived from a djb2 hash of the property ID, indexed into a
 * 6-color palette chosen for WCAG AA contrast at the bg/fg combos. Same
 * id always yields the same color across the entire app.
 *
 * Label is the most informative word in the property name. Example:
 *   "Casa Galati" → "GALATI"
 *   "B&B del Mare Toscana" → "TOSCANA"
 *   empty name → first 6 chars of id, or "PROP" if id also empty.
 */

export type PropertyColor = { bg: string; fg: string; ring: string };

export const PROPERTY_PALETTE: PropertyColor[] = [
  { bg: "bg-blue-50",   fg: "text-blue-700",   ring: "ring-blue-200" },
  { bg: "bg-emerald-50", fg: "text-emerald-700", ring: "ring-emerald-200" },
  { bg: "bg-violet-50", fg: "text-violet-700", ring: "ring-violet-200" },
  { bg: "bg-amber-50",  fg: "text-amber-700",  ring: "ring-amber-200" },
  { bg: "bg-rose-50",   fg: "text-rose-700",   ring: "ring-rose-200" },
  { bg: "bg-teal-50",   fg: "text-teal-700",   ring: "ring-teal-200" },
];

function djb2(input: string): number {
  let hash = 5381;
  for (let i = 0; i < input.length; i++) {
    hash = ((hash << 5) + hash) ^ input.charCodeAt(i);
  }
  return Math.abs(hash);
}

export function propertyColor(id: string): PropertyColor {
  const hash = djb2(id || "default");
  return PROPERTY_PALETTE[hash % PROPERTY_PALETTE.length];
}

const SKIP_TOKENS = new Set<string>([
  "b&b", "il", "la", "lo", "i", "le", "gli",
  "del", "della", "dello", "dei", "degli", "delle",
  "di", "da", "a", "su", "in", "con",
  "casa", "hotel", "villa", "appartamento", "loft", "bb",
  "the", "of", "at", "by",
]);

export function propertyLabel(name: string | null | undefined, id?: string): string {
  if (name && name.trim()) {
    const tokens = name
      .trim()
      .split(/\s+/)
      .map((t) => t.replace(/[^\p{L}\p{N}&]/gu, ""))
      .filter(Boolean);

    const meaningful = tokens.find(
      (t) => !SKIP_TOKENS.has(t.toLowerCase()) && t.length <= 12,
    ) ?? tokens.find((t) => !SKIP_TOKENS.has(t.toLowerCase()));
    const chosen = meaningful ?? tokens[tokens.length - 1] ?? tokens[0];
    if (chosen) return chosen.slice(0, 12).toUpperCase();
  }
  if (id && id.length > 0) {
    return id.replace(/[^a-z0-9]/gi, "").slice(0, 6).toUpperCase() || "PROP";
  }
  return "PROP";
}

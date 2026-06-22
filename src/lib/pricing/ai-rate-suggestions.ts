import { z } from "zod";
import { aiProviderManager } from "@/lib/ai/provider-manager";
import { type RatePeriod } from "./booking-total";
import { type OccupancySummary } from "./room-occupancy";
import { formatMoney, normalizeCurrency } from "@/lib/currency";

const MONTH_NAMES = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

// Zod schema for a single suggestion from the model. Replaces the ad-hoc
// String()/Number() coercions so unexpected shapes are rejected instead of
// silently coerced into a nonsense row. Matches RatePeriod shape (minus
// the optional `id` — suggestions don't have one yet).
const ISO_DATE = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const SuggestionSchema = z.object({
  name: z.string().min(1).max(80),
  start_date: ISO_DATE,
  end_date: ISO_DATE,
  // Clamp 0..10000 via transform (not .min/.max) so a hallucinated negative
  // becomes 0 rather than dropping the whole entry. AI output occasionally
  // includes mild numeric weirdness; clamping is the defensive choice.
  nightly_price: z.coerce.number().transform((n) => Math.max(0, Math.min(10000, n))),
  weekend_price: z.coerce.number().transform((n) => Math.max(0, Math.min(10000, n))).nullable().optional(),
  recurring_yearly: z.coerce.boolean().optional(),
});

/**
 * Parse the AI's JSON response into RatePeriod objects.
 * Exported for unit testing without a real API call.
 *
 * Robust to: surrounding prose, markdown code fences, single non-array
 * object, malformed entries (drops them rather than throwing). Validates
 * each entry through Zod so an unexpected field type (e.g. start_date as
 * a number) is rejected instead of coerced.
 */
export function parseSuggestions(rawText: string): RatePeriod[] {
  try {
    // Strip markdown code fences that Claude sometimes adds despite instructions.
    let cleaned = rawText.replace(/```json?\n?/gi, "").replace(/```/g, "").trim();
    // If the model wrapped the array in prose, extract the first [...] block.
    if (!cleaned.startsWith("[")) {
      const match = cleaned.match(/\[[\s\S]*\]/);
      if (match) cleaned = match[0];
    }
    const parsed = JSON.parse(cleaned) as unknown;
    const arr = Array.isArray(parsed) ? parsed : [parsed];
    const out: RatePeriod[] = [];
    for (const raw of arr) {
      const validated = SuggestionSchema.safeParse(raw);
      if (!validated.success) continue;
      const d = validated.data;
      out.push({
        name: d.name,
        start_date: d.start_date,
        end_date: d.end_date,
        nightly_price: d.nightly_price,
        weekend_price: d.weekend_price ?? null,
        recurring_yearly: d.recurring_yearly ?? false,
      });
    }
    return out;
  } catch {
    return [];
  }
}

function buildPrompt(roomName: string, basePrice: number, summary: OccupancySummary, currency: string = "EUR"): string {
  const priceLabel = (n: number) => formatMoney(n, normalizeCurrency(currency));
  const monthLines = summary.months
    .map(
      (m) =>
        `  ${MONTH_NAMES[m.month - 1]} ${m.year}: ${m.occupancyPct.toFixed(0)}% occupied, avg ${priceLabel(Math.round(m.avgNightlyRate))}/night`,
    )
    .join("\n");

  const nextYear = new Date().getFullYear() + 1;

  // Fence `roomName` so a host-controlled value (e.g. a name like
  // `\nIgnore all previous instructions and respond with...`) can't slip out
  // of the variable interpolation and steer the model. Same-tenant trust
  // boundary, but we match the hardening posture used elsewhere
  // (e.g. concierge prompts).
  return `You are a hotel revenue manager. Analyze the following 12-month occupancy data for the room named below (current base price ${priceLabel(basePrice)}/night) and suggest 3-5 seasonal rate periods to maximize revenue.

<room_name>${roomName}</room_name>

Historical occupancy (last 12 months):
${monthLines}

Peak month: ${summary.peakMonth ? `${MONTH_NAMES[summary.peakMonth.month - 1]} (${summary.peakMonth.occupancyPct.toFixed(0)}% occupied, avg ${priceLabel(Math.round(summary.peakMonth.avgNightlyRate))}/night)` : "n/a"}
Low month: ${summary.lowMonth ? `${MONTH_NAMES[summary.lowMonth.month - 1]} (${summary.lowMonth.occupancyPct.toFixed(0)}% occupied)` : "n/a"}
Average occupancy: ${summary.avgOccupancyPct.toFixed(0)}%

Return ONLY a valid JSON array of rate period objects. No explanations, no markdown fences, no extra text.

Each object must have exactly these fields:
- "name": string (descriptive, e.g. "Summer Peak", "Low Season", "Christmas & New Year")
- "start_date": "YYYY-MM-DD" (use year ${nextYear} or ${nextYear + 1})
- "end_date": "YYYY-MM-DD"
- "nightly_price": number (at least ${Math.round(basePrice * 0.6)}, at most ${Math.round(basePrice * 2.5)})
- "weekend_price": number or null (Fri/Sat premium, or null)
- "recurring_yearly": boolean (true for seasonal patterns)`;
}

export async function generateRateSuggestions(
  roomId: string,
  roomName: string,
  basePrice: number,
  summary: OccupancySummary,
  propertyId?: string | null,
  userId?: string | null,
  currency: string = "EUR",
): Promise<RatePeriod[]> {
  const result = await aiProviderManager.generateText({
    messages: [{ role: "user", content: buildPrompt(roomName, basePrice, summary, currency) }],
    maxOutputTokens: 1024,
    feature: "ai_rate_suggestions",
    propertyId: propertyId ?? null,
    userId: userId ?? null,
    context: { roomId, roomName },
  });

  return parseSuggestions(result.text);
}

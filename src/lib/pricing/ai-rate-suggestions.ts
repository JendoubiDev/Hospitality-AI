import { aiProviderManager } from "@/lib/ai/provider-manager";
import { type RatePeriod } from "./booking-total";
import { type OccupancySummary } from "./room-occupancy";

const MONTH_NAMES = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

/**
 * Parse the AI's JSON response into RatePeriod objects.
 * Exported for unit testing without a real API call.
 */
export function parseSuggestions(rawText: string): RatePeriod[] {
  try {
    // Strip markdown code fences that Claude sometimes adds despite instructions.
    const cleaned = rawText.replace(/```json?\n?/g, "").replace(/```/g, "").trim();
    const parsed = JSON.parse(cleaned) as unknown[];
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((r): r is Record<string, unknown> => typeof r === "object" && r !== null)
      .map((r) => ({
        name: String(r.name ?? "Unnamed period"),
        start_date: String(r.start_date ?? ""),
        end_date: String(r.end_date ?? ""),
        nightly_price: Math.max(0, Number(r.nightly_price ?? 0)),
        weekend_price: r.weekend_price != null ? Math.max(0, Number(r.weekend_price)) : null,
        recurring_yearly: Boolean(r.recurring_yearly ?? false),
      }))
      .filter(
        (r) =>
          r.start_date.match(/^\d{4}-\d{2}-\d{2}$/) !== null &&
          r.end_date.match(/^\d{4}-\d{2}-\d{2}$/) !== null,
      );
  } catch {
    return [];
  }
}

function buildPrompt(roomName: string, basePrice: number, summary: OccupancySummary): string {
  const monthLines = summary.months
    .map(
      (m) =>
        `  ${MONTH_NAMES[m.month - 1]} ${m.year}: ${m.occupancyPct.toFixed(0)}% occupied, avg €${m.avgNightlyRate.toFixed(0)}/night`,
    )
    .join("\n");

  const nextYear = new Date().getFullYear() + 1;

  return `You are a hotel revenue manager. Analyze the following 12-month occupancy data for room "${roomName}" (current base price €${basePrice}/night) and suggest 3-5 seasonal rate periods to maximize revenue.

Historical occupancy (last 12 months):
${monthLines}

Peak month: ${summary.peakMonth ? `${MONTH_NAMES[summary.peakMonth.month - 1]} (${summary.peakMonth.occupancyPct.toFixed(0)}% occupied, avg €${summary.peakMonth.avgNightlyRate.toFixed(0)}/night)` : "n/a"}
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
): Promise<RatePeriod[]> {
  const result = await aiProviderManager.generateText({
    messages: [{ role: "user", content: buildPrompt(roomName, basePrice, summary) }],
    maxOutputTokens: 1024,
    feature: "ai_rate_suggestions",
    propertyId: propertyId ?? null,
    userId: userId ?? null,
    context: { roomId, roomName },
  });

  return parseSuggestions(result.text);
}

import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { requireFeature } from "@/lib/plans/server";
import { rateLimit } from "@/lib/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";
import { getOwnedPropertyIds } from "@/lib/supabase/get-property-id";
import { buildOccupancySummary, type BookingInterval } from "@/lib/pricing/room-occupancy";
import { generateRateSuggestions } from "@/lib/pricing/ai-rate-suggestions";

export const maxDuration = 30;
export const runtime = "nodejs";

/**
 * GET /api/rooms/[id]/rate-suggestions
 *
 * Business plan only (ai_dynamic_pricing gate).
 * Fetches last 12 months of bookings for the room, builds an occupancy
 * summary, and calls Claude to suggest 3-5 seasonal rate periods.
 *
 * Rate limited: 10 calls per user per hour.
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const featureBlock = await requireFeature("ai_dynamic_pricing");
  if (featureBlock) return featureBlock;

  const rl = await rateLimit(`rate-suggest:${auth.user.id}`, 10, 60 * 60 * 1000);
  if (!rl.success) return NextResponse.json({ error: "Too many requests" }, { status: 429 });

  const { id: roomId } = await params;
  const ownedIds = await getOwnedPropertyIds(auth.user.id);
  const admin = createAdminClient();

  const { data: room } = await admin
    .from("rooms")
    .select("id, name, price, property_id")
    .eq("id", roomId)
    .in("property_id", ownedIds)
    .maybeSingle();

  if (!room) return NextResponse.json({ error: "Room not found" }, { status: 404 });

  // Fetch last 12 months of completed bookings for occupancy analysis.
  const cutoff = new Date(Date.now() - 365 * 24 * 60 * 60 * 1000).toISOString().split("T")[0];
  const { data: bookings } = await admin
    .from("bookings")
    .select("check_in, check_out, total")
    .eq("room_id", roomId)
    .gte("check_in", cutoff)
    // Canonical statuses are hyphenated; underscores matched zero stays and
    // undercounted occupancy for the AI pricing suggestions (B-1 sibling).
    .in("status", ["confirmed", "checked-in", "checked-out"]);

  const intervals: BookingInterval[] = (bookings ?? []).map((b) => ({
    checkIn: b.check_in as string,
    checkOut: b.check_out as string,
    totalPaid: Number(b.total ?? 0),
  }));

  const summary = buildOccupancySummary(intervals, 12);

  // Resolve property currency for AI prompt labels.
  let propertyCurrency = "EUR";
  if (room.property_id) {
    const { data: prop } = await admin
      .from("properties")
      .select("currency")
      .eq("id", room.property_id)
      .single();
    if ((prop as { currency?: string | null } | null)?.currency) {
      propertyCurrency = (prop as { currency?: string }).currency!;
    }
  }

  // Wrap the AI call so a provider outage (Claude down, rate-limited,
  // network blip) returns a clean JSON 503 instead of Next's default HTML
  // 500 — the client falls into a toast either way, but Sentry breadcrumbs
  // stay clean and the host sees a meaningful message.
  let suggestions;
  try {
    suggestions = await generateRateSuggestions(
      roomId,
      room.name as string,
      Number(room.price ?? 0),
      summary,
      room.property_id as string | null,
      auth.user.id,
      propertyCurrency,
    );
  } catch (err) {
    console.error("[rate-suggestions] AI generation failed", err);
    return NextResponse.json(
      { error: "AI provider is temporarily unavailable. Please try again in a few minutes." },
      { status: 503 },
    );
  }

  return NextResponse.json({ suggestions, summary });
}

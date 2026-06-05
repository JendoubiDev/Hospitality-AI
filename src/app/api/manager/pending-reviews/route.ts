import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { getOwnedPropertyIds } from "@/lib/supabase/get-property-id";
import { rateLimit } from "@/lib/rate-limit";

const FACE_MATCH_THRESHOLD = 0.8;
const LOOKBACK_DAYS = 7;
const MAX_ITEMS = 10;

interface PendingReviewItem {
  bookingId: string;
  bookingRef: string;
  guestId: string;
  guestName: string;
  propertyName: string;
  checkIn: string;
  daysUntilCheckIn: number;
  faceMatchScore: number | null;
  livenessVerdict: "pass" | "fail" | "review" | null;
  aiVerificationStatus: string;
  isMinor: boolean;
}

export async function GET(request: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0] || "unknown";
  const rl = await rateLimit(`pending-reviews:${auth.user.id}:${ip}`, 30, 60_000);
  if (!rl.success) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  const ownedPropertyIds = await getOwnedPropertyIds(auth.user.id);
  if (ownedPropertyIds.length === 0) {
    return NextResponse.json({ items: [] satisfies PendingReviewItem[] });
  }

  const admin = createAdminClient();

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const lookbackDate = new Date(today.getTime() - LOOKBACK_DAYS * 86_400_000)
    .toISOString()
    .slice(0, 10);

  const { data, error } = await admin
    .from("booking_guests")
    .select(`
      id, first_name, last_name, full_name, is_minor,
      face_match_score, liveness_verdict, ai_verification_status,
      bookings!inner(
        id, booking_ref, status, check_in,
        rooms!inner(property_id, properties!inner(name))
      )
    `)
    .or(
      "face_verified.eq.false," +
        "ai_verification_status.in.(manual_review,rejected)," +
        `face_match_score.lt.${FACE_MATCH_THRESHOLD}`,
    )
    .in("bookings.rooms.property_id", ownedPropertyIds)
    .in("bookings.status", ["confirmed", "pending"])
    .gte("bookings.check_in", lookbackDate)
    .order("check_in", { foreignTable: "bookings", ascending: true })
    .limit(MAX_ITEMS);

  if (error) {
    console.error("[pending-reviews] query failed", error);
    return NextResponse.json({ error: "Failed to load reviews" }, { status: 500 });
  }

  type GuestRow = {
    id: string;
    first_name: string | null;
    last_name: string | null;
    full_name: string | null;
    is_minor: boolean;
    face_match_score: number | null;
    liveness_verdict: string | null;
    ai_verification_status: string;
    bookings: unknown;
  };

  const items: PendingReviewItem[] = (data as GuestRow[] | null ?? [])
    .map((row): PendingReviewItem | null => {
      const bookingNode = Array.isArray(row.bookings) ? row.bookings[0] : row.bookings;
      const booking = bookingNode as
        | {
            id: string;
            booking_ref: string;
            check_in: string;
            rooms: unknown;
          }
        | null;
      if (!booking) return null;
      const roomNode = Array.isArray(booking.rooms) ? booking.rooms[0] : booking.rooms;
      const room = roomNode as
        | { property_id: string; properties: { name?: string } | { name?: string }[] }
        | null;
      const propertyNode = room?.properties;
      const property = (Array.isArray(propertyNode) ? propertyNode[0] : propertyNode) as
        | { name?: string }
        | null;

      const guestName =
        (row.first_name && row.last_name && `${row.first_name} ${row.last_name}`) ||
        row.full_name ||
        "Guest";

      // Calendar-day difference, stable regardless of time of day AND timezone.
      // `today` is at LOCAL midnight (setHours above), so use its LOCAL date
      // components — NOT toISOString(), which converts to UTC and shifts to the
      // previous day in timezones ahead of UTC (the midnight off-by-one).
      const [cy, cm, cd] = booking.check_in.split("-").map(Number);
      const daysUntilCheckIn = Math.round(
        (Date.UTC(cy, cm - 1, cd) -
          Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())) /
          86_400_000,
      );

      const verdict = row.liveness_verdict;
      const livenessVerdict =
        verdict === "pass" || verdict === "fail" || verdict === "review" ? verdict : null;

      return {
        bookingId: booking.id,
        bookingRef: booking.booking_ref,
        guestId: row.id,
        guestName,
        propertyName: property?.name ?? "Property",
        checkIn: booking.check_in,
        daysUntilCheckIn,
        faceMatchScore: row.face_match_score,
        livenessVerdict,
        aiVerificationStatus: row.ai_verification_status,
        isMinor: row.is_minor,
      };
    })
    .filter((x): x is PendingReviewItem => x !== null);

  return NextResponse.json({ items });
}

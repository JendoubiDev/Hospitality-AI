import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { getPropertyId } from "@/lib/supabase/get-property-id";
import { createAdminClient } from "@/lib/supabase/admin";

export type ManifestStatus = "not_started" | "partial" | "complete";

export interface ArrivalItem {
  bookingId: string;
  bookingRef: string;
  guestName: string;
  guestEmail: string;
  roomName: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  checkinStatus: "pending" | "ready" | "done" | "no_show" | "cancelled";
  manifestStatus: ManifestStatus;
  guestCount: number;
  verifiedCount: number;
}

/**
 * GET /api/checkin/arrivals?date=YYYY-MM-DD
 *
 * Returns today's (or the given date's) arrivals with their check-in status
 * and manifest completion for the manager dashboard widget.
 *
 * Manifest status derivation:
 *   not_started — 0 booking_guests rows exist for the booking
 *   partial     — some guests exist but not all adults have verified/manual_uploaded docs
 *   complete    — all adult booking_guests have ai_verification_status in (verified, manual_uploaded)
 */
export async function GET(request: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;

  const { searchParams } = new URL(request.url);
  const dateParam = searchParams.get("date");
  const date = dateParam ?? new Date().toISOString().split("T")[0];

  // Validate date format
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return NextResponse.json({ error: "Invalid date format. Use YYYY-MM-DD." }, { status: 400 });
  }

  let propertyId: string;
  try {
    propertyId = await getPropertyId();
  } catch {
    return NextResponse.json({ error: "Property not found" }, { status: 404 });
  }

  const admin = createAdminClient();

  // Fetch all bookings checking in on the requested date for this property
  const { data: bookings, error: bookingsError } = await admin
    .from("bookings")
    .select(`
      id,
      booking_ref,
      check_in,
      check_out,
      checkin_status,
      adults,
      children,
      guests ( name, email ),
      rooms!inner ( name, property_id )
    `)
    .eq("rooms.property_id", propertyId)
    .eq("check_in", date)
    .neq("status", "cancelled")
    .order("check_in", { ascending: true });

  if (bookingsError) {
    console.error("[GET /api/checkin/arrivals] bookings query error:", bookingsError);
    return NextResponse.json({ error: bookingsError.message }, { status: 500 });
  }

  if (!bookings || bookings.length === 0) {
    return NextResponse.json({ arrivals: [], date });
  }

  const bookingIds = bookings.map((b) => b.id);

  // Fetch booking_guests for these bookings in a single query
  const { data: bookingGuests, error: guestsError } = await admin
    .from("booking_guests")
    .select("booking_id, guest_type, ai_verification_status")
    .in("booking_id", bookingIds);

  if (guestsError) {
    console.error("[GET /api/checkin/arrivals] booking_guests query error:", guestsError);
    return NextResponse.json({ error: guestsError.message }, { status: 500 });
  }

  // Index booking_guests by booking_id
  const guestsByBooking = new Map<string, Array<{ guest_type: string; ai_verification_status: string | null }>>();
  for (const g of bookingGuests ?? []) {
    if (!guestsByBooking.has(g.booking_id)) guestsByBooking.set(g.booking_id, []);
    guestsByBooking.get(g.booking_id)!.push({
      guest_type: g.guest_type ?? "adult",
      ai_verification_status: g.ai_verification_status,
    });
  }

  const VERIFIED_STATUSES = new Set(["verified", "manual_uploaded"]);

  function deriveManifestStatus(bookingId: string, adultCount: number): ManifestStatus {
    const guests = guestsByBooking.get(bookingId);
    if (!guests || guests.length === 0) return "not_started";
    const adults = guests.filter((g) => g.guest_type !== "child");
    // If there are no adult rows but there are child rows only — treat as partial
    if (adults.length === 0) return "partial";
    const totalAdults = adultCount > 0 ? adultCount : adults.length;
    const verifiedAdults = adults.filter((g) => VERIFIED_STATUSES.has(g.ai_verification_status ?? "")).length;
    if (verifiedAdults >= totalAdults) return "complete";
    return "partial";
  }

  const arrivals: ArrivalItem[] = bookings.map((b) => {
    const checkIn = b.check_in as string;
    const checkOut = b.check_out as string;
    const nights = Math.round(
      (new Date(checkOut).getTime() - new Date(checkIn).getTime()) / 86_400_000
    );
    const adultCount = (b.adults as number | null) ?? 1;
    const guests = guestsByBooking.get(b.id) ?? [];
    const verifiedCount = guests.filter(
      (g) => VERIFIED_STATUSES.has(g.ai_verification_status ?? "")
    ).length;

    const guestName = (b.guests as { name?: string } | null)?.name ?? "Guest";
    const guestEmail = (b.guests as { email?: string } | null)?.email ?? "";
    const roomName = (b.rooms as { name?: string } | null)?.name ?? "Room";

    return {
      bookingId: b.id,
      bookingRef: b.booking_ref as string,
      guestName,
      guestEmail,
      roomName,
      checkIn,
      checkOut,
      nights,
      checkinStatus: (b.checkin_status as ArrivalItem["checkinStatus"]) ?? "pending",
      manifestStatus: deriveManifestStatus(b.id, adultCount),
      guestCount: adultCount + ((b.children as number | null) ?? 0),
      verifiedCount,
    };
  });

  return NextResponse.json({ arrivals, date });
}

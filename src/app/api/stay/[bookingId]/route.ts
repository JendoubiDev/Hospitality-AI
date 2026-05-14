import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { validateGuideToken } from "@/lib/guide-token";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ bookingId: string }> }
) {
  try {
    const { bookingId } = await params;

    // Reuse the same HMAC booking-level token as /api/guide — same secret,
    // same signing scheme, just bound to a different path (/stay vs /guide).
    const token = request.nextUrl.searchParams.get("token");
    if (!token || !validateGuideToken(bookingId, token)) {
      return NextResponse.json(
        { error: "Invalid or expired stay portal link" },
        { status: 401 },
      );
    }

    const supabase = createAdminClient();

    // Booking with room + guest (booker)
    const { data: booking, error: bookingError } = await supabase
      .from("bookings")
      .select(
        "*, rooms(id, name, type, property_id, photos), guests(id, name, email)",
      )
      .eq("id", bookingId)
      .single();

    if (bookingError || !booking) {
      return NextResponse.json({ error: "Booking not found" }, { status: 404 });
    }

    const room = booking.rooms as {
      id: string;
      name: string;
      type: string;
      property_id: string;
      photos: string[];
    } | null;

    const propertyId = room?.property_id;
    if (!propertyId) {
      return NextResponse.json({ error: "Booking not found" }, { status: 404 });
    }

    // Property with access_info (migration 073 column)
    const { data: property } = await supabase
      .from("properties")
      .select("name, address, settings, photos, access_info")
      .eq("id", propertyId)
      .single();

    const settings = (property?.settings || {}) as Record<string, unknown>;
    const guest = booking.guests as { id: string; name: string; email: string } | null;

    // Access code gate: only expose if access_info_sent_at IS NOT NULL
    const accessInfoSentAt: string | null = booking.access_info_sent_at ?? null;
    const rawAccessInfo = (property?.access_info ?? null) as {
      code?: string;
      instructions?: string;
    } | null;

    const accessCode: string | null =
      accessInfoSentAt && rawAccessInfo?.code ? rawAccessInfo.code : null;
    const accessInstructions: string | null =
      accessInfoSentAt && rawAccessInfo?.instructions
        ? rawAccessInfo.instructions
        : null;

    // Manifest state — find the booker's booking_guests row (first adult,
    // preferring the row whose email matches the CRM guest).
    let manifestStatus: "not_started" | "partial" | "complete" = "not_started";
    let manifestLink: string | null = null;

    const bookerEmail = guest?.email ?? null;

    // Fetch all adult guests for this booking ordered by creation date so the
    // booker (first adult added) comes first when emails don't match.
    const { data: bookingGuests } = await supabase
      .from("booking_guests")
      .select(
        "id, is_minor, email, doc_upload_token, ai_verification_status, document_id",
      )
      .eq("booking_id", bookingId)
      .eq("is_minor", false)
      .order("created_at", { ascending: true });

    if (bookingGuests && bookingGuests.length > 0) {
      // Prefer exact email match, fall back to first adult row
      const bookerRow =
        bookingGuests.find(
          (g) => bookerEmail && g.email?.toLowerCase() === bookerEmail.toLowerCase(),
        ) ?? bookingGuests[0];

      // Derive manifest status from all adult guests
      const totalAdults = bookingGuests.length;
      const completedAdults = bookingGuests.filter(
        (g) => g.document_id !== null,
      ).length;

      if (completedAdults === 0) {
        manifestStatus = "not_started";
      } else if (completedAdults < totalAdults) {
        manifestStatus = "partial";
      } else {
        manifestStatus = "complete";
      }

      // Build manifest link only if there is still action to take
      if (manifestStatus !== "complete" && bookerRow.doc_upload_token) {
        const baseUrl =
          process.env.NEXT_PUBLIC_SITE_URL || "https://bedly.io";
        manifestLink = `${baseUrl}/guest-doc/${bookerRow.doc_upload_token}`;
      }
    }

    const checkIn: string = booking.check_in;
    const checkOut: string = booking.check_out;
    const nights = Math.round(
      (new Date(checkOut).getTime() - new Date(checkIn).getTime()) / 86400000,
    );

    // Wi-Fi — mirror the /api/guide gate: only after check-in date
    const today = new Date().toISOString().split("T")[0];
    const checkedIn = checkIn <= today;

    return NextResponse.json({
      bookingRef: booking.booking_ref,
      checkIn,
      checkOut,
      nights,
      guestName: guest?.name || "Guest",
      roomName: room?.name || "Room",
      propertyName: property?.name || "Property",
      propertyAddress: property?.address || "",
      brandColor:
        typeof settings.brandColor === "string" ? settings.brandColor : null,
      logoUrl: typeof settings.logoUrl === "string" ? settings.logoUrl : null,

      // Check-in state
      checkinStatus: (booking.checkin_status ?? "pending") as
        | "pending"
        | "ready"
        | "done"
        | "no_show"
        | "cancelled",
      accessInfoSentAt,
      accessCode,
      accessInstructions,

      // Manifest state
      manifestStatus,
      manifestLink,

      // Stay info
      wifiName: checkedIn ? ((settings.wifiName as string) ?? null) : null,
      wifiPassword: checkedIn
        ? ((settings.wifiPassword as string) ?? null)
        : null,
      houseRules: (settings.houseRules as string) ?? null,
      localTips: (settings.localTips as string) ?? null,
      checkInTime: (settings.checkInTime as string) ?? "15:00",
      checkOutTime: (settings.checkOutTime as string) ?? "11:00",
      hostPhone: (settings.hostPhone as string) ?? null,
      emergencyContact: (settings.emergencyContact as string) ?? null,
    });
  } catch (err) {
    console.error("[api/stay GET]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

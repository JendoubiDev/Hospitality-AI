import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { validateGuideToken } from "@/lib/guide-token";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ bookingId: string }> }
) {
  try {
    const { bookingId } = await params;

    // C-03: Require a valid signed token — booking UUIDs are not secrets
    const token = request.nextUrl.searchParams.get("token");
    if (!token || !validateGuideToken(bookingId, token)) {
      return NextResponse.json({ error: "Invalid or expired guide link" }, { status: 401 });
    }

    // Use admin client since this is token-authenticated (not session-authenticated)
    const supabase = createAdminClient();

    // Fetch booking with room and guest
    const { data: booking, error: bookingError } = await supabase
      .from("bookings")
      .select("*, rooms(id, name, type, amenities, photos, description, property_id), guests(name, email)")
      .eq("id", bookingId)
      .single();

    if (bookingError || !booking) {
      return NextResponse.json({ error: "Booking not found" }, { status: 404 });
    }

    const room = booking.rooms as { id: string; name: string; type: string; amenities: string[]; photos: string[]; description: string | null; property_id: string } | null;

    // C-03: Scope property query to the booking's room — not an arbitrary .limit(1)
    const propertyId = room?.property_id;
    if (!propertyId) {
      return NextResponse.json({ error: "Booking not found" }, { status: 404 });
    }

    const { data: property } = await supabase
      .from("properties")
      .select("name, address, description, settings, photos")
      .eq("id", propertyId)
      .single();

    const settings = (property?.settings || {}) as Record<string, unknown>;
    const guest = booking.guests as { name: string; email: string } | null;

    // C-03: Only include Wi-Fi password if the guest has already checked in
    const today = new Date().toISOString().split("T")[0];
    const checkedIn = booking.check_in <= today;

    return NextResponse.json({
      propertyName: property?.name || "Property",
      propertyAddress: property?.address || "",
      propertyPhoto: (property?.photos as string[])?.[0] || null,
      guestName: guest?.name || "Guest",
      roomName: room?.name || "Room",
      roomType: room?.type || "",
      roomAmenities: room?.amenities || [],
      roomPhoto: room?.photos?.[0] || null,
      roomDescription: room?.description || "",
      checkIn: booking.check_in,
      checkOut: booking.check_out,
      bookingRef: booking.booking_ref,
      checkInTime: (settings.checkInTime as string) || "15:00",
      checkOutTime: (settings.checkOutTime as string) || "11:00",
      houseRules: (settings.houseRules as string) || "",
      wifiName: checkedIn ? ((settings.wifiName as string) || "") : "",
      wifiPassword: checkedIn ? ((settings.wifiPassword as string) || "") : "",
      localTips: (settings.localTips as string) || "",
      emergencyContact: (settings.emergencyContact as string) || "",
      hostPhone: (settings.hostPhone as string) || "",
      // Branding — surfaced so the guide page can apply the host's
      // primary color via BrandStyleOverride. Both null when not set.
      brandColor: typeof settings.brandColor === "string" ? settings.brandColor : null,
      logoUrl: typeof settings.logoUrl === "string" ? settings.logoUrl : null,
    });
  } catch (err) {
    console.error("[api/guide GET]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

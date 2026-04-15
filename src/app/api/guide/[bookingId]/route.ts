import { NextRequest, NextResponse } from "next/server";
import { createApiClient } from "@/lib/supabase/api-client";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ bookingId: string }> }
) {
  try {
    const { bookingId } = await params;
    const supabase = await createApiClient();

    // Fetch booking with room and guest
    const { data: booking, error: bookingError } = await supabase
      .from("bookings")
      .select("*, rooms(name, type, amenities, photos, description, property_id), guests(name, email)")
      .eq("id", bookingId)
      .single();

    if (bookingError || !booking) {
      return NextResponse.json({ error: "Booking not found" }, { status: 404 });
    }

    // Fetch property settings using the room's property_id
    const roomData = booking.rooms as { property_id?: string } | null;
    const propertyId = roomData?.property_id;

    let propertyQuery = supabase
      .from("properties")
      .select("name, address, description, settings, photos");

    if (propertyId) {
      propertyQuery = propertyQuery.eq("id", propertyId);
    }

    const { data: property } = await propertyQuery.limit(1).single();

    const settings = (property?.settings || {}) as Record<string, unknown>;
    const room = booking.rooms as { name: string; type: string; amenities: string[]; photos: string[]; description: string | null } | null;
    const guest = booking.guests as { name: string; email: string } | null;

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
      wifiName: (settings.wifiName as string) || "",
      wifiPassword: (settings.wifiPassword as string) || "",
      localTips: (settings.localTips as string) || "",
      emergencyContact: (settings.emergencyContact as string) || "",
      hostPhone: (settings.hostPhone as string) || "",
    });
  } catch (err) {
    console.error("[api/guide GET]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { getOwnedPropertyIds } from "@/lib/supabase/get-property-id";
import { generateAgreementPdf } from "@/lib/agreements/generate-pdf";
import { DEFAULT_TEMPLATES } from "@/lib/agreements/templates";

// Returns the booking's actual property_id when it belongs to one of the
// caller's owned properties; null otherwise. Using .in() instead of a
// single-property equality check so multi-property hosts (Andrea: 3 props,
// Giuseppe: 2 props) don't get 404 when accessing a booking on a sibling
// property. See #228.
async function resolveBookingProperty(bookingId: string, ownedIds: string[]): Promise<string | null> {
  const admin = createAdminClient();
  const { data } = await admin
    .from("bookings")
    .select("id, rooms!inner(property_id)")
    .eq("id", bookingId)
    .in("rooms.property_id", ownedIds)
    .maybeSingle();
  if (!data) return null;
  const room = data.rooms as { property_id: string } | { property_id: string }[] | null;
  return (Array.isArray(room) ? room[0]?.property_id : room?.property_id) ?? null;
}

// GET — fetch agreement for a booking (manager only, scoped to owned properties)
export async function GET(request: NextRequest) {
  const bookingId = request.nextUrl.searchParams.get("bookingId");
  if (!bookingId) {
    return NextResponse.json({ error: "Missing bookingId" }, { status: 400 });
  }

  const auth = await requireAuth();
  if (auth.error) return auth.error;
  const { user } = auth;

  const ownedIds = await getOwnedPropertyIds(user.id);
  const propertyId = await resolveBookingProperty(bookingId, ownedIds);
  if (!propertyId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const supabase = createAdminClient();
  const { data } = await supabase
    .from("rental_agreements")
    .select("*")
    .eq("booking_id", bookingId)
    .eq("property_id", propertyId)
    .single();

  if (!data) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(data);
}

// POST — generate agreement for a booking
export async function POST(request: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  const { user } = auth;

  const body = await request.json();
  const { bookingId } = body;

  if (!bookingId) {
    return NextResponse.json({ error: "Missing bookingId" }, { status: 400 });
  }

  const ownedIds = await getOwnedPropertyIds(user.id);
  const propertyId = await resolveBookingProperty(bookingId, ownedIds);
  if (!propertyId) {
    return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  }

  const supabase = createAdminClient();

  // Check if agreement already exists
  const { data: existing } = await supabase
    .from("rental_agreements")
    .select("id")
    .eq("booking_id", bookingId)
    .single();

  if (existing) {
    return NextResponse.json({ error: "Agreement already exists", id: existing.id }, { status: 409 });
  }

  // Get booking details
  const { data: booking, error: bookingErr } = await supabase
    .from("bookings")
    .select("*, guests(name, email), rooms(name, property_id)")
    .eq("id", bookingId)
    .single();

  if (bookingErr || !booking) {
    return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  }

  const guest = Array.isArray(booking.guests) ? booking.guests[0] : booking.guests;
  const room = Array.isArray(booking.rooms) ? booking.rooms[0] : booking.rooms;

  // Get property details + agreement template
  const { data: property } = await supabase
    .from("properties")
    .select("name, address, settings")
    .eq("id", propertyId)
    .single();

  const settings = (property?.settings || {}) as Record<string, unknown>;
  const locale = (settings.language as string) || "en";
  const customTemplate = settings.agreement_template as string | undefined;
  const templateText = customTemplate || DEFAULT_TEMPLATES[locale] || DEFAULT_TEMPLATES.en;

  const nights = Math.round(
    (new Date(booking.check_out).getTime() - new Date(booking.check_in).getTime()) / (1000 * 60 * 60 * 24)
  );

  // Generate PDF
  const pdfBuffer = await generateAgreementPdf({
    propertyName: property?.name || "Property",
    propertyAddress: property?.address || "",
    guestName: guest?.name || "Guest",
    guestEmail: guest?.email || "",
    roomName: room?.name || "Room",
    checkIn: booking.check_in,
    checkOut: booking.check_out,
    nights,
    total: booking.total || 0,
    bookingRef: booking.booking_ref || bookingId,
    agreementText: templateText,
  });

  // Upload PDF to Supabase Storage
  const fileName = `agreements/${propertyId}/${bookingId}.pdf`;
  await supabase.storage
    .from("documents")
    .upload(fileName, pdfBuffer, {
      contentType: "application/pdf",
      upsert: true,
    });

  // Store file path (not public URL — bucket is private)
  // Create agreement record
  const { data: agreement, error: insertErr } = await supabase
    .from("rental_agreements")
    .insert({
      booking_id: bookingId,
      property_id: propertyId,
      template_snapshot: templateText,
      pdf_url: fileName,
      status: "pending",
    })
    .select()
    .single();

  if (insertErr) {
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }

  return NextResponse.json(agreement);
}

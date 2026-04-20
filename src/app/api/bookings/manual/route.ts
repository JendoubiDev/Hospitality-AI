import { randomBytes } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { manualBookingSchema } from "@/lib/validations";
import { readPolicy } from "@/lib/cancellation-policy";

export async function POST(request: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  const { supabase } = auth;

  const body = await request.json();
  const parsed = manualBookingSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 });
  }

  const { guest_name, guest_email, guest_phone, room_id, check_in, check_out, channel, total } = parsed.data;

  // Upsert guest by email
  const { data: existingGuest } = await supabase
    .from("guests")
    .select("*")
    .eq("email", guest_email)
    .single();

  let guestId: string;

  if (existingGuest) {
    await supabase
      .from("guests")
      .update({ visits_count: (existingGuest.visits_count || 0) + 1, last_stay: check_in })
      .eq("id", existingGuest.id);
    guestId = existingGuest.id;
  } else {
    const { data: newGuest, error: guestError } = await supabase
      .from("guests")
      .insert({ name: guest_name, email: guest_email, phone: guest_phone || null, language: "en", visits_count: 1, last_stay: check_in })
      .select()
      .single();

    if (guestError || !newGuest) {
      return NextResponse.json({ error: "Failed to create guest" }, { status: 500 });
    }
    guestId = newGuest.id;
  }

  // H-02: Use CSPRNG — Math.random() yields only ~9,000 values, enabling PII enumeration
  const ref = `CG-${randomBytes(4).toString("hex").toUpperCase()}`;

  // Check availability: no overlapping bookings on the same room
  const { data: overlap } = await supabase
    .from("bookings")
    .select("id")
    .eq("room_id", room_id)
    .in("status", ["confirmed", "checked-in", "pending"])
    .lt("check_in", check_out)
    .gt("check_out", check_in)
    .limit(1);
  if (overlap && overlap.length > 0) {
    return NextResponse.json({ error: "Room is not available for the selected dates" }, { status: 409 });
  }

  // Snapshot the property's current cancellation policy onto the booking
  const { data: room } = await supabase
    .from("rooms")
    .select("property_id")
    .eq("id", room_id)
    .single();
  let policySnapshot: unknown = null;
  if (room?.property_id) {
    const { data: prop } = await supabase
      .from("properties")
      .select("settings")
      .eq("id", room.property_id)
      .single();
    policySnapshot = readPolicy((prop?.settings || {}) as Record<string, unknown>);
  }

  const { data: booking, error: bookingError } = await supabase
    .from("bookings")
    .insert({
      booking_ref: ref,
      room_id,
      guest_id: guestId,
      check_in,
      check_out,
      status: "confirmed",
      total: Number(total),
      paid: 0,
      extras: [],
      channel: channel || "direct",
      cancellation_policy_snapshot: policySnapshot,
    })
    .select()
    .single();

  if (bookingError || !booking) {
    return NextResponse.json({ error: bookingError?.message || "Failed to create booking" }, { status: 500 });
  }

  return NextResponse.json(booking);
}

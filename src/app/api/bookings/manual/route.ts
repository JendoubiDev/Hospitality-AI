import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: NextRequest) {
  const body = await request.json();
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  const { supabase } = auth;

  const { guest_name, guest_email, guest_phone, room_id, check_in, check_out, channel, total, notes } = body;

  if (!guest_name || !guest_email || !room_id || !check_in || !check_out || !total) {
    return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
  }

  if (!EMAIL_REGEX.test(guest_email)) {
    return NextResponse.json({ error: "Invalid email address" }, { status: 400 });
  }

  if (Number(total) <= 0) {
    return NextResponse.json({ error: "Total must be greater than 0" }, { status: 400 });
  }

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

  // Generate booking ref
  const ref = `CG-${Math.floor(1000 + Math.random() * 9000)}`;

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
    })
    .select()
    .single();

  if (bookingError || !booking) {
    return NextResponse.json({ error: bookingError?.message || "Failed to create booking" }, { status: 500 });
  }

  return NextResponse.json(booking);
}

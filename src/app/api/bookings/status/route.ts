import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { bookingStatusSchema } from "@/lib/validations";

export async function GET(request: NextRequest) {
  const ref = request.nextUrl.searchParams.get("ref");
  if (!ref) {
    return NextResponse.json({ error: "Missing ref" }, { status: 400 });
  }

  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("bookings")
    .select("booking_ref, check_in, check_out, total, status, paid, guest:guests(name, email), room:rooms(name, property_id)")
    .eq("booking_ref", ref)
    .single();

  if (error || !data) {
    return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const guestRaw = data.guest as any;
  const guest = Array.isArray(guestRaw) ? guestRaw[0] : guestRaw;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const roomRaw = data.room as any;
  const room = Array.isArray(roomRaw) ? roomRaw[0] : roomRaw;

  // Get VAT rate from property settings
  let vatRate = 0;
  if (room?.property_id) {
    const { data: prop } = await supabase
      .from("properties")
      .select("settings")
      .eq("id", room.property_id)
      .single();
    vatRate = (prop?.settings as { vatRate?: number })?.vatRate || 0;
  }

  const checkIn = data.check_in as string;
  const checkOut = data.check_out as string;
  const nights = Math.round(
    (new Date(checkOut).getTime() - new Date(checkIn).getTime()) / (1000 * 60 * 60 * 24)
  );

  return NextResponse.json({
    booking_ref: data.booking_ref,
    room_name: room?.name || "Room",
    check_in: checkIn,
    check_out: checkOut,
    guest_name: guest?.name || "",
    guest_email: guest?.email || "",
    total: data.paid || data.total || 0,
    nights,
    status: data.status,
    vat_rate: vatRate,
  });
}

export async function PATCH(request: NextRequest) {
  const auth = await requireAuth();
  if (auth.error) return auth.error;
  const { supabase } = auth;

  const body = await request.json();
  const parsed = bookingStatusSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 });
  }

  const { id, ...updates } = parsed.data;
  const allowed: Record<string, unknown> = {};
  if (updates.status) allowed.status = updates.status;
  if (updates.check_out) allowed.check_out = updates.check_out;
  if (updates.check_in) allowed.check_in = updates.check_in;

  const { error } = await supabase.from("bookings").update(allowed).eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ success: true });
}

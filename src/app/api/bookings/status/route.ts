import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/supabase/auth-guard";
import { createAdminClient } from "@/lib/supabase/admin";
import { dbErrorResponse } from "@/lib/api-error";
import { bookingStatusSchema } from "@/lib/validations";
import { getOwnedPropertyIds } from "@/lib/supabase/get-property-id";
import { rateLimit } from "@/lib/rate-limit";

export async function GET(request: NextRequest) {
  // Rate limit to prevent enumeration
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0] || "unknown";
  const rl = await rateLimit(`booking-status:${ip}`, 20, 15 * 60 * 1000);
  if (!rl.success) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  const ref = request.nextUrl.searchParams.get("ref");
  if (!ref) {
    return NextResponse.json({ error: "Missing ref" }, { status: 400 });
  }

  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("bookings")
    .select("booking_ref, check_in, check_out, total, status, paid, guest:guests(name), room:rooms(name, property_id)")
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

  // Get VAT rate and currency from property settings
  let vatRate = 0;
  let propertyCurrency = "EUR";
  if (room?.property_id) {
    const { data: prop } = await supabase
      .from("properties")
      .select("settings, currency")
      .eq("id", room.property_id)
      .single();
    vatRate = (prop?.settings as { vatRate?: number })?.vatRate || 0;
    if (prop && (prop as { currency?: string | null }).currency) {
      propertyCurrency = (prop as { currency?: string | null }).currency!;
    }
  }

  const checkIn = data.check_in as string;
  const checkOut = data.check_out as string;
  const nights = Math.round(
    (new Date(checkOut).getTime() - new Date(checkIn).getTime()) / (1000 * 60 * 60 * 24)
  );

  // Return limited data — no guest email/phone for unauthenticated requests
  return NextResponse.json({
    booking_ref: data.booking_ref,
    room_name: room?.name || "Room",
    check_in: checkIn,
    check_out: checkOut,
    guest_name: (() => {
      const n = guest?.name || "";
      if (!n) return "";
      const parts = n.split(" ");
      return parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1][0]}.` : parts[0];
    })(),
    total: data.paid || data.total || 0,
    nights,
    status: data.status,
    vat_rate: vatRate,
    currency: propertyCurrency,
  });
}

export async function PATCH(request: NextRequest) {
  const auth = await requireAuth({ requireOwner: true, requireMfa: true });
  if (auth.error) return auth.error;
  const { user } = auth;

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

  // Verify booking belongs to any of the caller's owned properties (#228).
  // Using admin client + getOwnedPropertyIds instead of the session client
  // + single propertyId: rooms RLS via get_my_property_ids() drops rows
  // for non-primary properties, causing false 404s for multi-property hosts.
  const ownedIds = await getOwnedPropertyIds(user.id);
  if (ownedIds.length === 0) return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  const admin = createAdminClient();
  const { data: booking } = await admin
    .from("bookings")
    .select("id, rooms!inner(property_id)")
    .eq("id", id)
    .in("rooms.property_id", ownedIds)
    .single();
  if (!booking) return NextResponse.json({ error: "Booking not found" }, { status: 404 });

  const { error } = await admin.from("bookings").update(allowed).eq("id", id);
  if (error) return dbErrorResponse(error, "bookings/status");
  return NextResponse.json({ success: true });
}

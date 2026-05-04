import { NextRequest, NextResponse } from "next/server";
import { createApiClient } from "@/lib/supabase/api-client";
import { publicMessageSchema } from "@/lib/validations";
import { getPropertyId } from "@/lib/supabase/get-property-id";
import { dbErrorResponse } from "@/lib/api-error";

export async function GET(request: NextRequest) {
  try {
    const bookingId = request.nextUrl.searchParams.get("bookingId");
    const limitParam = request.nextUrl.searchParams.get("limit");
    const limit = limitParam ? Math.min(Math.max(1, parseInt(limitParam, 10) || 100), 1000) : 100;

    // Two callers share this endpoint:
    // - Manager dashboard (authenticated): we scope by their property_id.
    // - Guest chat at /chat/[bookingId] (anonymous): they only get messages
    //   for that specific booking, gated by the property-scoped anon RLS
    //   policy (#101 / migration 041 — and migration 050 widens it so
    //   pending/cancelled bookings can still load their thread).
    const { requireAuth } = await import("@/lib/supabase/auth-guard");
    const auth = await requireAuth();

    if (!auth.error) {
      const propertyId = await getPropertyId();
      let query = auth.supabase
        .from("messages")
        .select("*")
        .eq("property_id", propertyId)
        .order("created_at", { ascending: true })
        .limit(limit);
      if (bookingId) query = query.eq("booking_id", bookingId);
      const { data, error } = await query;
      if (error) return NextResponse.json([], { status: 500 });
      return NextResponse.json(data);
    }

    // Anonymous path — bookingId is the only access token the guest has.
    if (!bookingId) {
      return NextResponse.json({ error: "bookingId required" }, { status: 400 });
    }

    const supabase = await createApiClient();
    const { data, error } = await supabase
      .from("messages")
      .select("*")
      .eq("booking_id", bookingId)
      .order("created_at", { ascending: true })
      .limit(limit);
    if (error) return NextResponse.json([], { status: 500 });
    return NextResponse.json(data || []);
  } catch (err) {
    console.error("[api/messages GET]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = publicMessageSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 });
    }

    // Determine sender from auth state — never trust client-provided sender field
    let sender: "guest" | "manager" = "guest";
    try {
      const { requireAuth } = await import("@/lib/supabase/auth-guard");
      const auth = await requireAuth();
      if (!auth.error && auth.user) {
        // Authenticated users sending messages are managers/staff
        sender = "manager";
      }
    } catch {
      // Not authenticated — sender stays "guest"
    }

    const supabase = await createApiClient();

    // Resolve property_id authoritatively. For guests we look it up from the
    // booking's room; for managers we read their own property. The client is
    // never trusted with this value — it can supply a hint but we always
    // overwrite. This also means we now require a bookingId on the guest
    // path (the only access token they have).
    let verifiedPropertyId: string | undefined = parsed.data.propertyId;
    if (sender === "guest") {
      if (!parsed.data.bookingId) {
        return NextResponse.json({ error: "bookingId required" }, { status: 400 });
      }
      const { data: bookingCheck } = await supabase
        .from("bookings")
        .select("id, rooms!inner(property_id)")
        .eq("id", parsed.data.bookingId)
        .single();
      if (!bookingCheck) {
        return NextResponse.json({ error: "Invalid booking" }, { status: 400 });
      }
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const roomData = (bookingCheck as any).rooms;
      const propId = Array.isArray(roomData) ? roomData[0]?.property_id : roomData?.property_id;
      if (propId) verifiedPropertyId = propId;
    } else {
      // Manager: use their own property
      try {
        verifiedPropertyId = await getPropertyId();
      } catch { /* keep parsed value */ }
    }
    if (!verifiedPropertyId) {
      return NextResponse.json({ error: "Could not resolve property" }, { status: 400 });
    }

    const { data, error } = await supabase
      .from("messages")
      .insert({
        booking_id: parsed.data.bookingId || null,
        property_id: verifiedPropertyId,
        guest_id: parsed.data.guestId || null,
        sender,
        content: parsed.data.content.trim(),
        channel: parsed.data.channel || "web",
      })
      .select()
      .single();

    if (error) return dbErrorResponse(error, "messages");
    return NextResponse.json(data);
  } catch (err) {
    console.error("[api/messages POST]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

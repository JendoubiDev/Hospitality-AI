import { NextRequest, NextResponse } from "next/server";
import { createApiClient } from "@/lib/supabase/api-client";

const VALID_SENDERS = ["guest", "manager", "ai"];

export async function GET(request: NextRequest) {
  const bookingId = request.nextUrl.searchParams.get("bookingId");
  const propertyId = request.nextUrl.searchParams.get("propertyId");
  const limitParam = request.nextUrl.searchParams.get("limit");
  const limit = limitParam ? Math.min(Math.max(1, parseInt(limitParam, 10) || 100), 1000) : 100;
  const supabase = await createApiClient();

  let query = supabase.from("messages").select("*").order("created_at", { ascending: true }).limit(limit);

  if (bookingId) query = query.eq("booking_id", bookingId);
  else if (propertyId) query = query.eq("property_id", propertyId);
  else return NextResponse.json([]);

  const { data, error } = await query;
  if (error) return NextResponse.json([], { status: 500 });
  return NextResponse.json(data);
}

export async function POST(request: NextRequest) {
  const body = await request.json();

  // Validate required fields
  if (!body.content || typeof body.content !== "string" || !body.content.trim()) {
    return NextResponse.json({ error: "Content must be a non-empty string" }, { status: 400 });
  }

  if (!body.sender || !VALID_SENDERS.includes(body.sender)) {
    return NextResponse.json({ error: "Sender must be one of: guest, manager, ai" }, { status: 400 });
  }

  if (!body.propertyId || typeof body.propertyId !== "string") {
    return NextResponse.json({ error: "propertyId is required" }, { status: 400 });
  }

  const supabase = await createApiClient();

  const { data, error } = await supabase
    .from("messages")
    .insert({
      booking_id: body.bookingId || null,
      property_id: body.propertyId,
      guest_id: body.guestId || null,
      sender: body.sender,
      content: body.content.trim(),
      channel: body.channel || "web",
    })
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data);
}

import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function GET(request: NextRequest) {
  const bookingId = request.nextUrl.searchParams.get("bookingId");
  const propertyId = request.nextUrl.searchParams.get("propertyId");
  const supabase = createAdminClient();

  let query = supabase.from("messages").select("*").order("created_at", { ascending: true });

  if (bookingId) query = query.eq("booking_id", bookingId);
  else if (propertyId) query = query.eq("property_id", propertyId);
  else return NextResponse.json([]);

  const { data, error } = await query;
  if (error) return NextResponse.json([], { status: 500 });
  return NextResponse.json(data);
}

export async function POST(request: NextRequest) {
  const body = await request.json();
  const supabase = createAdminClient();

  const { data, error } = await supabase
    .from("messages")
    .insert({
      booking_id: body.bookingId || null,
      property_id: body.propertyId,
      guest_id: body.guestId || null,
      sender: body.sender,
      content: body.content,
      channel: body.channel || "web",
    })
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data);
}

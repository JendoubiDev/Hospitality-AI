import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

// POST — guest accepts the rental agreement
export async function POST(request: NextRequest) {
  const body = await request.json();
  const { bookingId, method } = body;

  if (!bookingId) {
    return NextResponse.json({ error: "Missing bookingId" }, { status: 400 });
  }

  const supabase = createAdminClient();

  // Find the agreement
  const { data: agreement, error } = await supabase
    .from("rental_agreements")
    .select("id, status")
    .eq("booking_id", bookingId)
    .single();

  if (error || !agreement) {
    return NextResponse.json({ error: "Agreement not found" }, { status: 404 });
  }

  if (agreement.status === "accepted") {
    return NextResponse.json({ message: "Already accepted", id: agreement.id });
  }

  // Get IP and user agent from request
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0] || request.headers.get("x-real-ip") || "unknown";
  const userAgent = request.headers.get("user-agent") || "unknown";

  // Update agreement
  const { error: updateErr } = await supabase
    .from("rental_agreements")
    .update({
      status: "accepted",
      accepted_at: new Date().toISOString(),
      accepted_ip: ip,
      accepted_user_agent: userAgent.slice(0, 500),
      accepted_method: method || "guide",
      updated_at: new Date().toISOString(),
    })
    .eq("id", agreement.id);

  if (updateErr) {
    return NextResponse.json({ error: updateErr.message }, { status: 500 });
  }

  return NextResponse.json({ success: true, id: agreement.id });
}

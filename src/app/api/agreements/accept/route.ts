import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { validateGuideToken } from "@/lib/guide-token";
import { rateLimit } from "@/lib/rate-limit";

// POST — guest accepts the rental agreement (via signed guide token)
export async function POST(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0] || "unknown";
  const rl = await rateLimit(`agreement-accept:${ip}`, 10, 15 * 60 * 1000);
  if (!rl.success) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  const body = await request.json();
  const { bookingId, token, method } = body;

  if (!bookingId || !token) {
    return NextResponse.json({ error: "Missing bookingId or token" }, { status: 400 });
  }

  if (!validateGuideToken(bookingId, token)) {
    return NextResponse.json({ error: "Invalid or expired token" }, { status: 401 });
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
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }

  return NextResponse.json({ success: true, id: agreement.id });
}

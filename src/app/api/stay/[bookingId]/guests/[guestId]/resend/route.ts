import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { validateGuideToken } from "@/lib/guide-token";
import { generateBookingGuestToken } from "@/lib/booking-guests/token";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ bookingId: string; guestId: string }> },
) {
  const { bookingId, guestId } = await params;

  const token = request.nextUrl.searchParams.get("token");
  if (!token || !validateGuideToken(bookingId, token)) {
    return NextResponse.json(
      { error: "Invalid or expired stay portal link" },
      { status: 401 },
    );
  }

  const admin = createAdminClient();

  const { data: target } = await admin
    .from("booking_guests")
    .select("id, booking_id, email, is_minor")
    .eq("id", guestId)
    .maybeSingle();
  if (!target || target.booking_id !== bookingId) {
    return NextResponse.json({ error: "Guest not found in this booking" }, { status: 404 });
  }
  if (target.is_minor) {
    return NextResponse.json(
      { error: "Minors are filled by the booker — no upload link to send" },
      { status: 400 },
    );
  }

  const { token: newToken, expiresAt } = generateBookingGuestToken(guestId);
  const { error: updateErr } = await admin
    .from("booking_guests")
    .update({
      doc_upload_token: newToken,
      doc_upload_token_expires_at: expiresAt.toISOString(),
      // Reset booker_notified_at so the cron may email again if needed.
      booker_notified_at: null,
    })
    .eq("id", guestId);
  if (updateErr) {
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    token: newToken,
    expiresAt: expiresAt.toISOString(),
  });
}

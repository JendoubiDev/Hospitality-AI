import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { validateGuideToken } from "@/lib/guide-token";
import { rateLimit } from "@/lib/rate-limit";
import { ensureCompanionPlaceholders } from "@/lib/booking-guests/placeholders";

/**
 * GET /api/stay/[bookingId]/guest-links?token=<HMAC>
 *
 * Returns the doc_upload_token + verification status for every non-booker
 * adult guest on this booking. Used by the wizard's StepShare screen so the
 * booker can copy/share per-guest links.
 *
 * Auth: HMAC guide token (same scheme as /api/stay/[bookingId] GET).
 * Only exposes tokens for guests belonging to this bookingId — the booker
 * already holds the guide token so sharing their guests' upload links is
 * authorised.
 */
/**
 * @deprecated Use GET /api/stay/[bookingId]/guests instead. The new endpoint
 * is the single source of truth for the booker dashboard — it returns a
 * structured payload (`{ booker, companions, allComplete }`) with derived
 * state per row. This endpoint is kept responding for one release window so
 * any cached frontend builds don't 404; it will be removed afterwards.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ bookingId: string }> },
) {
  const { bookingId } = await params;
  console.warn(
    "[guest-links] DEPRECATED endpoint used. Use GET /api/stay/[bookingId]/guests. " +
      "Removal scheduled after the dashboard is stable on prod.",
  );

  const token = request.nextUrl.searchParams.get("token");
  if (!token || !validateGuideToken(bookingId, token)) {
    return NextResponse.json({ error: "Invalid or expired stay portal link" }, { status: 401 });
  }

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0] || "unknown";
  const rl = await rateLimit(`guest-links:${bookingId}:${ip}`, 60, 60 * 60 * 1000);
  if (!rl.success) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  const admin = createAdminClient();

  // Verify the booking exists, read the expected adult count.
  const { data: booking } = await admin
    .from("bookings")
    .select("id, guest_id, adults")
    .eq("id", bookingId)
    .maybeSingle();
  if (!booking) {
    return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  }

  // Lazy companion-row creation (shared with the manager booking detail).
  // See lib/booking-guests/placeholders.ts for the rationale.
  const adultCount = Math.max(1, (booking.adults as number) ?? 1);
  const expectedCompanions = adultCount - 1;
  if (expectedCompanions > 0) {
    await ensureCompanionPlaceholders(admin, bookingId, adultCount);
  }

  // Fetch all adult guests for this booking.
  // Exclude the booker (guest_id on the booking row) since they complete
  // their own ID via the main wizard — only additional guests need the link.
  const { data: guests } = await admin
    .from("booking_guests")
    .select("id, full_name, doc_upload_token, ai_verification_status, document_id, is_minor")
    .eq("booking_id", bookingId)
    .eq("is_minor", false)
    .neq("id", booking.guest_id ?? "")
    .order("created_at", { ascending: true });

  if (!guests) {
    return NextResponse.json([]);
  }

  // Cap the response at the expected companion count. We materialise N−1
  // rows; if the booker's row has also been created already, it gets
  // filtered out below by the neq() in the query (booking.guest_id) — but
  // that only catches the CRM-linked booker. Any extra placeholder beyond
  // expectedCompanions is trimmed here.
  const links = guests
    .slice(0, expectedCompanions)
    .map((g, index) => ({
      guestId: g.id,
      fullName: (g.full_name as string | null) || `Guest ${index + 2}`,
      token: g.doc_upload_token as string | null,
      status: (g.ai_verification_status as string) ?? "pending",
      alreadyUploaded: Boolean(g.document_id),
    }));

  return NextResponse.json(links, {
    headers: { "Cache-Control": "private, no-store" },
  });
}

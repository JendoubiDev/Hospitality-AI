import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { validateGuideToken } from "@/lib/guide-token";
import { rateLimit } from "@/lib/rate-limit";
import { generateBookingGuestToken } from "@/lib/booking-guests/token";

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
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ bookingId: string }> },
) {
  const { bookingId } = await params;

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

  // Lazy companion-row creation. Pre-PR #283 / PR #294, booking_guests rows
  // were only created on Step Consent (manifest PATCH). That left StepShare
  // empty when the booker arrived there, with no share links to dispatch —
  // they had to either submit their own data first or skip the screen
  // entirely. Now we materialise placeholder rows for the N−1 expected
  // non-booker adults the moment the booker visits StepShare, so they can
  // forward links to companions even before submitting consent themselves.
  const adultCount = Math.max(1, (booking.adults as number) ?? 1);
  const expectedCompanions = adultCount - 1;

  if (expectedCompanions > 0) {
    const { count: existingAdults } = await admin
      .from("booking_guests")
      .select("id", { count: "exact", head: true })
      .eq("booking_id", bookingId)
      .eq("is_minor", false);

    const missing = expectedCompanions + 1 - (existingAdults ?? 0); // +1 reserves the booker slot
    // If existingAdults already covers everyone (including the booker), missing<=0 → no-op.
    // If only some companions exist, top up the rest.
    if (missing > 0) {
      const placeholderRows = Array.from({ length: missing }).map((_, i) => ({
        booking_id: bookingId,
        full_name: `Guest ${(existingAdults ?? 0) + i + 2}`,
        is_minor: false,
        ai_verification_status: "pending" as const,
      }));
      const { data: inserted, error: insertErr } = await admin
        .from("booking_guests")
        .insert(placeholderRows)
        .select("id");
      if (insertErr) {
        console.error("[guest-links] placeholder insert failed", insertErr);
        // Continue with whatever's there — soft fail keeps the screen usable.
      } else if (inserted) {
        for (const row of inserted) {
          const { token, expiresAt } = generateBookingGuestToken(row.id as string);
          await admin
            .from("booking_guests")
            .update({
              doc_upload_token: token,
              doc_upload_token_expires_at: expiresAt.toISOString(),
            })
            .eq("id", row.id);
        }
      }
    }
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

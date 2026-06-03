import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { validateGuideToken } from "@/lib/guide-token";
import { rateLimit } from "@/lib/rate-limit";
import { ensureCompanionPlaceholders } from "@/lib/booking-guests/placeholders";
import {
  deriveGuestState,
  isGuestDone,
  type GuestState,
} from "@/lib/booking-guests/state";

type DashboardGuest = {
  id: string;
  name: string;
  isMinor: boolean;
  state: GuestState;
  link: string | null;
  linkExpiresAt: string | null;
  openedAt: string | null;
  completedAt: string | null;
  faceScore: number | null;
  livenessScore: number | null;
  // Anagraphic fields surfaced for edit pre-fill on the minor Compila io
  // modal. Adult edits route through the companion mini-wizard, which
  // fetches its own state independently.
  firstName: string | null;
  lastName: string | null;
  birthDate: string | null;
  nationality: string | null;
  sex: string | null;
};

function absLink(host: string, token: string | null): string | null {
  if (!token) return null;
  return `${host}/guest-doc/${token}`;
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ bookingId: string }> },
) {
  const { bookingId } = await params;
  const token = request.nextUrl.searchParams.get("token");
  if (!token || !validateGuideToken(bookingId, token)) {
    return NextResponse.json(
      { error: "Invalid or expired stay portal link" },
      { status: 401 },
    );
  }

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0] || "unknown";
  // 600/hour = 10/min. The dashboard polls every 15s (= 4/min) so a single
  // tab gets ~240 hits/hour; the rest is headroom for manual navigation,
  // tab refocus, and the occasional refresh. Lower than this and a tab
  // left open for an hour starts 429ing the booker.
  const rl = await rateLimit(`guests-dashboard:${bookingId}:${ip}`, 600, 60 * 60 * 1000);
  if (!rl.success) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  const admin = createAdminClient();

  const { data: booking } = await admin
    .from("bookings")
    .select("id, adults, children, guest_id, rooms(properties(name))")
    .eq("id", bookingId)
    .maybeSingle();
  if (!booking) {
    return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  }

  // Surface property name so the dashboard's share button can template the
  // WhatsApp/share message without an extra round-trip to /api/stay/[id].
  const roomNode = Array.isArray(booking.rooms) ? booking.rooms[0] : booking.rooms;
  const propsNode = roomNode && (Array.isArray((roomNode as { properties?: unknown }).properties)
    ? ((roomNode as { properties: Array<{ name?: string }> }).properties[0])
    : ((roomNode as { properties?: { name?: string } | null }).properties)) || null;
  const propertyName = (propsNode as { name?: string } | null)?.name ?? null;

  const expectedAdults = Math.max(1, (booking.adults as number) ?? 1);
  const expectedMinors = Math.max(0, (booking.children as number) ?? 0);
  if (expectedAdults > 1 || expectedMinors > 0) {
    await ensureCompanionPlaceholders(admin, bookingId, expectedAdults, expectedMinors);
  }

  const { data: rows } = await admin
    .from("booking_guests")
    .select(
      "id, full_name, first_name, last_name, sex, birth_date, nationality, is_minor, email, doc_upload_token, doc_upload_token_expires_at, link_opened_at, document_id, submitted_by, face_match_score, liveness_score, consent_given_at",
    )
    .eq("booking_id", bookingId)
    .order("created_at", { ascending: true });

  const all = (rows ?? []) as unknown as Array<{
    id: string;
    full_name: string | null;
    first_name: string | null;
    last_name: string | null;
    sex: string | null;
    birth_date: string | null;
    nationality: string | null;
    is_minor: boolean | null;
    email: string | null;
    doc_upload_token: string | null;
    doc_upload_token_expires_at: string | null;
    link_opened_at: string | null;
    document_id: string | null;
    submitted_by: string | null;
    face_match_score: number | null;
    liveness_score: number | null;
    consent_given_at: string | null;
  }>;

  // Origin used for absolute share links.
  const origin = (() => {
    const proto = request.headers.get("x-forwarded-proto") ?? "https";
    const host = request.headers.get("host") ?? "staging.bedly.io";
    return `${proto}://${host}`;
  })();

  const allGuests: DashboardGuest[] = all.map((r) => ({
    id: r.id,
    name: r.full_name ?? "",
    isMinor: !!r.is_minor,
    state: deriveGuestState({
      doc_upload_token: r.doc_upload_token,
      link_opened_at: r.link_opened_at,
      document_id: r.document_id,
      submitted_by: r.submitted_by,
      is_minor: !!r.is_minor,
    }),
    link: absLink(origin, r.doc_upload_token),
    linkExpiresAt: r.doc_upload_token_expires_at ?? null,
    openedAt: r.link_opened_at ?? null,
    completedAt: r.consent_given_at ?? null,
    faceScore: r.face_match_score ?? null,
    livenessScore: r.liveness_score ?? null,
    firstName: r.first_name ?? null,
    lastName: r.last_name ?? null,
    birthDate: r.birth_date ?? null,
    nationality: r.nationality ?? null,
    sex: r.sex ?? null,
  }));

  // Booker is the row without doc_upload_token (the booker authenticates with
  // the booking-level HMAC, never gets a per-guest token). Companions are
  // every other adult row. Minors are companion-grouped under booker but
  // rendered separately by the UI.
  const booker = allGuests.find((g) => !g.isMinor && !g.link) ?? null;
  const companions = allGuests.filter((g) => g !== booker);

  const allComplete =
    allGuests.length > 0 && allGuests.every((g) => isGuestDone(g.state));

  return NextResponse.json(
    {
      booker,
      companions,
      allComplete,
      propertyName,
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

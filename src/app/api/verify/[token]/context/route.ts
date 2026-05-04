import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

type Locale = "en" | "it" | "de" | "fr";
const SUPPORTED_LOCALES: Locale[] = ["en", "it", "de", "fr"];

/**
 * Returns the data the public verify page needs to render in the right
 * language with the right house rules — without exposing the booking row
 * itself. Locale comes from guests.language (set by the booking widget when
 * the guest types their phone country code); house rules come from the
 * property's settings.houseRules string (host-edited in the setup wizard /
 * property settings).
 *
 * Anon-callable: the token IS the access proof, same as the page itself.
 * No additional auth required.
 *
 * Tracks #118 — guest-facing verification flow was English-only and ignored
 * the booking locale.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ token: string }> }
) {
  const { token } = await params;
  if (!token) {
    return NextResponse.json({ error: "Missing token" }, { status: 400 });
  }

  const supabase = createAdminClient();

  // Single query: token → guest_documents → guests + bookings → rooms → properties.
  // The verify page only needs locale + property name + house rules; we don't
  // leak any booking-detail fields the guest doesn't already know.
  const { data: doc } = await supabase
    .from("guest_documents")
    .select("expires_at, verified_at, guests(language), bookings(rooms(property_id))")
    .eq("token", token)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!doc) {
    return NextResponse.json({ error: "Invalid or expired link" }, { status: 404 });
  }
  if (doc.verified_at) {
    return NextResponse.json({ error: "Already verified" }, { status: 409 });
  }
  if (doc.expires_at && new Date(doc.expires_at) < new Date()) {
    return NextResponse.json({ error: "Link expired" }, { status: 410 });
  }

  // Supabase typings turn nested singletons into arrays — narrow them.
  const guests = (doc as { guests?: { language?: string | null } | { language?: string | null }[] | null }).guests;
  const guest = Array.isArray(guests) ? guests[0] : guests;
  const rawLanguage = guest?.language?.toLowerCase() ?? "en";
  const locale: Locale = (SUPPORTED_LOCALES as string[]).includes(rawLanguage)
    ? (rawLanguage as Locale)
    : "en";

  const bookings = (doc as { bookings?: { rooms?: { property_id?: string } | { property_id?: string }[] | null } | { rooms?: { property_id?: string } | { property_id?: string }[] | null }[] | null }).bookings;
  const booking = Array.isArray(bookings) ? bookings[0] : bookings;
  const rooms = booking?.rooms;
  const room = Array.isArray(rooms) ? rooms[0] : rooms;
  const propertyId = room?.property_id;

  let propertyName = "Property";
  let houseRules: string[] | null = null;
  if (propertyId) {
    const { data: prop } = await supabase
      .from("properties")
      .select("name, settings")
      .eq("id", propertyId)
      .maybeSingle();
    if (prop) {
      propertyName = prop.name || propertyName;
      const settings = (prop.settings || {}) as Record<string, unknown>;
      // settings.houseRules can be a string (manager-typed multi-line text)
      // or an array (older shape). Normalise to string[] so the verify page
      // doesn't have to branch.
      const raw = settings.houseRules;
      if (typeof raw === "string" && raw.trim()) {
        houseRules = raw
          .split(/\r?\n/)
          .map((line) => line.trim())
          .filter(Boolean);
      } else if (Array.isArray(raw)) {
        houseRules = raw.filter((line): line is string => typeof line === "string" && line.trim().length > 0);
      }
    }
  }

  return NextResponse.json({ locale, propertyName, houseRules });
}

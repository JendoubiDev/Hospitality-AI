/**
 * Alloggiati Web SOAP API client.
 *
 * Endpoint: https://alloggiatiweb.poliziadistato.it/PortaleAlloggiati/Service.svc
 * Protocol: WCF/SOAP 1.1
 *
 * Flow:
 *   1. GeneraToken(wsUser, wsPassword) → wsKey  (session token, ~15 min TTL)
 *   2. SendSchedule(wsKey, Content)              Content = base64(txtBuffer)
 *
 * Each accommodation operator has their own wsUser + wsPassword issued by
 * their local Questura.  Credentials are stored in properties.alloggiati_ws_*.
 *
 * Submissions are recorded in the compliance_submissions table (one row per
 * booking per authority).  A successful row short-circuits retry so the same
 * booking is never submitted twice even if the cron or release helper fires
 * again.
 */

import { generateAlloggiatiTxt } from "./alloggiati";
import type { ComplianceBooking, ComplianceGuest } from "./types";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { SubmitResult } from "@/lib/checkin/compliance-gate";

const SOAP_ENDPOINT =
  "https://alloggiatiweb.poliziadistato.it/PortaleAlloggiati/Service.svc";

// ── SOAP helpers ──────────────────────────────────────────────────────────────

function soapEnvelope(body: string): string {
  return `<?xml version="1.0" encoding="utf-8"?>
<soap:Envelope
  xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/"
  xmlns:tns="AlloggiatiService">
  <soap:Body>${body}</soap:Body>
</soap:Envelope>`;
}

async function soapCall(action: string, body: string): Promise<string> {
  const res = await fetch(SOAP_ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "text/xml; charset=utf-8",
      SOAPAction: `"AlloggiatiService/IAlloggiati/${action}"`,
    },
    body: soapEnvelope(body),
  });

  if (!res.ok) {
    throw new Error(`[alloggiati-api] SOAP ${action} HTTP ${res.status}`);
  }

  return res.text();
}

function extractTag(xml: string, tag: string): string | null {
  const m = xml.match(new RegExp(`<[^>]*:?${tag}[^>]*>([^<]*)<`));
  return m ? m[1].trim() : null;
}

// ── GeneraToken ───────────────────────────────────────────────────────────────

async function generaToken(wsUser: string, wsPassword: string): Promise<string> {
  const xml = await soapCall(
    "GeneraToken",
    `<tns:GeneraToken>
      <tns:Utente>${wsUser}</tns:Utente>
      <tns:Password>${wsPassword}</tns:Password>
    </tns:GeneraToken>`
  );

  const esito = extractTag(xml, "EsitoOperazione");
  if (esito !== "OK") {
    const msg = extractTag(xml, "DescrizioneEsitoOperazione") ?? "Unknown error";
    throw new Error(`[alloggiati-api] GeneraToken failed: ${msg}`);
  }

  const token = extractTag(xml, "token");
  if (!token) throw new Error("[alloggiati-api] GeneraToken returned no token");
  return token;
}

// ── SendSchedule ──────────────────────────────────────────────────────────────

async function sendSchedule(wsKey: string, content: Buffer): Promise<string> {
  const b64 = content.toString("base64");
  const xml = await soapCall(
    "SendSchedule",
    `<tns:SendSchedule>
      <tns:Utente>${wsKey}</tns:Utente>
      <tns:Content>${b64}</tns:Content>
    </tns:SendSchedule>`
  );

  const esito = extractTag(xml, "EsitoOperazione");
  if (esito !== "OK") {
    const msg = extractTag(xml, "DescrizioneEsitoOperazione") ?? "Unknown error";
    throw new Error(`[alloggiati-api] SendSchedule failed: ${msg}`);
  }

  return extractTag(xml, "IdOperazione") ?? "";
}

// ── Compliance record helpers ─────────────────────────────────────────────────

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function hasSuccessfulSubmission(bookingId: string, admin: SupabaseClient<any, any, any>): Promise<boolean> {
  const { count } = await admin
    .from("compliance_submissions")
    .select("id", { count: "exact", head: true })
    .eq("booking_id", bookingId)
    .eq("authority", "alloggiati_web")
    .eq("success", true);
  return (count ?? 0) > 0;
}

async function recordSubmission(
  bookingId: string,
  propertyId: string,
  ref: string,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  admin: SupabaseClient<any, any, any>
): Promise<void> {
  await admin.from("compliance_submissions").insert({
    booking_id: bookingId,
    property_id: propertyId,
    authority: "alloggiati_web",
    submission_ref: ref || null,
    success: true,
  });
}

async function recordFailure(
  bookingId: string,
  propertyId: string,
  errorMessage: string,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  admin: SupabaseClient<any, any, any>
): Promise<void> {
  await admin.from("compliance_submissions").insert({
    booking_id: bookingId,
    property_id: propertyId,
    authority: "alloggiati_web",
    error_message: errorMessage,
    success: false,
  });
}

// ── Public: test credentials ──────────────────────────────────────────────────

export async function testAlloggiatiCredentials(
  wsUser: string,
  wsPassword: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    await generaToken(wsUser, wsPassword);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

// ── Public: submit booking ────────────────────────────────────────────────────

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function submitAlloggiatiForBooking(
  bookingId: string,
  propertyId: string,
  wsUser: string,
  wsPassword: string,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  admin: SupabaseClient<any, any, any>
): Promise<SubmitResult> {
  // Idempotency: do not re-submit if a successful record already exists.
  // The unique index on (booking_id, authority) WHERE success=true enforces
  // this at the DB layer too, but checking here avoids a wasted SOAP call.
  if (await hasSuccessfulSubmission(bookingId, admin)) {
    console.info(`[alloggiati-api] Booking ${bookingId} already submitted — skipping`);
    return { ok: true };
  }

  // Fetch compliance data. Pull guests.email so we can identify the booker
  // semantically (capofamiglia code 16 must go to the actual booker, not the
  // first row of a non-deterministic sort) and booking_guests.{id,email} so
  // we can match against the booker and stabilise the sort.
  const { data, error } = await admin
    .from("bookings")
    .select(`
      booking_ref, check_in, check_out,
      guests(email),
      rooms!inner(properties!inner(name, address)),
      booking_guests(
        id, email,
        first_name, last_name, full_name, sex, birth_date,
        birth_place_country, nationality, residence_country,
        doc_type, doc_number, doc_issuing_country, is_minor, created_at
      )
    `)
    .eq("id", bookingId)
    .single();

  if (error || !data) {
    await recordFailure(bookingId, propertyId, `Could not fetch booking: ${error?.message}`, admin);
    return { ok: false, error: "Could not fetch booking" };
  }

  const roomRaw = data.rooms as unknown;
  const room = (Array.isArray(roomRaw) ? roomRaw[0] : roomRaw) as { properties: unknown } | null;
  const propRaw = room?.properties;
  const prop = (Array.isArray(propRaw) ? propRaw[0] : propRaw) as { name: string; address: string } | null;

  // Resolve booker email from the parent guest record so we can match it
  // against booking_guests below (Polizia capofamiglia code 16 must be the
  // actual booker — not the first row of a sort that ties on created_at).
  const bookerRaw = data.guests as unknown;
  const booker = (Array.isArray(bookerRaw) ? bookerRaw[0] : bookerRaw) as { email?: string | null } | null;
  const bookerEmail = booker?.email?.toLowerCase() ?? null;

  // Block IT-born guests (ISTAT comune not yet collected)
  const guests = (data.booking_guests ?? []) as Array<{
    id: string; email: string | null;
    first_name: string | null; last_name: string | null; full_name: string;
    sex: "M" | "F" | null; birth_date: string; birth_place_country: string | null;
    nationality: string; residence_country: string | null;
    doc_type: string | null; doc_number: string | null; doc_issuing_country: string | null;
    is_minor: boolean; created_at: string;
  }>;

  const itBorn = guests.filter((g) => (g.birth_place_country ?? "").toUpperCase() === "IT");
  if (itBorn.length > 0) {
    console.warn(
      `[alloggiati-api] Skipping auto-submit for booking ${bookingId}: ` +
      `${itBorn.length} Italian-born guest(s) require manual submission`
    );
    return { ok: false, needsManual: true, error: "Ospiti nati in Italia: invio manuale richiesto (comune ISTAT)" };
  }

  const nights = Math.round(
    (new Date(data.check_out).getTime() - new Date(data.check_in).getTime()) / 86_400_000
  );

  // Stable sort: adults before minors, then by created_at, then by id.
  // The id tie-breaker is essential because createBookingGuests bulk-inserts
  // adults with the same created_at to the millisecond — without it the
  // order would shift between runs.
  const sorted = [...guests].sort((a, b) => {
    if (a.is_minor !== b.is_minor) return a.is_minor ? 1 : -1;
    if (a.created_at !== b.created_at) return a.created_at < b.created_at ? -1 : 1;
    return a.id < b.id ? -1 : 1;
  });

  // Booker is the manifest row whose email matches the parent guest's email.
  // Fallback to the first non-minor row when no email match (lone-guest
  // bookings, or older bookings missing booking_guests.email).
  const bookerRow = bookerEmail
    ? sorted.find((g) => (g.email ?? "").toLowerCase() === bookerEmail)
    : null;
  const leadGuestId = (bookerRow ?? sorted.find((g) => !g.is_minor) ?? sorted[0])?.id;

  const complianceGuests: ComplianceGuest[] = sorted.map((g) => {
    let firstName = g.first_name ?? "";
    let lastName = g.last_name ?? "";
    if (!firstName && !lastName && g.full_name) {
      const parts = g.full_name.trim().split(/\s+/);
      lastName = parts.pop() ?? "";
      firstName = parts.join(" ");
    }
    return {
      firstName, lastName,
      sex: g.sex ?? ("" as "M" | "F"),
      birthDate: g.birth_date,
      birthCountry: g.birth_place_country ?? g.nationality,
      nationality: g.nationality,
      residenceCountry: g.residence_country ?? g.nationality,
      docType: (g.doc_type ?? "passport") as ComplianceGuest["docType"],
      docNumber: g.doc_number ?? "",
      docIssuingCountry: g.doc_issuing_country ?? g.nationality,
      isMinor: g.is_minor,
      isLeadGuest: g.id === leadGuestId,
    };
  });

  const compBooking: ComplianceBooking = {
    bookingRef: data.booking_ref,
    checkIn: data.check_in,
    checkOut: data.check_out,
    nights,
    propertyName: prop?.name ?? "",
    propertyAddress: prop?.address ?? "",
    guests: complianceGuests,
  };

  const { content, errors } = generateAlloggiatiTxt(compBooking);
  if (errors.length > 0) {
    console.warn(
      `[alloggiati-api] Booking ${bookingId} has ${errors.length} validation error(s) — submitting anyway`
    );
  }

  let ref = "";
  try {
    const wsKey = await generaToken(wsUser, wsPassword);
    ref = await sendSchedule(wsKey, content);
    await recordSubmission(bookingId, propertyId, ref, admin);
    return { ok: true, ref };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    await recordFailure(bookingId, propertyId, msg, admin);
    return { ok: false, error: msg };
  }
}

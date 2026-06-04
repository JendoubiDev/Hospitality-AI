/**
 * ROS 1000 SOAP API client (Regione Toscana).
 *
 * ROS 1000 (Registro degli Ospiti delle Strutture) is the Tuscany regional
 * system for reporting accommodation guests, complementary to the national
 * Alloggiati Web portal.  Properties in Tuscany submit to BOTH systems.
 *
 * Endpoint: https://ros1000.regione.toscana.it/ros1000/services/RegistroOspiti
 * Protocol: SOAP 1.1
 *
 * Flow:
 *   1. Login(wsUser, wsPassword)              → sessionToken
 *   2. InviaSchedula(sessionToken,            → receiptRef
 *        structureCode, base64(txtBuffer))
 *
 * Submissions are recorded in compliance_submissions (authority='ros1000').
 * A successful row short-circuits retry so the same booking is never
 * submitted twice.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import type { ComplianceBooking, ComplianceGuest } from "./types";
import { generateAlloggiatiTxt } from "./alloggiati";
import type { SubmitResult } from "@/lib/checkin/compliance-gate";

const SOAP_ENDPOINT =
  "https://ros1000.regione.toscana.it/ros1000/services/RegistroOspiti";

// ── SOAP helpers ──────────────────────────────────────────────────────────────

function soapEnvelope(body: string): string {
  return `<?xml version="1.0" encoding="utf-8"?>
<soapenv:Envelope
  xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/"
  xmlns:ros="http://ros1000.toscana.it/">
  <soapenv:Body>${body}</soapenv:Body>
</soapenv:Envelope>`;
}

async function soapCall(action: string, body: string): Promise<string> {
  const res = await fetch(SOAP_ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "text/xml; charset=utf-8",
      SOAPAction: `"http://ros1000.toscana.it/${action}"`,
    },
    body: soapEnvelope(body),
  });

  if (!res.ok) {
    throw new Error(`[ros1000-api] SOAP ${action} HTTP ${res.status}`);
  }

  return res.text();
}

function extractTag(xml: string, tag: string): string | null {
  const m = xml.match(new RegExp(`<[^>]*:?${tag}[^>]*>([^<]*)<`));
  return m ? m[1].trim() : null;
}

// ── Login ─────────────────────────────────────────────────────────────────────

async function login(wsUser: string, wsPassword: string): Promise<string> {
  const xml = await soapCall(
    "Login",
    `<ros:Login>
      <ros:username>${wsUser}</ros:username>
      <ros:password>${wsPassword}</ros:password>
    </ros:Login>`
  );

  const esito = extractTag(xml, "esito") ?? extractTag(xml, "return");
  if (esito === "KO" || esito === "FAILED") {
    const msg = extractTag(xml, "messaggio") ?? "Authentication failed";
    throw new Error(`[ros1000-api] Login failed: ${msg}`);
  }

  const token = extractTag(xml, "token") ?? extractTag(xml, "sessionToken") ?? esito;
  if (!token || token === "KO") {
    throw new Error("[ros1000-api] Login returned no session token");
  }
  return token;
}

// ── InviaSchedula ─────────────────────────────────────────────────────────────

async function inviaSchedula(
  sessionToken: string,
  structureCode: string,
  content: Buffer
): Promise<string> {
  const b64 = content.toString("base64");
  const xml = await soapCall(
    "InviaSchedula",
    `<ros:InviaSchedula>
      <ros:token>${sessionToken}</ros:token>
      <ros:codiceStruttura>${structureCode}</ros:codiceStruttura>
      <ros:contenuto>${b64}</ros:contenuto>
    </ros:InviaSchedula>`
  );

  const esito = extractTag(xml, "esito") ?? extractTag(xml, "return");
  if (esito === "KO" || esito === "FAILED") {
    const msg = extractTag(xml, "messaggio") ?? "Schedule submission failed";
    throw new Error(`[ros1000-api] InviaSchedula failed: ${msg}`);
  }

  return extractTag(xml, "protocollo") ?? extractTag(xml, "receiptRef") ?? "";
}

// ── Compliance record helpers ─────────────────────────────────────────────────

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function hasSuccessfulSubmission(bookingId: string, admin: SupabaseClient<any, any, any>): Promise<boolean> {
  const { count } = await admin
    .from("compliance_submissions")
    .select("id", { count: "exact", head: true })
    .eq("booking_id", bookingId)
    .eq("authority", "ros1000")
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
    authority: "ros1000",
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
    authority: "ros1000",
    error_message: errorMessage,
    success: false,
  });
}

// ── Public: test credentials ──────────────────────────────────────────────────

export async function testRos1000Credentials(
  wsUser: string,
  wsPassword: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    await login(wsUser, wsPassword);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

// ── Public: submit booking ────────────────────────────────────────────────────

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function submitRos1000ForBooking(
  bookingId: string,
  propertyId: string,
  wsUser: string,
  wsPassword: string,
  structureCode: string,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  admin: SupabaseClient<any, any, any>
): Promise<SubmitResult> {
  // Idempotency guard — do not re-submit a successfully reported booking.
  if (await hasSuccessfulSubmission(bookingId, admin)) {
    console.info(`[ros1000-api] Booking ${bookingId} already submitted to ROS 1000 — skipping`);
    return { ok: true };
  }

  const { data, error } = await admin
    .from("bookings")
    .select(`
      booking_ref, check_in, check_out,
      rooms!inner(properties!inner(name, address)),
      booking_guests(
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

  const guests = (data.booking_guests ?? []) as Array<{
    first_name: string | null; last_name: string | null; full_name: string;
    sex: "M" | "F" | null; birth_date: string; birth_place_country: string | null;
    nationality: string; residence_country: string | null;
    doc_type: string | null; doc_number: string | null; doc_issuing_country: string | null;
    is_minor: boolean; created_at: string;
  }>;

  // ROS 1000 uses the same Alloggiati-compatible fixed-width format
  const itBorn = guests.filter((g) => (g.birth_place_country ?? "").toUpperCase() === "IT");
  if (itBorn.length > 0) {
    console.warn(
      `[ros1000-api] Skipping auto-submit for booking ${bookingId}: ` +
      `${itBorn.length} Italian-born guest(s) require manual submission`
    );
    return { ok: false, needsManual: true, error: "Ospiti nati in Italia: invio manuale richiesto (comune ISTAT)" };
  }

  const nights = Math.round(
    (new Date(data.check_out).getTime() - new Date(data.check_in).getTime()) / 86_400_000
  );

  const sorted = [...guests].sort((a, b) => {
    if (a.is_minor !== b.is_minor) return a.is_minor ? 1 : -1;
    return a.created_at < b.created_at ? -1 : 1;
  });

  const complianceGuests: ComplianceGuest[] = sorted.map((g, i) => {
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
      isLeadGuest: i === 0,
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
      `[ros1000-api] Booking ${bookingId} has ${errors.length} validation error(s) — submitting anyway`
    );
  }

  let ref = "";
  try {
    const sessionToken = await login(wsUser, wsPassword);
    ref = await inviaSchedula(sessionToken, structureCode, content);
    await recordSubmission(bookingId, propertyId, ref, admin);
    return { ok: true, ref };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    await recordFailure(bookingId, propertyId, msg, admin);
    return { ok: false, error: msg };
  }
}

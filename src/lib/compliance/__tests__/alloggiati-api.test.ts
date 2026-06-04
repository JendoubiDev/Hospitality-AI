/**
 * Mock-based tests for the Alloggiati Web SOAP submission flow.
 *
 * The real SOAP endpoint (https://alloggiatiweb.poliziadistato.it) has no
 * sandbox — every call goes to the production Italian Police system. So
 * these tests stub `fetch` to simulate every realistic response and
 * verify:
 *
 *   1. happy path → compliance_submissions row inserted with success=true
 *   2. SOAP auth error → row inserted with success=false + error_message
 *   3. SOAP send error → ditto
 *   4. idempotency → a second call after success skips the SOAP layer
 *   5. IT-born guests → submission skipped entirely (ISTAT comune missing)
 *
 * Run with:  pnpm vitest run src/lib/compliance/__tests__/alloggiati-api.test.ts
 */

import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { submitAlloggiatiForBooking, testAlloggiatiCredentials } from "../alloggiati-api";

const fetchMock = vi.fn();
global.fetch = fetchMock as unknown as typeof fetch;

/** SOAP envelope helper to keep tests readable. */
function soapResponse(esito: "OK" | "ERROR", extra: Record<string, string> = {}): Response {
  const body = `<?xml version="1.0"?>
    <soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">
      <soap:Body>
        <tns:Result xmlns:tns="AlloggiatiService">
          <tns:EsitoOperazione>${esito}</tns:EsitoOperazione>
          ${Object.entries(extra).map(([k, v]) => `<tns:${k}>${v}</tns:${k}>`).join("")}
          ${esito === "ERROR" ? "<tns:DescrizioneEsitoOperazione>Auth failed</tns:DescrizioneEsitoOperazione>" : ""}
        </tns:Result>
      </soap:Body>
    </soap:Envelope>`;
  return new Response(body, { status: 200 });
}

/**
 * Minimal Supabase admin mock that mirrors the chained query API. Each
 * test resets it so we can assert exactly which inserts happened.
 */
function makeAdminMock(opts: {
  hasExistingSubmission?: boolean;
  bookingData: unknown;
}) {
  const inserted: Array<Record<string, unknown>> = [];

  // .from("compliance_submissions").select(...).eq(...).eq(...).eq(...) → { count }
  // .from("compliance_submissions").insert({...})
  // .from("bookings").select(...).eq(...).single() → { data, error }
  const admin = {
    from: vi.fn((table: string) => {
      if (table === "compliance_submissions") {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              eq: vi.fn(() => ({
                eq: vi.fn(() => Promise.resolve({ count: opts.hasExistingSubmission ? 1 : 0 })),
              })),
            })),
          })),
          insert: vi.fn((row: Record<string, unknown>) => {
            inserted.push(row);
            return Promise.resolve({ error: null });
          }),
        };
      }
      if (table === "bookings") {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              single: vi.fn(() => Promise.resolve({ data: opts.bookingData, error: null })),
            })),
          })),
        };
      }
      throw new Error(`Unexpected table: ${table}`);
    }),
  };
  return { admin, inserted };
}

const NON_IT_BOOKING = {
  booking_ref: "TEST-CHK-NONIT",
  check_in: "2026-06-01",
  check_out: "2026-06-03",
  rooms: { properties: { name: "Casa Galati", address: "Viale 4 Novembre, IT" } },
  booking_guests: [
    {
      first_name: "Sofia", last_name: "Garcia", full_name: "Sofia Garcia",
      sex: "F", birth_date: "1992-06-20",
      birth_place_country: "ES", nationality: "ES", residence_country: "ES",
      doc_type: "passport", doc_number: "AB123456", doc_issuing_country: "ES",
      is_minor: false, created_at: "2026-05-15T10:00:00Z",
    },
  ],
};

const IT_BORN_BOOKING = {
  ...NON_IT_BOOKING,
  booking_guests: [
    {
      first_name: "Mario", last_name: "Rossi", full_name: "Mario Rossi",
      sex: "M", birth_date: "1990-01-15",
      birth_place_country: "IT", nationality: "IT", residence_country: "IT",
      doc_type: "identity_card", doc_number: "CA1234567", doc_issuing_country: "IT",
      is_minor: false, created_at: "2026-05-15T10:00:00Z",
    },
  ],
};

describe("submitAlloggiatiForBooking", () => {
  beforeEach(() => {
    fetchMock.mockReset();
  });

  it("happy path: SOAP returns OK → records success with submission ref", async () => {
    // First call = GeneraToken returns wsKey "TOKEN-ABC"
    // Second call = SendSchedule returns IdOperazione "OP-12345"
    fetchMock
      .mockResolvedValueOnce(soapResponse("OK", { token: "TOKEN-ABC" }))
      .mockResolvedValueOnce(soapResponse("OK", { IdOperazione: "OP-12345" }));

    const { admin, inserted } = makeAdminMock({
      hasExistingSubmission: false,
      bookingData: NON_IT_BOOKING,
    });

    await submitAlloggiatiForBooking("booking-1", "prop-1", "user", "pass", admin as never);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(inserted).toHaveLength(1);
    expect(inserted[0]).toMatchObject({
      booking_id: "booking-1",
      property_id: "prop-1",
      authority: "alloggiati_web",
      submission_ref: "OP-12345",
      success: true,
    });
  });

  it("auth failure: GeneraToken returns ERROR → records failure + returns error result", async () => {
    fetchMock.mockResolvedValueOnce(soapResponse("ERROR"));

    const { admin, inserted } = makeAdminMock({
      hasExistingSubmission: false,
      bookingData: NON_IT_BOOKING,
    });

    const r = await submitAlloggiatiForBooking("booking-2", "prop-1", "user", "pass", admin as never);
    expect(r.ok).toBe(false);
    expect(r.error).toBeTruthy(); // error message shape changed by Task 2 (GeneraToken → generateToken raw error)

    expect(inserted).toHaveLength(1);
    expect(inserted[0]).toMatchObject({
      success: false,
      authority: "alloggiati_web",
    });
    expect(inserted[0].error_message).toBeTruthy(); // message shape changed by Task 2
  });

  it("send failure: SendSchedule returns ERROR → records failure + returns error result", async () => {
    fetchMock
      .mockResolvedValueOnce(soapResponse("OK", { token: "TOKEN-ABC" }))
      .mockResolvedValueOnce(soapResponse("ERROR"));

    const { admin, inserted } = makeAdminMock({
      hasExistingSubmission: false,
      bookingData: NON_IT_BOOKING,
    });

    const r = await submitAlloggiatiForBooking("booking-3", "prop-1", "user", "pass", admin as never);
    expect(r.ok).toBe(false);
    expect(r.error).toMatch(/SendSchedule failed/);

    expect(inserted).toHaveLength(1);
    expect(inserted[0]).toMatchObject({ success: false });
  });

  it("idempotency: skips when a successful submission already exists", async () => {
    const { admin, inserted } = makeAdminMock({
      hasExistingSubmission: true,
      bookingData: NON_IT_BOOKING,
    });

    await submitAlloggiatiForBooking("booking-4", "prop-1", "user", "pass", admin as never);

    expect(fetchMock).not.toHaveBeenCalled();
    expect(inserted).toHaveLength(0);
  });

  it("IT-born guests: skips submission entirely (ISTAT comune missing)", async () => {
    const { admin, inserted } = makeAdminMock({
      hasExistingSubmission: false,
      bookingData: IT_BORN_BOOKING,
    });

    await submitAlloggiatiForBooking("booking-5", "prop-1", "user", "pass", admin as never);

    expect(fetchMock).not.toHaveBeenCalled();
    expect(inserted).toHaveLength(0);
  });
});

// ── Task 2: GenerateToken with WsKey ─────────────────────────────────────────

describe("testAlloggiatiCredentials", () => {
  const fetchMock2 = vi.fn();
  beforeEach(() => { vi.stubGlobal("fetch", fetchMock2); });
  afterEach(() => { vi.unstubAllGlobals(); vi.clearAllMocks(); });

  function soapResponse2(xml: string) {
    return { ok: true, text: () => Promise.resolve(xml) } as Response;
  }

  it("sends Utente, Password AND WsKey, ok on a token response", async () => {
    fetchMock2.mockResolvedValue(soapResponse2(
      `<s:Envelope><s:Body><GenerateTokenResponse><GenerateTokenResult>
         <result><esito>true</esito></result>
         <token>ABC123</token><issued>2026-06-05</issued><expires>2026-06-06</expires>
       </GenerateTokenResult></GenerateTokenResponse></s:Body></s:Envelope>`));
    const r = await testAlloggiatiCredentials("user1", "pass1", "WSKEY-LONG");
    expect(r.ok).toBe(true);
    const sentBody = fetchMock2.mock.calls[0][1].body as string;
    expect(sentBody).toContain("GenerateToken");
    expect(sentBody).toContain("user1");
    expect(sentBody).toContain("WSKEY-LONG");
  });

  it("returns the raw Alloggiati error on esito=false", async () => {
    fetchMock2.mockResolvedValue(soapResponse2(
      `<s:Envelope><s:Body><GenerateTokenResponse><GenerateTokenResult>
         <result><esito>false</esito><ErroreDes>Credenziali non valide</ErroreDes></result>
       </GenerateTokenResult></GenerateTokenResponse></s:Body></s:Envelope>`));
    const r = await testAlloggiatiCredentials("user1", "pass1", "WSKEY");
    expect(r.ok).toBe(false);
    expect(r.error).toContain("Credenziali non valide");
  });
});

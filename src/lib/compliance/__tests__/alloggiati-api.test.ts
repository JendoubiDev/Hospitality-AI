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
 *   6. Task 3: Send carries Utente + token + ElencoSchedine array
 *
 * Run with:  pnpm vitest run src/lib/compliance/__tests__/alloggiati-api.test.ts
 */

import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { submitAlloggiatiForBooking, testAlloggiatiCredentials } from "../alloggiati-api";

const fetchMock = vi.fn();
global.fetch = fetchMock as unknown as typeof fetch;

/**
 * Minimal SOAP response helper used by the Task-3 tests.
 * Accepts a raw XML fragment that will appear inside a SOAP Body.
 */
function soapResponse(xmlFragment: string): Response {
  const body = `<?xml version="1.0"?><soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/"><soap:Body>${xmlFragment}</soap:Body></soap:Envelope>`;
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
  guests: { email: "g@x.com" },
  rooms: { properties: { name: "Casa Galati", address: "Viale 4 Novembre, IT" } },
  booking_guests: [
    {
      id: "bg-nonit",
      email: "g@x.com",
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
      id: "bg-it",
      email: null,
      first_name: "Mario", last_name: "Rossi", full_name: "Mario Rossi",
      sex: "M", birth_date: "1990-01-15",
      birth_place_country: "IT", nationality: "IT", residence_country: "IT",
      doc_type: "identity_card", doc_number: "CA1234567", doc_issuing_country: "IT",
      is_minor: false, created_at: "2026-05-15T10:00:00Z",
    },
  ],
};

// Helper: GenerateToken success response
function tokenResponse(token: string) {
  return soapResponse(`<x><result><esito>true</esito></result><token>${token}</token></x>`);
}

// Helper: Send/Test success response
function sendOkResponse(idOperazione: string) {
  return soapResponse(`<x><result><esito>true</esito></result><IdOperazione>${idOperazione}</IdOperazione></x>`);
}

// Helper: GenerateToken failure response
function tokenErrorResponse() {
  return soapResponse(`<x><result><esito>false</esito><ErroreDes>Auth failed</ErroreDes></result></x>`);
}

// Helper: Send failure response (esito=false with DescrizioneEsitoOperazione to match old error check)
function sendErrorResponse() {
  return soapResponse(`<x><result><esito>false</esito><ErroreDes>Send failed</ErroreDes></result></x>`);
}

describe("submitAlloggiatiForBooking", () => {
  beforeEach(() => {
    fetchMock.mockReset();
  });

  it("happy path: GenerateToken + Send succeed → records success with submission ref", async () => {
    // First call = GenerateToken returns token "TOKEN-ABC"
    // Second call = Send returns IdOperazione "OP-12345"
    fetchMock
      .mockResolvedValueOnce(tokenResponse("TOKEN-ABC"))
      .mockResolvedValueOnce(sendOkResponse("OP-12345"));

    const { admin, inserted } = makeAdminMock({
      hasExistingSubmission: false,
      bookingData: NON_IT_BOOKING,
    });

    const r = await submitAlloggiatiForBooking("booking-1", "prop-1", "user", "pass", "WSKEY", admin as never);

    expect(r.ok).toBe(true);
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

  it("auth failure: GenerateToken returns error → records failure + returns error result", async () => {
    fetchMock.mockResolvedValueOnce(tokenErrorResponse());

    const { admin, inserted } = makeAdminMock({
      hasExistingSubmission: false,
      bookingData: NON_IT_BOOKING,
    });

    const r = await submitAlloggiatiForBooking("booking-2", "prop-1", "user", "pass", "WSKEY", admin as never);
    expect(r.ok).toBe(false);
    expect(r.error).toBeTruthy();

    expect(inserted).toHaveLength(1);
    expect(inserted[0]).toMatchObject({
      success: false,
      authority: "alloggiati_web",
    });
    expect(inserted[0].error_message).toBeTruthy();
  });

  it("send failure: Send returns error → records failure + returns error result", async () => {
    fetchMock
      .mockResolvedValueOnce(tokenResponse("TOKEN-ABC"))
      .mockResolvedValueOnce(sendErrorResponse());

    const { admin, inserted } = makeAdminMock({
      hasExistingSubmission: false,
      bookingData: NON_IT_BOOKING,
    });

    const r = await submitAlloggiatiForBooking("booking-3", "prop-1", "user", "pass", "WSKEY", admin as never);
    expect(r.ok).toBe(false);
    expect(r.error).toBeTruthy();

    expect(inserted).toHaveLength(1);
    expect(inserted[0]).toMatchObject({ success: false });
  });

  it("idempotency: skips when a successful submission already exists", async () => {
    const { admin, inserted } = makeAdminMock({
      hasExistingSubmission: true,
      bookingData: NON_IT_BOOKING,
    });

    await submitAlloggiatiForBooking("booking-4", "prop-1", "user", "pass", "WSKEY", admin as never);

    expect(fetchMock).not.toHaveBeenCalled();
    expect(inserted).toHaveLength(0);
  });

  it("IT-born guests: skips submission entirely (ISTAT comune missing)", async () => {
    const { admin, inserted } = makeAdminMock({
      hasExistingSubmission: false,
      bookingData: IT_BORN_BOOKING,
    });

    const r = await submitAlloggiatiForBooking("booking-5", "prop-1", "user", "pass", "WSKEY", admin as never);

    expect(r.ok).toBe(false);
    expect((r as { needsManual?: boolean }).needsManual).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(inserted).toHaveLength(0);
  });
});

// ── Task 3: Send carries Utente + token + ElencoSchedine array ────────────────

const TASK3_BOOKING = {
  booking_ref: "CS-1", check_in: "2026-07-01", check_out: "2026-07-03",
  guests: { email: "g@x.com" },
  rooms: { properties: { name: "P", address: "Via 1" } },
  booking_guests: [{
    id: "bg1", email: "g@x.com", first_name: "John", last_name: "Doe",
    full_name: "John Doe", sex: "M", birth_date: "1985-01-01",
    birth_place_country: "US", nationality: "US", residence_country: "US",
    doc_type: "passport", doc_number: "X1", doc_issuing_country: "US",
    is_minor: false, created_at: "2026-06-01",
  }],
};

describe("Task 3: Send with token + ElencoSchedine", () => {
  beforeEach(() => { fetchMock.mockReset(); });

  it("Send carries Utente + token + ElencoSchedine array (not base64)", async () => {
    fetchMock
      .mockResolvedValueOnce(soapResponse(`<x><result><esito>true</esito></result><token>TOK</token></x>`))
      .mockResolvedValueOnce(soapResponse(`<x><result><esito>true</esito></result><IdOperazione>RCPT-1</IdOperazione></x>`));

    const { admin } = makeAdminMock({ hasExistingSubmission: false, bookingData: TASK3_BOOKING });

    const r = await submitAlloggiatiForBooking("bk1", "p1", "user1", "pass1", "WSKEY", admin as never);
    expect(r.ok).toBe(true);
    expect((r as { ref?: string }).ref).toBe("RCPT-1");

    const sendBody = fetchMock.mock.calls[1][1].body as string;
    expect(sendBody).toContain("<tns:Send>");
    expect(sendBody).toContain("user1");
    expect(sendBody).toContain("TOK");
    expect(sendBody).toContain("ElencoSchedine");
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

  // Live-validated 2026-06-05 against alloggiatiweb.poliziadistato.it (WSDL +
  // fake-credential probe): the service is ASMX at /service/service.asmx and
  // SOAPAction has NO interface segment. The old WCF guess
  // (/PortaleAlloggiati/Service.svc + AlloggiatiService/IAlloggiati/*) was 404.
  it("calls the real ASMX endpoint with the correct SOAPAction", async () => {
    fetchMock2.mockResolvedValue(soapResponse2(
      `<s:Envelope><s:Body><GenerateTokenResponse><GenerateTokenResult>
         <result><esito>true</esito></result><token>T</token>
       </GenerateTokenResult></GenerateTokenResponse></s:Body></s:Envelope>`));
    await testAlloggiatiCredentials("u", "p", "k");
    const [url, init] = fetchMock2.mock.calls[0];
    expect(url).toBe("https://alloggiatiweb.poliziadistato.it/service/service.asmx");
    expect((init.headers as Record<string, string>).SOAPAction).toBe('"AlloggiatiService/GenerateToken"');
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

/**
 * Mock-based tests for the ROS 1000 (Regione Toscana) SOAP submission flow.
 *
 * The real SOAP endpoint has no sandbox — every call goes to production
 * Regione Toscana. So these tests stub `fetch` to verify the flow without
 * touching the live system. Mirrors the alloggiati-api test structure.
 *
 * Run with:  pnpm vitest run src/lib/compliance/__tests__/ros1000-api.test.ts
 */

import { describe, expect, it, vi, beforeEach } from "vitest";
import { submitRos1000ForBooking } from "../ros1000-api";

const fetchMock = vi.fn();
global.fetch = fetchMock as unknown as typeof fetch;

/** SOAP envelope helper. ROS 1000 uses lowercase 'esito' / 'token' tags. */
function soapResponse(esito: "OK" | "KO", extra: Record<string, string> = {}): Response {
  const body = `<?xml version="1.0"?>
    <soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">
      <soap:Body>
        <ros:Result xmlns:ros="http://ros1000.toscana.it/">
          <ros:esito>${esito}</ros:esito>
          ${Object.entries(extra).map(([k, v]) => `<ros:${k}>${v}</ros:${k}>`).join("")}
          ${esito === "KO" ? "<ros:messaggio>Submission rejected</ros:messaggio>" : ""}
        </ros:Result>
      </soap:Body>
    </soap:Envelope>`;
  return new Response(body, { status: 200 });
}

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

const TUSCANY_BOOKING = {
  booking_ref: "TEST-CHK-TOS",
  check_in: "2026-06-01",
  check_out: "2026-06-03",
  rooms: { properties: { name: "Casa Galati", address: "Pietrasanta, LU, IT" } },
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

describe("submitRos1000ForBooking", () => {
  beforeEach(() => {
    fetchMock.mockReset();
  });

  it("happy path: SOAP returns OK → records success with protocollo ref", async () => {
    // Login → returns sessionToken; InviaSchedula → returns protocollo
    fetchMock
      .mockResolvedValueOnce(soapResponse("OK", { token: "ROS-SESSION-XYZ" }))
      .mockResolvedValueOnce(soapResponse("OK", { protocollo: "PROT-2026-001" }));

    const { admin, inserted } = makeAdminMock({
      hasExistingSubmission: false,
      bookingData: TUSCANY_BOOKING,
    });

    await submitRos1000ForBooking(
      "booking-tos-1", "prop-tos", "user", "pass", "STRUCT-IT-LU-001", admin as never
    );

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(inserted).toHaveLength(1);
    expect(inserted[0]).toMatchObject({
      booking_id: "booking-tos-1",
      property_id: "prop-tos",
      authority: "ros1000",
      submission_ref: "PROT-2026-001",
      success: true,
    });
  });

  it("login failure: Login returns KO → records failure + returns error result", async () => {
    fetchMock.mockResolvedValueOnce(soapResponse("KO"));

    const { admin, inserted } = makeAdminMock({
      hasExistingSubmission: false,
      bookingData: TUSCANY_BOOKING,
    });

    const r = await submitRos1000ForBooking("booking-tos-2", "prop-tos", "user", "pass", "STRUCT", admin as never);
    expect(r.ok).toBe(false);
    expect(r.error).toMatch(/Login failed/);

    expect(inserted).toHaveLength(1);
    expect(inserted[0]).toMatchObject({ success: false, authority: "ros1000" });
  });

  it("submission failure: InviaSchedula returns KO → records failure + returns error result", async () => {
    fetchMock
      .mockResolvedValueOnce(soapResponse("OK", { token: "ROS-SESSION-XYZ" }))
      .mockResolvedValueOnce(soapResponse("KO"));

    const { admin, inserted } = makeAdminMock({
      hasExistingSubmission: false,
      bookingData: TUSCANY_BOOKING,
    });

    const r = await submitRos1000ForBooking("booking-tos-3", "prop-tos", "user", "pass", "STRUCT", admin as never);
    expect(r.ok).toBe(false);
    expect(r.error).toMatch(/InviaSchedula failed/);

    expect(inserted).toHaveLength(1);
    expect(inserted[0]).toMatchObject({ success: false });
  });

  it("idempotency: skips when a successful submission already exists", async () => {
    const { admin, inserted } = makeAdminMock({
      hasExistingSubmission: true,
      bookingData: TUSCANY_BOOKING,
    });

    await submitRos1000ForBooking(
      "booking-tos-4", "prop-tos", "user", "pass", "STRUCT", admin as never
    );

    expect(fetchMock).not.toHaveBeenCalled();
    expect(inserted).toHaveLength(0);
  });
});

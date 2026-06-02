import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const propertyFetchMock = vi.fn();

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: (table: string) => {
      if (table !== "properties") throw new Error(`Unexpected table: ${table}`);
      const builder: Record<string, unknown> = {
        select: () => builder,
        eq: () => builder,
        maybeSingle: () => Promise.resolve(propertyFetchMock()),
      };
      return builder;
    },
  }),
}));

const { GET } = await import("../route");

const PROPERTY_ID = "11111111-2222-3333-4444-555555555555";

function req(propertyId = PROPERTY_ID) {
  return new NextRequest(`http://localhost/api/property/public?propertyId=${propertyId}`);
}

function propertyWith(
  overrides: Record<string, unknown> = {},
  account: { charges_enabled?: boolean; onboarding_status?: string } | null = null,
) {
  return {
    name: "Casa Test",
    address: "Via Roma 1",
    settings: {},
    // T16 host-account refactor: source of truth for these flags is the
    // FK-joined stripe_connect_accounts row.
    connect_account: account,
    ...overrides,
  };
}

beforeEach(() => {
  propertyFetchMock.mockReset();
});

describe("GET /api/property/public — payment channel flags", () => {
  it("returns 400 when propertyId is missing", async () => {
    const res = await GET(new NextRequest("http://localhost/api/property/public"));
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "propertyId is required" });
    expect(propertyFetchMock).not.toHaveBeenCalled();
  });

  it("returns 404 when the property does not exist", async () => {
    propertyFetchMock.mockResolvedValue({ data: null, error: null });
    const res = await GET(req());
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: "Property not found" });
  });

  it("surfaces Stripe charge readiness", async () => {
    propertyFetchMock.mockResolvedValue({
      data: propertyWith({}, { charges_enabled: true, onboarding_status: "completed" }),
      error: null,
    });

    const res = await GET(req());
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({
      name: "Casa Test",
      property_public_loaded: true,
      stripe_charges_enabled: true,
      has_any_payment_channel: true,
      stripe_onboarding_status: "completed",
      allow_pay_at_property: false,
      bank_transfer_enabled: false,
    });
  });

  it("surfaces pay-at-property readiness", async () => {
    propertyFetchMock.mockResolvedValue({
      data: propertyWith({ settings: { allow_pay_at_property: true } }),
      error: null,
    });

    const res = await GET(req());
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({
      stripe_charges_enabled: false,
      allow_pay_at_property: true,
      bank_transfer_enabled: false,
      has_any_payment_channel: true,
    });
  });

  it("surfaces bank-transfer readiness without exposing bank details", async () => {
    propertyFetchMock.mockResolvedValue({
      data: propertyWith({
        settings: {
          bank_transfer: {
            enabled: true,
            iban: "IT60X0542811101000000123456",
            account_holder: "Casa Test",
            bic: "TESTITMM",
          },
        },
      }),
      error: null,
    });

    const res = await GET(req());
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toMatchObject({
      stripe_charges_enabled: false,
      allow_pay_at_property: false,
      bank_transfer_enabled: true,
      has_any_payment_channel: true,
    });
    expect(JSON.stringify(body)).not.toContain("IT60X0542811101000000123456");
    expect(JSON.stringify(body)).not.toContain("TESTITMM");
  });

  it("surfaces the host's default_language from settings.language for widget auto-detect", async () => {
    propertyFetchMock.mockResolvedValue({
      data: propertyWith({ settings: { language: "it" } }),
      error: null,
    });

    const res = await GET(req());
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ default_language: "it" });
  });

  it("returns null default_language when the host hasn't set one", async () => {
    propertyFetchMock.mockResolvedValue({
      data: propertyWith(),
      error: null,
    });

    const res = await GET(req());
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ default_language: null });
  });

  it("marks a valid property with no payment channels as loaded but not chargeable", async () => {
    propertyFetchMock.mockResolvedValue({
      data: propertyWith(),
      error: null,
    });

    const res = await GET(req());
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({
      property_public_loaded: true,
      stripe_charges_enabled: false,
      allow_pay_at_property: false,
      bank_transfer_enabled: false,
      has_any_payment_channel: false,
    });
  });
});

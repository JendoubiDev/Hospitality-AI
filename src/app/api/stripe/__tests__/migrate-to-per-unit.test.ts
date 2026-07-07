/* eslint-disable @typescript-eslint/no-explicit-any */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const requireAuthMock = vi.fn(async (..._args: any[]) => ({
  error: null,
  user: { id: "owner1", email: "h@x.io" },
}));

const subscriptionsRetrieveMock = vi.fn(async () => ({
  items: { data: [{ id: "si_flat", price: { recurring: { interval: "month" } } }] },
  metadata: {},
}));
const subscriptionsUpdateMock = vi.fn(async () => ({}));

const getStripeMock = vi.fn(() => ({
  subscriptions: {
    retrieve: subscriptionsRetrieveMock,
    update: subscriptionsUpdateMock,
  },
}));

let propertiesRows: { billing_model: string; settings: Record<string, unknown> | null }[] = [];

const createAdminClientMock = vi.fn(() => ({
  from: vi.fn(() => ({
    select: vi.fn(() => ({
      eq: vi.fn(() => ({
        is: vi.fn(async () => ({ data: propertiesRows })),
      })),
    })),
  })),
}));

const buildPerUnitLineItemsMock = vi.fn(async (..._args: any[]) => ({
  requiresEnterprise: false,
  lineItems: [
    { price: "price_base", quantity: 1 },
    { price: "price_unit", quantity: 3 },
  ],
  monthly: 43,
}));

const loadOwnerBillingBasisMock = vi.fn(async (..._args: any[]) => ({
  properties: 1,
  units: 3,
  currency: "eur",
}));

const writeOwnerSubscriptionStateMock = vi.fn(async (..._args: any[]) => {});
const auditLogMock = vi.fn();

vi.mock("@/lib/supabase/auth-guard", () => ({
  requireAuth: (...args: any[]) => requireAuthMock(...args),
}));
vi.mock("@/lib/stripe", () => ({
  getStripe: () => getStripeMock(),
}));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => createAdminClientMock(),
}));
vi.mock("@/lib/stripe/per-unit-checkout", () => ({
  buildPerUnitLineItems: (...args: any[]) => buildPerUnitLineItemsMock(...args),
}));
vi.mock("@/lib/stripe/primary-country", () => ({
  loadOwnerBillingBasis: (...args: any[]) => loadOwnerBillingBasisMock(...args),
}));
vi.mock("@/lib/stripe/owner-subscription-state", () => ({
  writeOwnerSubscriptionState: (...args: any[]) => writeOwnerSubscriptionStateMock(...args),
}));
vi.mock("@/lib/audit-log", () => ({
  auditLog: (...args: unknown[]) => auditLogMock(...args),
}));

import { POST } from "../migrate-to-per-unit/route";

describe("POST /api/stripe/migrate-to-per-unit", () => {
  beforeEach(() => {
    vi.stubEnv("NEW_BILLING_ENABLED", "true");
    vi.clearAllMocks();
    requireAuthMock.mockResolvedValue({ error: null, user: { id: "owner1", email: "h@x.io" } } as any);
    subscriptionsRetrieveMock.mockResolvedValue({
      items: { data: [{ id: "si_flat", price: { recurring: { interval: "month" } } }] },
      metadata: {},
    } as any);
    buildPerUnitLineItemsMock.mockResolvedValue({
      requiresEnterprise: false,
      lineItems: [
        { price: "price_base", quantity: 1 },
        { price: "price_unit", quantity: 3 },
      ],
      monthly: 43,
    } as any);
    loadOwnerBillingBasisMock.mockResolvedValue({ properties: 1, units: 3, currency: "eur" } as any);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("returns 409 when already migrated to per_unit", async () => {
    propertiesRows = [{ billing_model: "per_unit", settings: {} }];
    const res = await POST();
    expect(res.status).toBe(409);
    expect(subscriptionsUpdateMock).not.toHaveBeenCalled();
  });

  it("migrates a legacy flat subscription in place", async () => {
    propertiesRows = [
      { billing_model: "flat", settings: { stripe_subscription_id: "sub_123" } },
    ];
    const res = await POST();
    expect(res.status).toBe(200);
    expect(subscriptionsUpdateMock).toHaveBeenCalledWith(
      "sub_123",
      expect.objectContaining({
        items: expect.arrayContaining([{ id: "si_flat", deleted: true }]),
        metadata: expect.objectContaining({ billing_model: "per_unit", plan: "pro" }),
        proration_behavior: "create_prorations",
      }),
    );
    expect(writeOwnerSubscriptionStateMock).toHaveBeenCalled();
  });
});

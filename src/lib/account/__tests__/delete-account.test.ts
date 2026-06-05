import { describe, it, expect, vi, beforeEach } from "vitest";
import { hasRetainedData, deleteAccount } from "../delete-account";

function makeAdmin(opts: {
  properties?: Array<{ id: string; settings: Record<string, unknown> }>;
  retained?: Partial<Record<"payments" | "compliance_submissions" | "booking_guests" | "rental_agreements", number>>;
  bookings?: number;
  collaboratorAuthIds?: string[];
}) {
  const calls = {
    propertiesDeleted: false,
    propertyUpdates: [] as Array<Record<string, unknown>>,
    deletedUsers: [] as string[],
    auditInserts: [] as Array<Record<string, unknown>>,
  };
  const props = opts.properties ?? [];
  // bookings exist if explicitly set OR implied by any retained legal rows
  // (payments/booking_guests/rental_agreements all hang off a booking).
  const bookingsPresent =
    (opts.bookings ?? 0) > 0 || Object.values(opts.retained ?? {}).some((n) => (n ?? 0) > 0);

  const admin = {
    from(table: string) {
      return {
        select: () => {
          if (table === "properties") {
            return { eq: () => Promise.resolve({ data: props, error: null }) };
          }
          if (table === "team_members") {
            return { in: () => ({ not: () => Promise.resolve({
              data: (opts.collaboratorAuthIds ?? []).map((id) => ({ auth_user_id: id })),
              error: null,
            }) }) };
          }
          if (table === "rooms") {
            return { in: () => Promise.resolve({ data: props.map((p) => ({ id: "room-" + p.id })), error: null }) };
          }
          if (table === "bookings") {
            const rows = bookingsPresent ? [{ id: "bk-1" }] : [];
            const result = { data: rows, error: null };
            // hasRetainedData awaits `.in()` directly; hasAnyBooking uses
            // `.in().limit(1)` — return a Promise that also carries `.limit()`.
            const p = Promise.resolve(result) as Promise<typeof result> & { limit?: () => Promise<typeof result> };
            p.limit = () => Promise.resolve(result);
            return { in: () => p };
          }
          // retained probes: payments / compliance_submissions / booking_guests / rental_agreements
          const n = opts.retained?.[table as keyof typeof opts.retained] ?? 0;
          const rows = n > 0 ? [{ id: "x" }] : [];
          // support both .in().limit() and .in().eq().limit() (rental_agreements adds .eq('status'))
          const limitObj = { limit: () => Promise.resolve({ data: rows, error: null }) };
          return { in: () => ({ ...limitObj, eq: () => limitObj }) };
        },
        delete: () => ({ eq: () => { if (table === "properties") calls.propertiesDeleted = true; return Promise.resolve({ error: null }); } }),
        update: (patch: Record<string, unknown>) => ({ eq: () => { if (table === "properties") calls.propertyUpdates.push(patch); return Promise.resolve({ error: null }); } }),
        insert: (row: Record<string, unknown>) => { if (table === "audit_logs") calls.auditInserts.push(row); return Promise.resolve({ error: null }); },
      };
    },
    auth: { admin: { deleteUser: (id: string) => { calls.deletedUsers.push(id); return Promise.resolve({ error: null }); } } },
  } as never;

  return { admin, calls };
}

const noStripe = null;
beforeEach(() => vi.clearAllMocks());

describe("hasRetainedData", () => {
  it("false when no property has any retained rows", async () => {
    const { admin } = makeAdmin({});
    expect(await hasRetainedData(admin, [])).toBe(false);
  });
  it("true when a payment exists", async () => {
    const { admin } = makeAdmin({ properties: [{ id: "p1", settings: {} }], retained: { payments: 1 } });
    expect(await hasRetainedData(admin, ["p1"])).toBe(true);
  });
  it("true when a compliance_submission exists", async () => {
    const { admin } = makeAdmin({ properties: [{ id: "p1", settings: {} }], retained: { compliance_submissions: 1 } });
    expect(await hasRetainedData(admin, ["p1"])).toBe(true);
  });
});

describe("deleteAccount", () => {
  it("Branch A (no retained data): deletes properties, collaborators, then owner", async () => {
    const { admin, calls } = makeAdmin({ properties: [{ id: "p1", settings: {} }], collaboratorAuthIds: ["collab-1"] });
    const res = await deleteAccount(admin, noStripe, { userId: "owner-1", email: "h@x.com" });
    expect(res.branch).toBe("A");
    expect(calls.propertiesDeleted).toBe(true);
    expect(calls.propertyUpdates).toHaveLength(0);
    expect(calls.deletedUsers).toEqual(["collab-1", "owner-1"]);
    expect(calls.auditInserts[0]).toMatchObject({ action: "account.delete" });
  });

  it("Branch B (retained data): archives + scrubs properties, keeps them, deletes owner last", async () => {
    const { admin, calls } = makeAdmin({
      properties: [{ id: "p1", settings: { hostPhone: "123", emergencyContact: "999", stripe_customer_id: "cus_1" } }],
      retained: { payments: 1 },
      collaboratorAuthIds: [],
    });
    const res = await deleteAccount(admin, noStripe, { userId: "owner-1", email: "h@x.com" });
    expect(res.branch).toBe("B");
    expect(calls.propertiesDeleted).toBe(false);
    expect(calls.propertyUpdates[0]).toMatchObject({ archived_at: expect.any(String), stripe_connect_account_id: null });
    const settings = calls.propertyUpdates[0].settings as Record<string, unknown>;
    expect(settings.hostPhone).toBeUndefined();
    expect(settings.emergencyContact).toBeUndefined();
    expect(calls.deletedUsers).toEqual(["owner-1"]);
  });

  it("Branch B when bookings exist even without fiscal/compliance rows (avoids the room_id RESTRICT FK)", async () => {
    const { admin, calls } = makeAdmin({
      properties: [{ id: "p1", settings: {} }],
      bookings: 1, // a pending/free booking, no payments/compliance/guests
    });
    const res = await deleteAccount(admin, noStripe, { userId: "owner-1", email: "h@x.com" });
    expect(res.branch).toBe("B");
    expect(calls.propertiesDeleted).toBe(false);
    expect(calls.propertyUpdates[0]).toMatchObject({ archived_at: expect.any(String) });
    expect(calls.deletedUsers).toEqual(["owner-1"]);
  });

  it("aborts before deleting the owner if a property mutation fails", async () => {
    const { admin, calls } = makeAdmin({ properties: [{ id: "p1", settings: {} }] });
    // Force the Branch A properties.delete() to error.
    const adminMut = admin as unknown as { from: (t: string) => Record<string, unknown> };
    const orig = adminMut.from.bind(adminMut);
    adminMut.from = (table: string) => {
      const builder = orig(table);
      if (table === "properties") {
        return {
          ...builder,
          delete: () => ({ eq: () => Promise.resolve({ error: { message: "FK violation" } }) }),
        };
      }
      return builder;
    };
    await expect(deleteAccount(admin, noStripe, { userId: "owner-1", email: "h@x.com" })).rejects.toThrow();
    expect(calls.deletedUsers).not.toContain("owner-1");
  });

  it("cancels active Stripe subscriptions when a customer id is present", async () => {
    const cancel = vi.fn().mockResolvedValue({});
    const list = vi.fn().mockResolvedValue({ data: [{ id: "sub_1" }] });
    const stripe = { subscriptions: { list, cancel } } as never;
    const { admin } = makeAdmin({ properties: [{ id: "p1", settings: { stripe_customer_id: "cus_1" } }] });
    await deleteAccount(admin, stripe, { userId: "owner-1", email: "h@x.com" });
    expect(list).toHaveBeenCalledWith(expect.objectContaining({ customer: "cus_1" }));
    expect(cancel).toHaveBeenCalledWith("sub_1");
  });

  it("does not abort when Stripe cancellation throws", async () => {
    const stripe = { subscriptions: { list: vi.fn().mockRejectedValue(new Error("stripe down")), cancel: vi.fn() } } as never;
    const { admin, calls } = makeAdmin({ properties: [{ id: "p1", settings: { stripe_customer_id: "cus_1" } }] });
    const res = await deleteAccount(admin, stripe, { userId: "owner-1", email: "h@x.com" });
    expect(res.branch).toBe("A");
    expect(calls.deletedUsers).toContain("owner-1");
  });
});

import { beforeEach, describe, expect, it, vi } from "vitest";

// Per-test capture buckets — mocks are reset in beforeEach.
let updatePayload: Record<string, unknown> | null;
let updateError: { message: string } | null;
let updateReturnRows: Array<{ id: string }>;
let eqCalls: Array<[string, unknown]>;
let inCalls: Array<[string, unknown]>;

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(() =>
    Promise.resolve({
      auth: {
        getUser: () =>
          Promise.resolve({ data: { user: { id: "user_1" } } }),
      },
      from: () => makeBuilder(),
    })
  ),
}));

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

function makeBuilder() {
  // The action calls: from("bookings").update(payload).eq("id", x)
  //   then chains either .is("archived_at", ...) and finally .select("id")
  //   (or .in("id", [...]) for the bulk path).
  //
  // The terminal `select("id")` returns { data, error }. Earlier builder
  // methods all chain back to `builder`. We expose a thenable so the
  // single-row paths that `await` mid-chain still resolve.
  const builder: Record<string, unknown> = {
    select: () => Promise.resolve({ data: updateReturnRows, error: updateError }),
    update: (payload: Record<string, unknown>) => {
      updatePayload = payload;
      return builder;
    },
    eq: (column: string, value: unknown) => {
      eqCalls.push([column, value]);
      return builder;
    },
    in: (column: string, value: unknown) => {
      inCalls.push([column, value]);
      return builder;
    },
    is: (column: string, value: unknown) => {
      eqCalls.push([column, value]);
      return builder;
    },
    not: () => builder,
  };
  return builder;
}

const { archiveBooking, unarchiveBooking, archiveBookingsBulk, unarchiveBookingsBulk } = await import(
  "../booking"
);

beforeEach(() => {
  updatePayload = null;
  updateError = null;
  updateReturnRows = [];
  eqCalls = [];
  inCalls = [];
});

describe("archiveBooking", () => {
  it("sets archived_at and returns ok on happy path", async () => {
    updateReturnRows = [{ id: "booking-1" }];

    const res = await archiveBooking("booking-1");

    expect(res).toEqual({ ok: true });
    expect(updatePayload).toMatchObject({ archived_at: expect.any(String) });
    expect(eqCalls).toContainEqual(["id", "booking-1"]);
  });

  it("returns ok: false when the booking is not found / not owned (zero rows updated)", async () => {
    updateReturnRows = [];

    const res = await archiveBooking("booking-missing");

    expect(res).toEqual({ ok: false, error: expect.stringMatching(/not found/i) });
  });

  it("returns ok: false on DB error", async () => {
    updateError = { message: "boom" };

    const res = await archiveBooking("booking-1");

    expect(res).toEqual({ ok: false, error: expect.stringContaining("boom") });
  });
});

describe("unarchiveBooking", () => {
  it("clears archived_at and returns ok on happy path", async () => {
    updateReturnRows = [{ id: "booking-1" }];

    const res = await unarchiveBooking("booking-1");

    expect(res).toEqual({ ok: true });
    expect(updatePayload).toMatchObject({ archived_at: null });
    expect(eqCalls).toContainEqual(["id", "booking-1"]);
  });

  it("returns ok: false when no row was updated", async () => {
    updateReturnRows = [];

    const res = await unarchiveBooking("booking-missing");

    expect(res).toEqual({ ok: false, error: expect.stringMatching(/not found/i) });
  });
});

describe("archiveBookingsBulk", () => {
  it("archives all 3 IDs and returns archivedCount + archivedIds", async () => {
    updateReturnRows = [{ id: "b1" }, { id: "b2" }, { id: "b3" }];

    const res = await archiveBookingsBulk(["b1", "b2", "b3"]);

    expect(res).toEqual({ ok: true, archivedCount: 3, archivedIds: ["b1", "b2", "b3"] });
    expect(inCalls).toContainEqual(["id", ["b1", "b2", "b3"]]);
    expect(updatePayload).toMatchObject({ archived_at: expect.any(String) });
  });

  it("returns archivedIds equal to the rows the RLS policy actually allowed", async () => {
    // Caller asked for 3, but only 2 rows match (3rd belonged to another owner).
    updateReturnRows = [{ id: "b1" }, { id: "b2" }];

    const res = await archiveBookingsBulk(["b1", "b2", "b3"]);

    expect(res).toEqual({ ok: true, archivedCount: 2, archivedIds: ["b1", "b2"] });
  });

  it("rejects when given more than 100 IDs", async () => {
    const ids = Array.from({ length: 101 }, (_, i) => `b${i}`);

    const res = await archiveBookingsBulk(ids);

    expect(res).toEqual({ ok: false, error: expect.stringMatching(/too many/i) });
    // No DB write should have happened.
    expect(updatePayload).toBeNull();
  });

  it("rejects when given an empty array", async () => {
    const res = await archiveBookingsBulk([]);

    expect(res).toEqual({ ok: false, error: expect.stringMatching(/no booking/i) });
    expect(updatePayload).toBeNull();
  });
});

describe("unarchiveBookingsBulk", () => {
  it("clears archived_at on all 3 IDs and returns unarchivedCount + unarchivedIds", async () => {
    updateReturnRows = [{ id: "b1" }, { id: "b2" }, { id: "b3" }];

    const res = await unarchiveBookingsBulk(["b1", "b2", "b3"]);

    expect(res).toEqual({ ok: true, unarchivedCount: 3, unarchivedIds: ["b1", "b2", "b3"] });
    expect(inCalls).toContainEqual(["id", ["b1", "b2", "b3"]]);
    expect(updatePayload).toMatchObject({ archived_at: null });
  });

  it("returns unarchivedIds equal to the rows the RLS policy actually allowed", async () => {
    updateReturnRows = [{ id: "b1" }, { id: "b2" }];

    const res = await unarchiveBookingsBulk(["b1", "b2", "b3"]);

    expect(res).toEqual({ ok: true, unarchivedCount: 2, unarchivedIds: ["b1", "b2"] });
  });

  it("rejects when given more than 100 IDs", async () => {
    const ids = Array.from({ length: 101 }, (_, i) => `b${i}`);

    const res = await unarchiveBookingsBulk(ids);

    expect(res).toEqual({ ok: false, error: expect.stringMatching(/too many/i) });
    expect(updatePayload).toBeNull();
  });

  it("rejects when given an empty array", async () => {
    const res = await unarchiveBookingsBulk([]);

    expect(res).toEqual({ ok: false, error: expect.stringMatching(/no booking/i) });
    expect(updatePayload).toBeNull();
  });

  it("returns ok: false on DB error", async () => {
    updateError = { message: "boom" };

    const res = await unarchiveBookingsBulk(["b1"]);

    expect(res).toEqual({ ok: false, error: expect.stringContaining("boom") });
  });
});

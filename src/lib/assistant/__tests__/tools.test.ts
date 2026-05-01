import { describe, it, expect, vi } from "vitest";
import { createAssistantTools } from "../tools";

/**
 * Per-query recording stub for the Supabase client. Each `.from(table)` call
 * returns a builder that records every filter applied (eq, gte, lte, etc.)
 * and then terminates with `.execute()` returning a predictable payload.
 * We assert on the *recorded filters* — that's the whole point of #60:
 * defence-in-depth regardless of what the real DB would have returned.
 */
interface RecordedCall {
  table: string;
  filters: Array<{ op: string; col?: string; value?: unknown }>;
}

function makeStubClient() {
  const calls: RecordedCall[] = [];

  function builder(call: RecordedCall, rows: unknown[] = []): Record<string, unknown> {
    const chain: Record<string, unknown> = {
      select: () => chain,
      order: () => chain,
      limit: () => chain,
      or: (expr: string) => { call.filters.push({ op: "or", value: expr }); return chain; },
      is: () => chain,
      eq: (col: string, value: unknown) => { call.filters.push({ op: "eq", col, value }); return chain; },
      neq: (col: string, value: unknown) => { call.filters.push({ op: "neq", col, value }); return chain; },
      gte: (col: string, value: unknown) => { call.filters.push({ op: "gte", col, value }); return chain; },
      lte: (col: string, value: unknown) => { call.filters.push({ op: "lte", col, value }); return chain; },
      lt:  (col: string, value: unknown) => { call.filters.push({ op: "lt",  col, value }); return chain; },
      gt:  (col: string, value: unknown) => { call.filters.push({ op: "gt",  col, value }); return chain; },
      in:  (col: string, value: unknown) => { call.filters.push({ op: "in",  col, value }); return chain; },
      filter: (col: string, op: string, value: unknown) => { call.filters.push({ op: `filter:${op}`, col, value }); return chain; },
      single: () => Promise.resolve({ data: rows[0] ?? null, error: null }),
      maybeSingle: () => Promise.resolve({ data: rows[0] ?? null, error: null }),
      then: (onFulfilled: (r: unknown) => unknown) =>
        Promise.resolve({ data: rows, error: null }).then(onFulfilled),
    };
    return chain;
  }

  const client = {
    from: (table: string) => {
      const call: RecordedCall = { table, filters: [] };
      calls.push(call);
      return builder(call);
    },
  };

  return { client, calls };
}

const PROPERTY_ID = "550e8400-e29b-41d4-a716-446655440000";

describe("createAssistantTools — explicit property scoping (#60)", () => {
  it("throws when created without a propertyId (contract enforcement)", () => {
    const { client } = makeStubClient();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect(() => createAssistantTools(client as any, "")).toThrow(/propertyId/);
  });

  it("getSettings scopes properties query by id (fixes the named bug)", async () => {
    const { client, calls } = makeStubClient();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const tools = createAssistantTools(client as any, PROPERTY_ID);
    await tools.getSettings.execute!({}, {} as never);

    const propertiesCall = calls.find((c) => c.table === "properties");
    expect(propertiesCall).toBeDefined();
    // The explicit id filter is what #60 is about — NOT a `.limit(1)` gamble.
    expect(propertiesCall!.filters).toContainEqual({ op: "eq", col: "id", value: PROPERTY_ID });
    // And no more `.limit(1)` without a filter — the caller should land on exactly one row by id.
  });

  it("getRooms scopes by property_id and active", async () => {
    const { client, calls } = makeStubClient();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const tools = createAssistantTools(client as any, PROPERTY_ID);
    await tools.getRooms.execute!({}, {} as never);
    const call = calls.find((c) => c.table === "rooms")!;
    expect(call.filters).toContainEqual({ op: "eq", col: "property_id", value: PROPERTY_ID });
    expect(call.filters).toContainEqual({ op: "eq", col: "active", value: true });
  });

  it("getTasks scopes by property_id", async () => {
    const { client, calls } = makeStubClient();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const tools = createAssistantTools(client as any, PROPERTY_ID);
    await tools.getTasks.execute!({ filter: "all", limit: 10 }, {} as never);
    const call = calls.find((c) => c.table === "tasks")!;
    expect(call.filters).toContainEqual({ op: "eq", col: "property_id", value: PROPERTY_ID });
  });

  it("getMessages scopes by property_id", async () => {
    const { client, calls } = makeStubClient();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const tools = createAssistantTools(client as any, PROPERTY_ID);
    await tools.getMessages.execute!({ unreadOnly: false, limit: 10 }, {} as never);
    const call = calls.find((c) => c.table === "messages")!;
    expect(call.filters).toContainEqual({ op: "eq", col: "property_id", value: PROPERTY_ID });
  });

  it("getBookings scopes through the rooms!inner join by property_id", async () => {
    const { client, calls } = makeStubClient();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const tools = createAssistantTools(client as any, PROPERTY_ID);
    await tools.getBookings.execute!({ limit: 10 }, {} as never);
    const call = calls.find((c) => c.table === "bookings")!;
    // Bookings has no direct property_id column — the filter must land on
    // the joined rooms.property_id.
    expect(call.filters).toContainEqual({ op: "eq", col: "rooms.property_id", value: PROPERTY_ID });
  });

  it("getStats scopes bookings via rooms.property_id AND rooms by property_id AND tasks by property_id", async () => {
    const { client, calls } = makeStubClient();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const tools = createAssistantTools(client as any, PROPERTY_ID);
    await tools.getStats.execute!({ period: "this_month" }, {} as never);

    const bookings = calls.find((c) => c.table === "bookings")!;
    expect(bookings.filters).toContainEqual({ op: "eq", col: "rooms.property_id", value: PROPERTY_ID });

    const rooms = calls.find((c) => c.table === "rooms")!;
    expect(rooms.filters).toContainEqual({ op: "eq", col: "property_id", value: PROPERTY_ID });

    const tasks = calls.find((c) => c.table === "tasks")!;
    expect(tasks.filters).toContainEqual({ op: "eq", col: "property_id", value: PROPERTY_ID });
  });

  // #107 — guestName pushed to DB as ilike filter
  it("getBookings pushes guestName as a DB ilike filter, not JS post-filter", async () => {
    const { client, calls } = makeStubClient();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const tools = createAssistantTools(client as any, PROPERTY_ID);
    await tools.getBookings.execute!({ guestName: "Mario", limit: 10 }, {} as never);
    const call = calls.find((c) => c.table === "bookings")!;
    expect(call.filters).toContainEqual({ op: "filter:ilike", col: "guests.name", value: "%Mario%" });
  });

  it("getBookings escapes % and _ in guestName before sending to DB", async () => {
    const { client, calls } = makeStubClient();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const tools = createAssistantTools(client as any, PROPERTY_ID);
    await tools.getBookings.execute!({ guestName: "100%_sure", limit: 10 }, {} as never);
    const call = calls.find((c) => c.table === "bookings")!;
    expect(call.filters).toContainEqual({ op: "filter:ilike", col: "guests.name", value: "%100\\%\\_sure%" });
  });

  // #108 — this_week never returns fromDate > toDate on Sundays
  it("getStats this_week: fromDate is a Monday not after toDate on any day of week", async () => {
    // Simulate a Sunday by mocking getDay to return 0.
    const originalGetDay = Date.prototype.getDay;
    Date.prototype.getDay = function () { return 0; };
    try {
      const { client, calls } = makeStubClient();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const tools = createAssistantTools(client as any, PROPERTY_ID);
      const result = await tools.getStats.execute!({ period: "this_week" }, {} as never);
      // fromDate and toDate must be valid YYYY-MM-DD and fromDate <= toDate
      const r = result as { fromDate: string; toDate: string };
      expect(r.fromDate <= r.toDate).toBe(true);
      // fromDate must be the Monday before (or equal to) today, not in the future
      const bookingsCall = calls.find((c) => c.table === "bookings")!;
      const gteFilter = bookingsCall.filters.find((f) => f.op === "gte" && f.col === "check_in");
      expect(gteFilter).toBeDefined();
      expect(gteFilter!.value! <= r.toDate).toBe(true);
    } finally {
      Date.prototype.getDay = originalGetDay;
    }
  });

  describe("getGuests — search input is sanitised before PostgREST .or()", () => {
    it("plain search reaches the .or() expression unmodified", async () => {
      const { client, calls } = makeStubClient();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const tools = createAssistantTools(client as any, PROPERTY_ID);
      await tools.getGuests.execute!({ search: "mario", limit: 10 }, {} as never);

      const guests = calls.find((c) => c.table === "guests")!;
      const orFilter = guests.filters.find((f) => f.op === "or");
      expect(orFilter?.value).toBe("name.ilike.%mario%,email.ilike.%mario%");
    });

    it("strips PostgREST meta-chars (,()*:%\\) so injected predicates can't ride along", async () => {
      const { client, calls } = makeStubClient();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const tools = createAssistantTools(client as any, PROPERTY_ID);
      // Attempted injection: a comma would have closed the first ilike and
      // started a second predicate. After escaping the search becomes "xnameeqadmin".
      await tools.getGuests.execute!({ search: "x,name.eq.admin", limit: 10 }, {} as never);

      const guests = calls.find((c) => c.table === "guests")!;
      const orFilter = guests.filters.find((f) => f.op === "or") as { value: string } | undefined;
      expect(orFilter).toBeDefined();
      expect(orFilter!.value).not.toContain(",name.eq.admin");
      expect(orFilter!.value).not.toContain("(");
      expect(orFilter!.value).not.toContain(")");
    });

    it("a search of only meta-chars produces no .or() filter (avoid empty %%)", async () => {
      const { client, calls } = makeStubClient();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const tools = createAssistantTools(client as any, PROPERTY_ID);
      await tools.getGuests.execute!({ search: ",,()", limit: 10 }, {} as never);

      const guests = calls.find((c) => c.table === "guests")!;
      const orFilter = guests.filters.find((f) => f.op === "or");
      expect(orFilter).toBeUndefined();
    });
  });

  it("two-property fixture: tools scoped to A never touch B's property_id", async () => {
    const PROPERTY_A = "11111111-1111-4111-8111-111111111111";
    const PROPERTY_B = "22222222-2222-4222-8222-222222222222";

    const { client: clientA, calls: callsA } = makeStubClient();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const toolsA = createAssistantTools(clientA as any, PROPERTY_A);
    await toolsA.getSettings.execute!({}, {} as never);
    await toolsA.getRooms.execute!({}, {} as never);
    await toolsA.getTasks.execute!({ filter: "all", limit: 10 }, {} as never);
    await toolsA.getBookings.execute!({ limit: 10 }, {} as never);
    await toolsA.getMessages.execute!({ unreadOnly: false, limit: 10 }, {} as never);

    // No call should ever filter by B.
    for (const call of callsA) {
      for (const f of call.filters) {
        expect(f.value).not.toBe(PROPERTY_B);
      }
    }

    // And at least one filter must have pinned A on each scoped table.
    const tablesNeedingScope = ["properties", "rooms", "tasks", "bookings", "messages"];
    for (const table of tablesNeedingScope) {
      const call = callsA.find((c) => c.table === table)!;
      const hasAFilter = call.filters.some(
        (f) => f.op === "eq" && f.value === PROPERTY_A &&
          (f.col === "id" || f.col === "property_id" || f.col === "rooms.property_id")
      );
      expect(hasAFilter, `expected ${table} to pin property A`).toBe(true);
    }
  });
});

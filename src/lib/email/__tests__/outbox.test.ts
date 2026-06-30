import { describe, it, expect, vi, beforeEach } from "vitest";

// ── controllable state ───────────────────────────────────────────────────────
let dueRows: Array<{ id: string; kind: string; booking_id: string | null; payload: Record<string, unknown>; attempts: number }> = [];
let claimSucceeds = true;
let sendSucceeds = true;
const sendMock = vi.fn();
const updates: Array<{ id: unknown; payload: Record<string, unknown> }> = [];

vi.mock("../booking-confirmation", () => ({
  sendBookingConfirmation: (p: Record<string, unknown>) => {
    sendMock(p);
    return sendSucceeds ? Promise.resolve({ id: "email_1" }) : Promise.reject(new Error("resend down"));
  },
}));

// Minimal chainable Supabase mock for the email_outbox table.
function makeAdmin() {
  return {
    from() {
      return {
        // dispatchEmailOutbox: select(...).in().lte().lt().order().limit()
        select() {
          const chain: Record<string, unknown> = {};
          for (const m of ["in", "lte", "lt", "order"]) chain[m] = () => chain;
          chain.limit = () => Promise.resolve({ data: dueRows, error: null });
          // claim path: update().eq().in().lte().select().maybeSingle()
          chain.maybeSingle = () => Promise.resolve({ data: claimSucceeds ? { id: "claimed" } : null, error: null });
          // allow update().eq().select().maybeSingle() to resolve the claim
          chain.eq = () => chain;
          return chain;
        },
        update(payload: Record<string, unknown>) {
          const chain: Record<string, unknown> = {};
          // terminal mark (update().eq()) records the write
          chain.eq = (_c: string, id: unknown) => {
            updates.push({ id, payload });
            const p: Promise<{ error: null }> & Record<string, unknown> = Promise.resolve({ error: null }) as never;
            // claim continuation: .in().lte().select().maybeSingle()
            p.in = () => p;
            p.lte = () => p;
            p.select = () => ({ maybeSingle: () => Promise.resolve({ data: claimSucceeds ? { id } : null, error: null }) });
            return p;
          };
          return chain;
        },
        upsert: (row: unknown) => {
          updates.push({ id: "upsert", payload: row as Record<string, unknown> });
          return Promise.resolve({ error: null });
        },
      };
    },
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const admin = () => makeAdmin() as any;

const { dispatchEmailOutbox, enqueueEmail } = await import("../outbox");

beforeEach(() => {
  dueRows = [];
  claimSucceeds = true;
  sendSucceeds = true;
  sendMock.mockClear();
  updates.length = 0;
});

describe("email outbox dispatch (E-2)", () => {
  it("sends a due row and marks it sent", async () => {
    dueRows = [{ id: "o1", kind: "booking_confirmation", booking_id: "b1", payload: { guestEmail: "g@x.io" }, attempts: 0 }];
    const res = await dispatchEmailOutbox(admin());
    expect(sendMock).toHaveBeenCalledWith({ guestEmail: "g@x.io" });
    expect(res.sent).toBe(1);
    expect(updates.some((u) => u.payload.status === "sent")).toBe(true);
  });

  it("does NOT send when the claim is lost (cron vs after() race)", async () => {
    dueRows = [{ id: "o1", kind: "booking_confirmation", booking_id: "b1", payload: {}, attempts: 0 }];
    claimSucceeds = false;
    const res = await dispatchEmailOutbox(admin());
    expect(sendMock).not.toHaveBeenCalled();
    expect(res.sent).toBe(0);
  });

  it("marks failed with a backed-off next_attempt_at on send failure", async () => {
    dueRows = [{ id: "o1", kind: "booking_confirmation", booking_id: "b1", payload: {}, attempts: 0 }];
    sendSucceeds = false;
    const res = await dispatchEmailOutbox(admin());
    expect(res.sent).toBe(0);
    const failWrite = updates.find((u) => u.payload.status === "failed");
    expect(failWrite).toBeTruthy();
    expect(new Date(failWrite!.payload.next_attempt_at as string).getTime()).toBeGreaterThan(Date.now());
  });

  it("enqueueEmail upserts with dedup", async () => {
    await enqueueEmail(admin(), { kind: "booking_confirmation", bookingId: "b1", payload: { x: 1 } });
    const up = updates.find((u) => u.id === "upsert");
    expect(up?.payload).toMatchObject({ kind: "booking_confirmation", booking_id: "b1", status: "pending" });
  });
});

import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const sendPaymentReceiptMock = vi.fn();
const notifySlackMock = vi.fn();

const state = vi.hoisted(() => ({
  booking: {
    id: "booking_1",
    booking_ref: "CS-BANK1",
    check_in: "2026-06-10",
    check_out: "2026-06-13",
    total: 300,
    paid: 100,
    extras: [{ name: "Breakfast", price: 30 }],
    pending_payment_method: "bank_transfer",
    guests: { name: "Nadia", email: "nadia@example.com" },
    rooms: { name: "Lavender", property_id: "prop_1" },
  } as Record<string, unknown> | null,
  property: {
    name: "Casa Galati",
    address: "Via Roma 1",
    settings: { vatRate: 10 },
  } as Record<string, unknown> | null,
  bookingUpdateError: null as { message: string } | null,
  paymentInsertError: null as { message: string } | null,
  bookingUpdates: [] as unknown[],
  paymentInserts: [] as unknown[],
}));

vi.mock("next/server", async () => {
  const actual = await vi.importActual<typeof import("next/server")>("next/server");
  return {
    ...actual,
    after: (cb: () => void | Promise<void>) => {
      void cb();
    },
  };
});

vi.mock("@/lib/email/payment-receipt", () => ({
  sendPaymentReceipt: sendPaymentReceiptMock,
}));

vi.mock("@/lib/slack", () => ({
  notifySlack: notifySlackMock,
}));

vi.mock("@/lib/supabase/auth-guard", () => ({
  requireAuth: async () => ({
    error: null,
    supabase: {
      from: (table: string) => {
        if (table === "bookings") {
          const builder = {
            select: () => builder,
            update: (payload: unknown) => {
              state.bookingUpdates.push(payload);
              return builder;
            },
            eq: () => builder,
            single: async () => ({ data: state.booking, error: state.booking ? null : { message: "not found" } }),
            then: (onFulfilled: (result: unknown) => unknown) =>
              Promise.resolve({ error: state.bookingUpdateError }).then(onFulfilled),
          };
          return builder;
        }
        if (table === "payments") {
          return {
            insert: async (payload: unknown) => {
              state.paymentInserts.push(payload);
              return { error: state.paymentInsertError };
            },
          };
        }
        if (table === "properties") {
          const builder = {
            select: () => builder,
            eq: () => builder,
            single: async () => ({ data: state.property, error: null }),
          };
          return builder;
        }
        throw new Error(`Unexpected table: ${table}`);
      },
    },
    user: { id: "manager_1" },
  }),
}));

const { POST } = await import("../route");

function req(body: unknown) {
  return new NextRequest("http://localhost/api/bookings/pending-action", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  sendPaymentReceiptMock.mockReset();
  notifySlackMock.mockReset();
  state.booking = {
    id: "booking_1",
    booking_ref: "CS-BANK1",
    check_in: "2026-06-10",
    check_out: "2026-06-13",
    total: 300,
    paid: 100,
    extras: [{ name: "Breakfast", price: 30 }],
    pending_payment_method: "bank_transfer",
    guests: { name: "Nadia", email: "nadia@example.com" },
    rooms: { name: "Lavender", property_id: "prop_1" },
  };
  state.property = {
    name: "Casa Galati",
    address: "Via Roma 1",
    settings: { vatRate: 10 },
  };
  state.bookingUpdateError = null;
  state.paymentInsertError = null;
  state.bookingUpdates.length = 0;
  state.paymentInserts.length = 0;
});

describe("POST /api/bookings/pending-action", () => {
  it("sends a payment receipt when confirming a bank transfer", async () => {
    const res = await POST(req({ booking_id: "booking_1", action: "confirm" }));

    expect(res.status).toBe(200);
    expect(state.paymentInserts).toEqual([
      {
        booking_id: "booking_1",
        amount: 200,
        kind: "full",
        status: "completed",
        method: "bank_transfer",
      },
    ]);
    expect(sendPaymentReceiptMock).toHaveBeenCalledWith({
      guestName: "Nadia",
      guestEmail: "nadia@example.com",
      bookingRef: "CS-BANK1",
      roomName: "Lavender",
      checkIn: "2026-06-10",
      checkOut: "2026-06-13",
      nights: 3,
      total: 300,
      paid: 200,
      extras: [{ name: "Breakfast", price: 30 }],
      paymentMethod: "bank_transfer",
      stripeId: "",
      propertyName: "Casa Galati",
      propertyAddress: "Via Roma 1",
      vatRate: 10,
      currency: "EUR",
    });
  });

  it("does not send a duplicate receipt when the booking is no longer pending", async () => {
    state.booking = {
      ...state.booking!,
      pending_payment_method: null,
    };

    const res = await POST(req({ booking_id: "booking_1", action: "confirm" }));

    expect(res.status).toBe(400);
    expect(sendPaymentReceiptMock).not.toHaveBeenCalled();
    expect(state.paymentInserts).toHaveLength(0);
  });

  it("does not send a bank transfer receipt for cash confirmations", async () => {
    state.booking = {
      ...state.booking!,
      paid: 0,
      pending_payment_method: "on_arrival",
    };

    const res = await POST(req({ booking_id: "booking_1", action: "confirm" }));

    expect(res.status).toBe(200);
    expect(state.paymentInserts).toEqual([
      {
        booking_id: "booking_1",
        amount: 300,
        kind: "full",
        status: "completed",
        method: "cash",
      },
    ]);
    expect(sendPaymentReceiptMock).not.toHaveBeenCalled();
  });
});

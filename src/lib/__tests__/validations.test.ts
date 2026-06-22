import { describe, it, expect } from "vitest";
import {
  manualBookingSchema,
  bookingStatusSchema,
  createTaskSchema,
  conciergeSchema,
} from "../validations";

describe("manualBookingSchema", () => {
  const validBooking = {
    room_id: "fd59305d-9856-4630-8fc8-d8e5c790f7e9",
    check_in: "2026-04-15",
    check_out: "2026-04-18",
    guest_name: "Marco Rossi",
    guest_email: "marco@example.com",
    total: 267,
  };

  it("accepts valid booking data", () => {
    const result = manualBookingSchema.safeParse(validBooking);
    expect(result.success).toBe(true);
  });

  it("rejects missing guest_name", () => {
    const result = manualBookingSchema.safeParse({ ...validBooking, guest_name: "" });
    expect(result.success).toBe(false);
  });

  it("rejects invalid email", () => {
    const result = manualBookingSchema.safeParse({ ...validBooking, guest_email: "not-email" });
    expect(result.success).toBe(false);
  });

  it("rejects invalid date format", () => {
    const result = manualBookingSchema.safeParse({ ...validBooking, check_in: "15/04/2026" });
    expect(result.success).toBe(false);
  });

  it("rejects negative total", () => {
    const result = manualBookingSchema.safeParse({ ...validBooking, total: -10 });
    expect(result.success).toBe(false);
  });

  it("rejects non-UUID room_id", () => {
    const result = manualBookingSchema.safeParse({ ...validBooking, room_id: "abc123" });
    expect(result.success).toBe(false);
  });

  it("defaults channel to direct", () => {
    const result = manualBookingSchema.safeParse(validBooking);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.channel).toBe("direct");
    }
  });

  // #85 — adults/children Phase 1
  it("defaults adults=2, children=0 when omitted", () => {
    const result = manualBookingSchema.safeParse(validBooking);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.adults).toBe(2);
      expect(result.data.children).toBe(0);
    }
  });

  it("accepts explicit adults + children", () => {
    const result = manualBookingSchema.safeParse({ ...validBooking, adults: 3, children: 2 });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.adults).toBe(3);
      expect(result.data.children).toBe(2);
    }
  });

  it("rejects adults < 1 (must have at least one adult)", () => {
    const result = manualBookingSchema.safeParse({ ...validBooking, adults: 0 });
    expect(result.success).toBe(false);
  });

  it("rejects negative children", () => {
    const result = manualBookingSchema.safeParse({ ...validBooking, children: -1 });
    expect(result.success).toBe(false);
  });

  it("rejects non-integer adults", () => {
    const result = manualBookingSchema.safeParse({ ...validBooking, adults: 2.5 });
    expect(result.success).toBe(false);
  });

  it("caps adults at 20 (sanity)", () => {
    const result = manualBookingSchema.safeParse({ ...validBooking, adults: 21 });
    expect(result.success).toBe(false);
  });

  // #309 — extras on manual bookings
  it("defaults extras to an empty array when omitted", () => {
    const result = manualBookingSchema.safeParse(validBooking);
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.extras).toEqual([]);
  });

  it("accepts a valid extras array", () => {
    const extras = [
      { id: "11111111-1111-4111-8111-111111111111", name: "Breakfast", price: 30 },
      { id: "22222222-2222-4222-8222-222222222222", name: "Parking", price: 15 },
    ];
    const result = manualBookingSchema.safeParse({ ...validBooking, extras });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.extras).toHaveLength(2);
  });

  it("rejects an extra with a non-UUID id", () => {
    const result = manualBookingSchema.safeParse({
      ...validBooking,
      extras: [{ id: "not-a-uuid", name: "Breakfast", price: 30 }],
    });
    expect(result.success).toBe(false);
  });

  it("rejects an extra with a negative price", () => {
    const result = manualBookingSchema.safeParse({
      ...validBooking,
      extras: [{ id: "11111111-1111-4111-8111-111111111111", name: "Breakfast", price: -5 }],
    });
    expect(result.success).toBe(false);
  });
});

describe("bookingStatusSchema", () => {
  it("accepts valid status update", () => {
    const result = bookingStatusSchema.safeParse({
      id: "fd59305d-9856-4630-8fc8-d8e5c790f7e9",
      status: "confirmed",
    });
    expect(result.success).toBe(true);
  });

  it("rejects invalid status value", () => {
    const result = bookingStatusSchema.safeParse({
      id: "fd59305d-9856-4630-8fc8-d8e5c790f7e9",
      status: "invalid-status",
    });
    expect(result.success).toBe(false);
  });

  it("rejects non-UUID id", () => {
    const result = bookingStatusSchema.safeParse({ id: "not-uuid" });
    expect(result.success).toBe(false);
  });
});

describe("createTaskSchema", () => {
  it("accepts valid task", () => {
    const result = createTaskSchema.safeParse({
      description: "Clean room 3",
      priority: "high",
    });
    expect(result.success).toBe(true);
  });

  it("rejects empty description", () => {
    const result = createTaskSchema.safeParse({
      description: "",
    });
    expect(result.success).toBe(false);
  });

  it("defaults priority to medium", () => {
    const result = createTaskSchema.safeParse({
      description: "Restock minibar",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.priority).toBe("medium");
    }
  });

  it("rejects description over 500 chars", () => {
    const result = createTaskSchema.safeParse({
      description: "x".repeat(501),
    });
    expect(result.success).toBe(false);
  });
});

describe("conciergeSchema", () => {
  it("accepts valid concierge message", () => {
    const result = conciergeSchema.safeParse({
      message: "What time is check-in?",
      propertyId: "fd59305d-9856-4630-8fc8-d8e5c790f7e9",
    });
    expect(result.success).toBe(true);
  });

  it("rejects empty message", () => {
    const result = conciergeSchema.safeParse({
      message: "",
      propertyId: "fd59305d-9856-4630-8fc8-d8e5c790f7e9",
    });
    expect(result.success).toBe(false);
  });
});

import { describe, it, expect } from "vitest";
import { loadComplianceBooking } from "../booking-data";

function admin(bookingRow: Record<string, unknown>) {
  return { from: () => ({ select: () => ({ eq: () => ({ single: () => Promise.resolve({ data: bookingRow, error: null }) }) }) }) } as never;
}

describe("loadComplianceBooking", () => {
  it("maps booking + booking_guests into a ComplianceBooking", async () => {
    const cb = await loadComplianceBooking("bk1", admin({
      booking_ref: "CS-1", check_in: "2026-07-01", check_out: "2026-07-03",
      guests: { email: "g@x.com" },
      rooms: { properties: { name: "P", address: "Via 1" } },
      booking_guests: [{
        id: "bg1", email: "g@x.com", first_name: "John", last_name: "Doe", full_name: "John Doe",
        sex: "M", birth_date: "1985-01-01", birth_place_country: "US", nationality: "US",
        residence_country: "US", doc_type: "passport", doc_number: "X1", doc_issuing_country: "US",
        is_minor: false, created_at: "2026-06-01",
      }],
    }));
    expect(cb.bookingRef).toBe("CS-1");
    expect(cb.checkIn).toBe("2026-07-01");
    expect(cb.nights).toBe(2);
    expect(cb.guests).toHaveLength(1);
    expect(cb.guests[0]).toMatchObject({ firstName: "John", lastName: "Doe", nationality: "US" });
  });
  it("throws when the booking is not found", async () => {
    const a = { from: () => ({ select: () => ({ eq: () => ({ single: () => Promise.resolve({ data: null, error: { message: "x" } }) }) }) }) } as never;
    await expect(loadComplianceBooking("bk1", a)).rejects.toThrow();
  });
});

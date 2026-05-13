import { describe, it, expect, beforeEach, vi } from "vitest";

describe("booking-guest token", () => {
  beforeEach(() => {
    process.env.GUIDE_TOKEN_SECRET = "test-secret-do-not-use-in-prod";
  });

  it("round-trips: a freshly minted token validates against its guest id", async () => {
    const { generateBookingGuestToken, validateBookingGuestToken } = await import("../token");
    const guestId = "9b64a1ba-1e77-4f7e-9d4c-1a1f6f2d8c80";
    const { token } = generateBookingGuestToken(guestId);
    expect(validateBookingGuestToken(guestId, token)).toBe(true);
  });

  it("rejects a token bound to a different guest id", async () => {
    const { generateBookingGuestToken, validateBookingGuestToken } = await import("../token");
    const { token } = generateBookingGuestToken("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa");
    expect(validateBookingGuestToken("bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb", token)).toBe(false);
  });

  it("rejects a malformed token", async () => {
    const { validateBookingGuestToken } = await import("../token");
    const guestId = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
    expect(validateBookingGuestToken(guestId, "not-a-token")).toBe(false);
    expect(validateBookingGuestToken(guestId, "a.b")).toBe(false);
    expect(validateBookingGuestToken(guestId, "a.b.c.d")).toBe(false);
  });

  it("returns an expiry ~14 days out", async () => {
    const { generateBookingGuestToken } = await import("../token");
    const { expiresAt } = generateBookingGuestToken("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa");
    const ms = expiresAt.getTime() - Date.now();
    // Allow 1s slack for test execution
    expect(ms).toBeGreaterThan(14 * 86400 * 1000 - 1000);
    expect(ms).toBeLessThan(14 * 86400 * 1000 + 1000);
  });

  it("rejects a token past the 14-day TTL", async () => {
    vi.useFakeTimers();
    const { generateBookingGuestToken, validateBookingGuestToken } = await import("../token");
    const guestId = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
    const { token } = generateBookingGuestToken(guestId);
    vi.advanceTimersByTime(15 * 24 * 60 * 60 * 1000); // 15 days
    expect(validateBookingGuestToken(guestId, token)).toBe(false);
    vi.useRealTimers();
  });
});

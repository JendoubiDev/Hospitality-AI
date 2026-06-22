import { describe, it, expect } from "vitest";
import { channelMeta } from "../channels";
describe("channelMeta", () => {
  it("maps known channels case/format-insensitively", () => {
    expect(channelMeta("Airbnb").key).toBe("airbnb");
    expect(channelMeta("booking.com").key).toBe("booking");
    expect(channelMeta("VRBO").key).toBe("vrbo");
  });
  it("falls back to direct for unknown/empty", () => {
    expect(channelMeta(null).key).toBe("direct");
    expect(channelMeta("walk-in").key).toBe("direct");
  });
  it("returns an hsl(var(--ota-*)) color", () => {
    expect(channelMeta("Airbnb").color).toContain("var(--ota-airbnb)");
  });
});

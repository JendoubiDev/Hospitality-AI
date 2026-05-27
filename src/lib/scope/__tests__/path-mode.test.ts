import { describe, expect, it } from "vitest";
import { pathMode } from "../path-mode";

describe("pathMode", () => {
  it.each([
    ["/manager/home", "aggregate"],
    ["/manager/rooms", "aggregate"],
    ["/manager/bookings", "aggregate"],
    ["/manager/calendar", "aggregate"],
    ["/manager/inbox", "aggregate"],
    ["/manager/tasks", "aggregate"],
    ["/manager/stats", "aggregate"],
    ["/manager/guests", "aggregate"],
  ])("returns 'aggregate' for %s", (path, expected) => {
    expect(pathMode(path)).toBe(expected);
  });

  it.each([
    ["/manager/settings", "per-property"],
    ["/manager/settings/property", "per-property"],
    ["/manager/settings/branding", "per-property"],
    ["/manager/settings/team", "per-property"],
    ["/manager/settings/billing", "per-property"],
    ["/manager/rooms/abc-uuid", "per-property"],
    ["/manager/bookings/abc-uuid", "per-property"],
    ["/manager/extras", "per-property"],
    ["/manager/extras/some-id", "per-property"],
  ])("returns 'per-property' for %s", (path, expected) => {
    expect(pathMode(path)).toBe(expected);
  });

  it.each([
    ["/manager/login", "hidden"],
    ["/manager/security", "hidden"],
    ["/manager/ai", "hidden"],
  ])("returns 'hidden' for %s", (path, expected) => {
    expect(pathMode(path)).toBe(expected);
  });

  it("returns 'aggregate' for unknown paths (safe default)", () => {
    expect(pathMode("/manager/some-future-page")).toBe("aggregate");
  });

  it("distinguishes /manager/rooms (aggregate) from /manager/rooms/uuid (per-property)", () => {
    expect(pathMode("/manager/rooms")).toBe("aggregate");
    expect(pathMode("/manager/rooms/abc-uuid")).toBe("per-property");
  });
});

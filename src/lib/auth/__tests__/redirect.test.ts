import { describe, it, expect } from "vitest";
import { safeRedirectTarget } from "../redirect";

describe("safeRedirectTarget", () => {
  it("returns the path when it's a same-origin absolute path", () => {
    expect(safeRedirectTarget("/manager/bookings")).toBe("/manager/bookings");
  });

  it("falls back for null / undefined / empty", () => {
    expect(safeRedirectTarget(null)).toBe("/manager/home");
    expect(safeRedirectTarget(undefined)).toBe("/manager/home");
    expect(safeRedirectTarget("")).toBe("/manager/home");
  });

  it("rejects protocol-relative //evil.com", () => {
    expect(safeRedirectTarget("//evil.com/path")).toBe("/manager/home");
  });

  it("rejects absolute URLs with a scheme", () => {
    expect(safeRedirectTarget("https://evil.com/path")).toBe("/manager/home");
    expect(safeRedirectTarget("javascript:alert(1)")).toBe("/manager/home");
  });

  it("rejects paths containing backslashes (Windows-normalize tricks)", () => {
    expect(safeRedirectTarget("/foo\\bar")).toBe("/manager/home");
  });

  it("honors custom fallback", () => {
    expect(safeRedirectTarget(null, "/login")).toBe("/login");
  });
});

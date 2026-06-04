import { describe, it, expect } from "vitest";
import { inferAccessMode, buildAccessWrite } from "../access-codes";

const room = (id: string, code?: string) => ({
  id,
  access_info: code ? { code, instructions: "" } : null,
});

describe("inferAccessMode", () => {
  it("shared when the property has a code", () => {
    expect(inferAccessMode({ code: "1234", instructions: "" }, [room("r1")])).toBe("shared");
  });
  it("per_unit when no property code but a room has one", () => {
    expect(inferAccessMode(null, [room("r1", "1111"), room("r2")])).toBe("per_unit");
  });
  it("shared (empty) when nothing is set", () => {
    expect(inferAccessMode(null, [room("r1"), room("r2")])).toBe("shared");
  });
});

describe("buildAccessWrite", () => {
  const units = [
    { roomId: "r1", code: "1111", instructions: "door A" },
    { roomId: "r2", code: "2222", instructions: "" },
  ];

  it("shared → property set, ALL rooms cleared", () => {
    const w = buildAccessWrite("shared", { code: "9999", instructions: "main" }, units);
    expect(w.propertyAccessInfo).toEqual({ code: "9999", instructions: "main" });
    expect(w.roomUpdates).toEqual([
      { roomId: "r1", accessInfo: null },
      { roomId: "r2", accessInfo: null },
    ]);
  });

  it("per_unit → property null, per-room values", () => {
    const w = buildAccessWrite("per_unit", { code: "", instructions: "" }, units);
    expect(w.propertyAccessInfo).toBeNull();
    expect(w.roomUpdates).toEqual([
      { roomId: "r1", accessInfo: { code: "1111", instructions: "door A" } },
      { roomId: "r2", accessInfo: { code: "2222", instructions: "" } },
    ]);
  });

  it("per_unit empty unit → that room null", () => {
    const w = buildAccessWrite("per_unit", { code: "", instructions: "" }, [
      { roomId: "r1", code: "", instructions: "" },
    ]);
    expect(w.roomUpdates).toEqual([{ roomId: "r1", accessInfo: null }]);
  });

  it("shared with empty input → property null", () => {
    const w = buildAccessWrite("shared", { code: "", instructions: "" }, units);
    expect(w.propertyAccessInfo).toBeNull();
  });
});

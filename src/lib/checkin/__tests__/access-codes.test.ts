import { describe, it, expect } from "vitest";
import { inferAccessMode, buildAccessWrite } from "../access-codes";

const room = (id: string, code?: string, photos: string[] = []) => ({
  id,
  access_info: code || photos.length ? { code: code ?? "", instructions: "", photos } : null,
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
  it("inferAccessMode: per_unit when a room has only photos (no code)", () => {
    expect(inferAccessMode(null, [room("r1", undefined, ["https://x/p.jpg"])])).toBe("per_unit");
  });
});

describe("buildAccessWrite", () => {
  const units = [
    { roomId: "r1", code: "1111", instructions: "door A", photos: [] },
    { roomId: "r2", code: "2222", instructions: "", photos: [] },
  ];

  it("shared → property set, ALL rooms cleared", () => {
    const w = buildAccessWrite("shared", { code: "9999", instructions: "main", photos: [] }, units);
    expect(w.propertyAccessInfo).toEqual({ code: "9999", instructions: "main", photos: [] });
    expect(w.roomUpdates).toEqual([
      { roomId: "r1", accessInfo: null },
      { roomId: "r2", accessInfo: null },
    ]);
  });

  it("per_unit → property null, per-room values", () => {
    const w = buildAccessWrite("per_unit", { code: "", instructions: "", photos: [] }, units);
    expect(w.propertyAccessInfo).toBeNull();
    expect(w.roomUpdates).toEqual([
      { roomId: "r1", accessInfo: { code: "1111", instructions: "door A", photos: [] } },
      { roomId: "r2", accessInfo: { code: "2222", instructions: "", photos: [] } },
    ]);
  });

  it("per_unit empty unit → that room null", () => {
    const w = buildAccessWrite("per_unit", { code: "", instructions: "", photos: [] }, [
      { roomId: "r1", code: "", instructions: "", photos: [] },
    ]);
    expect(w.roomUpdates).toEqual([{ roomId: "r1", accessInfo: null }]);
  });

  it("shared with empty input → property null", () => {
    const w = buildAccessWrite("shared", { code: "", instructions: "", photos: [] }, units);
    expect(w.propertyAccessInfo).toBeNull();
  });

  it("buildAccessWrite per_unit keeps a room's photos even with empty code", () => {
    const w = buildAccessWrite("per_unit", { code: "", instructions: "", photos: [] }, [
      { roomId: "r1", code: "", instructions: "", photos: ["https://x/p.jpg"] },
    ]);
    expect(w.roomUpdates[0].accessInfo).toEqual({ code: "", instructions: "", photos: ["https://x/p.jpg"] });
  });

  it("buildAccessWrite shared writes property photos + clears rooms", () => {
    const w = buildAccessWrite("shared", { code: "", instructions: "", photos: ["https://x/a.jpg"] }, [
      { roomId: "r1", code: "", instructions: "", photos: [] },
    ]);
    expect(w.propertyAccessInfo).toEqual({ code: "", instructions: "", photos: ["https://x/a.jpg"] });
    expect(w.roomUpdates).toEqual([{ roomId: "r1", accessInfo: null }]);
  });

  it("buildAccessWrite entry is null only when code+instructions+photos all empty", () => {
    const w = buildAccessWrite("per_unit", { code: "", instructions: "", photos: [] }, [
      { roomId: "r1", code: "", instructions: "", photos: [] },
    ]);
    expect(w.roomUpdates[0].accessInfo).toBeNull();
  });
});

import { describe, expect, it } from "vitest";
import { propertyColor, propertyLabel, PROPERTY_PALETTE } from "../property-color";

describe("propertyColor", () => {
  it("returns deterministic color for the same id", () => {
    const a = propertyColor("550e8400-e29b-41d4-a716-446655440000");
    const b = propertyColor("550e8400-e29b-41d4-a716-446655440000");
    expect(a).toBe(b);
  });

  it("returns a color from the palette", () => {
    const color = propertyColor("abc-123");
    expect(PROPERTY_PALETTE).toContainEqual(color);
  });

  it("distributes across the palette for varied ids", () => {
    const ids = Array.from({ length: 100 }, (_, i) => `uuid-${i}-prefix`);
    const colors = new Set(ids.map(propertyColor).map((c) => c.bg));
    expect(colors.size).toBeGreaterThanOrEqual(4);
  });

  it("returns a fallback color when id is empty", () => {
    const color = propertyColor("");
    expect(PROPERTY_PALETTE).toContainEqual(color);
  });
});

describe("propertyLabel", () => {
  it("returns first word uppercase", () => {
    expect(propertyLabel("Casa Galati")).toBe("GALATI");
  });

  it("handles two-word names (returns second word)", () => {
    expect(propertyLabel("Casa Toscana")).toBe("TOSCANA");
  });

  it("caps at 12 chars", () => {
    expect(propertyLabel("Verylongpropertyname Toscana")).toBe("TOSCANA");
    expect(propertyLabel("Verylongnamenoseparator")).toBe("VERYLONGNAME");
  });

  it("returns id prefix when name empty", () => {
    expect(propertyLabel("", "abc123-uuid-rest")).toBe("ABC123");
  });

  it("returns 'PROP' fallback when both name and id empty", () => {
    expect(propertyLabel("")).toBe("PROP");
  });

  it("handles ampersand and special chars", () => {
    expect(propertyLabel("B&B del Mare")).toBe("MARE");
  });
});

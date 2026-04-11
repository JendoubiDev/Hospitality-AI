import { describe, it, expect } from "vitest";
import { AMENITIES, getAmenityIcon } from "../amenities";

describe("AMENITIES", () => {
  it("has 16 amenities", () => {
    expect(AMENITIES).toHaveLength(16);
  });

  it("each amenity has a name and icon", () => {
    for (const amenity of AMENITIES) {
      expect(amenity.name).toBeTruthy();
      expect(amenity.icon).toBeTruthy();
    }
  });

  it("has no duplicate names", () => {
    const names = AMENITIES.map((a) => a.name);
    expect(new Set(names).size).toBe(names.length);
  });
});

describe("getAmenityIcon", () => {
  it("returns icon for known amenity", () => {
    const icon = getAmenityIcon("Wi-Fi");
    expect(icon).toBeTruthy();
  });

  it("returns null for unknown amenity", () => {
    const icon = getAmenityIcon("Swimming Pool");
    expect(icon).toBeNull();
  });

  it("is case-sensitive", () => {
    const icon = getAmenityIcon("wi-fi");
    expect(icon).toBeNull();
  });
});

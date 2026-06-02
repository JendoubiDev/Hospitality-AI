import { describe, it, expect, vi } from "vitest";

vi.mock("@/lib/ai/provider-manager", () => ({
  aiProviderManager: {
    generateText: vi.fn().mockResolvedValue({ text: "[]" }),
  },
}));

import { parseSuggestions } from "../ai-rate-suggestions";

describe("parseSuggestions", () => {
  it("parses a valid JSON array from AI response", () => {
    const raw = JSON.stringify([
      { name: "Summer", start_date: "2026-06-15", end_date: "2026-09-15", nightly_price: 150, weekend_price: 180, recurring_yearly: true },
    ]);
    const result = parseSuggestions(raw);
    expect(result).toHaveLength(1);
    expect(result[0].name).toBe("Summer");
    expect(result[0].nightly_price).toBe(150);
    expect(result[0].weekend_price).toBe(180);
    expect(result[0].recurring_yearly).toBe(true);
  });

  it("strips markdown code fences Claude sometimes adds", () => {
    const raw = "```json\n" + JSON.stringify([
      { name: "Low Season", start_date: "2026-11-01", end_date: "2026-03-31", nightly_price: 90, weekend_price: null, recurring_yearly: true },
    ]) + "\n```";
    const result = parseSuggestions(raw);
    expect(result).toHaveLength(1);
    expect(result[0].name).toBe("Low Season");
  });

  it("returns empty array for invalid JSON", () => {
    expect(parseSuggestions("not json at all")).toEqual([]);
    expect(parseSuggestions("{}")).toEqual([]); // object, not array
    expect(parseSuggestions("")).toEqual([]);
  });

  it("clamps nightly_price to non-negative", () => {
    const raw = JSON.stringify([
      { name: "Bad", start_date: "2026-01-01", end_date: "2026-01-31", nightly_price: -50, recurring_yearly: false },
    ]);
    const result = parseSuggestions(raw);
    expect(result[0].nightly_price).toBe(0);
  });

  it("filters out entries with invalid date formats", () => {
    const raw = JSON.stringify([
      { name: "Good", start_date: "2026-06-01", end_date: "2026-08-31", nightly_price: 120, recurring_yearly: true },
      { name: "Bad", start_date: "not-a-date", end_date: "2026-08-31", nightly_price: 100, recurring_yearly: false },
    ]);
    const result = parseSuggestions(raw);
    expect(result).toHaveLength(1);
    expect(result[0].name).toBe("Good");
  });

  it("handles null weekend_price correctly", () => {
    const raw = JSON.stringify([
      { name: "Low", start_date: "2026-11-01", end_date: "2026-03-31", nightly_price: 80, weekend_price: null, recurring_yearly: true },
    ]);
    const result = parseSuggestions(raw);
    expect(result[0].weekend_price).toBeNull();
  });
});

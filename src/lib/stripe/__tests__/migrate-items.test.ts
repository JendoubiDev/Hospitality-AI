import { describe, expect, it } from "vitest";
import { buildMigrationItems } from "../migrate-items";

describe("buildMigrationItems", () => {
  it("deletes existing items and adds the per-unit line items", () => {
    const existing = [{ id: "si_flat" }];
    const perUnit = [
      { price: "price_base", quantity: 1 },
      { price: "price_unit", quantity: 3 },
    ];
    expect(buildMigrationItems(existing, perUnit)).toEqual([
      { id: "si_flat", deleted: true },
      { price: "price_base", quantity: 1 },
      { price: "price_unit", quantity: 3 },
    ]);
  });
});

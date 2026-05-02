import { describe, it, expect } from "vitest";
import { calculateRoomTotal, calculateRoomTotalAmount } from "../booking-total";

describe("calculateRoomTotal — backward compat (legacy rooms)", () => {
  // Existing rooms have all four pricing-tier columns NULL. The
  // formula must collapse to plain price × nights regardless of
  // adults / children counts.
  const legacyRoom = { price: 90 };

  it("legacy room with NULL pricing fields → flat price × nights", () => {
    const r = calculateRoomTotal(legacyRoom, { adults: 2, children: 0 }, 3);
    expect(r.total).toBe(270);
    expect(r.extra_adults_total).toBe(0);
    expect(r.paying_children_total).toBe(0);
  });

  it("legacy room ignores party size entirely", () => {
    const r = calculateRoomTotal(legacyRoom, { adults: 5, children: 3 }, 1);
    expect(r.total).toBe(90); // never goes above price × nights
    expect(r.extra_adults).toBe(0);
    expect(r.paying_children).toBe(0);
  });
});

describe("calculateRoomTotal — Nadia case (Bergamo apartment)", () => {
  const nadiaRoom = {
    price: 90,
    base_guests: 2,
    extra_adult_fee: 25,
    child_fee: 15,
    child_free_under_age: 3,
  };

  it("2A + 0C, 1 night = €90 (base only)", () => {
    const r = calculateRoomTotal(nadiaRoom, { adults: 2, children: 0 }, 1);
    expect(r.total).toBe(90);
    expect(r.extra_adults).toBe(0);
    expect(r.paying_children).toBe(0);
    expect(r.free_children).toBe(0);
  });

  it("2A + 1 child age 3, 1 night = €105 (base + paying child)", () => {
    const r = calculateRoomTotal(
      nadiaRoom,
      { adults: 2, children: 1, children_under_age_count: 0 },
      1
    );
    expect(r.total).toBe(105); // 90 + 15
    expect(r.paying_children).toBe(1);
    expect(r.paying_children_total).toBe(15);
    expect(r.free_children).toBe(0);
  });

  it("2A + 1 child under 3 (free), 1 night = €90", () => {
    const r = calculateRoomTotal(
      nadiaRoom,
      { adults: 2, children: 1, children_under_age_count: 1 },
      1
    );
    expect(r.total).toBe(90);
    expect(r.paying_children).toBe(0);
    expect(r.free_children).toBe(1);
  });

  it("3A + 0C, 1 night = €115 (base + 1 extra adult)", () => {
    const r = calculateRoomTotal(nadiaRoom, { adults: 3, children: 0 }, 1);
    expect(r.total).toBe(115);
    expect(r.extra_adults).toBe(1);
    expect(r.extra_adults_total).toBe(25);
  });

  it("3A + 2 children (1 under 3 free, 1 paying), 2 nights = €260", () => {
    const r = calculateRoomTotal(
      nadiaRoom,
      { adults: 3, children: 2, children_under_age_count: 1 },
      2
    );
    // base 90 × 2 = 180
    // extra adult 25 × 2 = 50
    // paying child 15 × 2 = 30
    // total = 260
    expect(r.total).toBe(260);
    expect(r.base).toBe(180);
    expect(r.extra_adults).toBe(1);
    expect(r.paying_children).toBe(1);
    expect(r.free_children).toBe(1);
  });
});

describe("calculateRoomTotal — defensive clamping", () => {
  const r = { price: 100, base_guests: 2, extra_adult_fee: 20, child_fee: 10 };

  it("free-children count > children clamps to children", () => {
    const out = calculateRoomTotal(
      r,
      { adults: 2, children: 1, children_under_age_count: 5 },
      1
    );
    expect(out.free_children).toBe(1);
    expect(out.paying_children).toBe(0);
  });

  it("negative children_under_age_count clamps to 0", () => {
    const out = calculateRoomTotal(
      r,
      { adults: 2, children: 2, children_under_age_count: -3 },
      1
    );
    expect(out.free_children).toBe(0);
    expect(out.paying_children).toBe(2);
  });

  it("adults below base_guests = no extra-adult surcharge", () => {
    const out = calculateRoomTotal(r, { adults: 1, children: 0 }, 1);
    expect(out.extra_adults).toBe(0);
    expect(out.total).toBe(100);
  });
});

describe("calculateRoomTotal — partial opt-in (only extra_adult_fee set)", () => {
  it("base_guests=2 + extra_adult_fee=15, child_fee NULL → children free", () => {
    const r = calculateRoomTotal(
      { price: 80, base_guests: 2, extra_adult_fee: 15 },
      { adults: 3, children: 2 },
      1
    );
    expect(r.total).toBe(95); // 80 + 15 (1 extra adult), children free
    expect(r.paying_children).toBe(0); // child_fee is null/0
  });

  it("only child_fee set, base_guests NULL → no adult surcharge ever", () => {
    const r = calculateRoomTotal(
      { price: 80, child_fee: 10 },
      { adults: 5, children: 1 },
      1
    );
    // adults can't trigger surcharge because base_guests is null (Infinity)
    expect(r.extra_adults).toBe(0);
    // BUT children still pay because child_fee is set
    expect(r.paying_children).toBe(1);
    expect(r.total).toBe(90);
  });
});

describe("calculateRoomTotal — FP drift safety", () => {
  it("rounds to 2 decimals (no floating-point accumulation)", () => {
    const r = calculateRoomTotal(
      { price: 33.33, base_guests: 2, extra_adult_fee: 11.11, child_fee: 7.77 },
      { adults: 3, children: 2, children_under_age_count: 0 },
      3
    );
    // 33.33×3 + 11.11×3 + 7.77×2×3 = 99.99 + 33.33 + 46.62 = 179.94
    expect(r.total).toBe(179.94);
  });
});

describe("calculateRoomTotalAmount — sugar", () => {
  it("returns just the total number", () => {
    const total = calculateRoomTotalAmount(
      { price: 100, base_guests: 2, extra_adult_fee: 20 },
      { adults: 3, children: 0 },
      1
    );
    expect(total).toBe(120);
  });
});

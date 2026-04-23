import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { calculateApplicationFee, getApplicationFeeBps } from "../fees";

describe("calculateApplicationFee", () => {
  it("returns 0 when fee is 0 bps", () => {
    expect(calculateApplicationFee(10000, 0)).toBe(0);
  });

  it("returns 0 when total is 0", () => {
    expect(calculateApplicationFee(0, 100)).toBe(0);
  });

  it("computes 1% of €100 as 100 cents", () => {
    expect(calculateApplicationFee(10000, 100)).toBe(100);
  });

  it("computes 2.5% of €10 as 25 cents", () => {
    expect(calculateApplicationFee(1000, 250)).toBe(25);
  });

  it("floors non-integer fees to avoid over-charging", () => {
    // €1.23 @ 100 bps = 1.23 cents → floored to 1
    expect(calculateApplicationFee(123, 100)).toBe(1);
  });

  it("handles large totals without overflow", () => {
    // €10,000 @ 100 bps = 10000 cents
    expect(calculateApplicationFee(1_000_000, 100)).toBe(10_000);
  });

  it("clamps negative totals to 0", () => {
    expect(calculateApplicationFee(-100, 100)).toBe(0);
  });
});

describe("getApplicationFeeBps", () => {
  const savedEnv = process.env.STRIPE_APPLICATION_FEE_BPS;

  beforeEach(() => {
    delete process.env.STRIPE_APPLICATION_FEE_BPS;
  });

  afterEach(() => {
    if (savedEnv === undefined) delete process.env.STRIPE_APPLICATION_FEE_BPS;
    else process.env.STRIPE_APPLICATION_FEE_BPS = savedEnv;
  });

  it("returns 0 when env is unset (launch default)", () => {
    expect(getApplicationFeeBps()).toBe(0);
  });

  it("returns env value when set to a valid integer", () => {
    process.env.STRIPE_APPLICATION_FEE_BPS = "250";
    expect(getApplicationFeeBps()).toBe(250);
  });

  it("falls back to default when env is non-numeric", () => {
    process.env.STRIPE_APPLICATION_FEE_BPS = "nope";
    expect(getApplicationFeeBps()).toBe(0);
  });

  it("falls back to default when env is negative", () => {
    process.env.STRIPE_APPLICATION_FEE_BPS = "-50";
    expect(getApplicationFeeBps()).toBe(0);
  });

  it("falls back to default when env exceeds 100% (10000 bps)", () => {
    process.env.STRIPE_APPLICATION_FEE_BPS = "20000";
    expect(getApplicationFeeBps()).toBe(0);
  });

  it("accepts the 10000 bps boundary (exactly 100%)", () => {
    process.env.STRIPE_APPLICATION_FEE_BPS = "10000";
    expect(getApplicationFeeBps()).toBe(10_000);
  });

  it("floors fractional bps values", () => {
    process.env.STRIPE_APPLICATION_FEE_BPS = "150.8";
    expect(getApplicationFeeBps()).toBe(150);
  });
});

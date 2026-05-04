import { describe, expect, it } from "vitest";
import { resolveBookingGateState } from "../BookingWidget";

const BASE = {
  loading: false,
  demoMode: false,
  propertyLoadFailed: false,
  stripeChargesEnabled: false,
  allowPayAtProperty: false,
  allowBankTransfer: false,
};

describe("BookingWidget payment gate", () => {
  it("allows a valid property when Stripe charges are enabled", () => {
    expect(resolveBookingGateState({ ...BASE, stripeChargesEnabled: true })).toBe("ready");
  });

  it("allows a valid property when pay-at-property is enabled", () => {
    expect(resolveBookingGateState({ ...BASE, allowPayAtProperty: true })).toBe("ready");
  });

  it("allows a valid property when bank transfer is enabled", () => {
    expect(resolveBookingGateState({ ...BASE, allowBankTransfer: true })).toBe("ready");
  });

  it("shows not-accepting only for a valid property with no payment channel", () => {
    expect(resolveBookingGateState(BASE)).toBe("not_accepting");
  });

  it("shows the unavailable-link state when property loading fails", () => {
    expect(resolveBookingGateState({ ...BASE, propertyLoadFailed: true })).toBe("unavailable");
  });

  it("lets demo widgets bypass payment-channel gating", () => {
    expect(resolveBookingGateState({ ...BASE, demoMode: true, propertyLoadFailed: true })).toBe("ready");
  });
});

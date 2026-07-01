import { describe, it, expect, beforeEach } from "vitest";
import { useBookingStore } from "../store";

// next()/back() skip conditionally-hidden steps. This covers the extras step,
// which must be skipped when the property has no active extras (otherwise the
// guest lands on an empty "Extra" step). arrival-time defaults to skipped
// (hasLateCheckinTiers=false), so with no extras rooms↔guest-info are adjacent.
describe("booking store — conditional step skipping", () => {
  beforeEach(() => {
    useBookingStore.setState({
      step: "rooms",
      hasExtras: true,
      hasLateCheckinTiers: false,
    });
  });

  it("next() stops on extras when the property has extras", () => {
    useBookingStore.setState({ step: "rooms", hasExtras: true });
    useBookingStore.getState().next();
    expect(useBookingStore.getState().step).toBe("extras");
  });

  it("next() skips the empty extras step when there are no extras", () => {
    useBookingStore.setState({ step: "rooms", hasExtras: false });
    useBookingStore.getState().next();
    expect(useBookingStore.getState().step).toBe("guest-info");
  });

  it("back() skips the empty extras step when there are no extras", () => {
    useBookingStore.setState({ step: "guest-info", hasExtras: false });
    useBookingStore.getState().back();
    expect(useBookingStore.getState().step).toBe("rooms");
  });
});

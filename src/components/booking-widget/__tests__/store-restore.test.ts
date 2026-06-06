import { describe, it, expect, beforeEach, vi, afterAll } from "vitest";
import { useBookingStore } from "../store";

const STORAGE_KEY = "booking-widget-state";

// The test environment's localStorage shim is partial (no .clear) — stub a
// full in-memory implementation so restore()'s get/set/remove all work.
const memoryStorage = (() => {
  let store: Record<string, string> = {};
  return {
    getItem: (k: string) => (k in store ? store[k] : null),
    setItem: (k: string, v: string) => {
      store[k] = String(v);
    },
    removeItem: (k: string) => {
      delete store[k];
    },
    clear: () => {
      store = {};
    },
    key: (i: number) => Object.keys(store)[i] ?? null,
    get length() {
      return Object.keys(store).length;
    },
  };
})();
vi.stubGlobal("localStorage", memoryStorage);
afterAll(() => vi.unstubAllGlobals());

function seedStorage(overrides: Record<string, unknown> = {}) {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      step: "review",
      checkIn: "2026-06-18T00:00:00.000Z",
      checkOut: "2026-06-19T00:00:00.000Z",
      selectedRoomId: "room-1",
      selectedExtraIds: ["extra-1"],
      guestInfo: { name: "Mario Test", email: "mario@example.com", phone: "+39 333 1234567" },
      paymentMethod: null,
      savedAt: Date.now(),
      ...overrides,
    }),
  );
}

beforeEach(() => {
  localStorage.clear();
  useBookingStore.setState({
    step: "dates",
    checkIn: null,
    checkOut: null,
    selectedRoom: null,
    selectedRooms: [],
  });
});

describe("store restore — room is never reconstructable", () => {
  it("caps a persisted late step at 'rooms' (review with no room = dead pay button)", () => {
    seedStorage({ step: "review" });
    const restored = useBookingStore.getState().restore();
    expect(restored).toBe(true);
    const s = useBookingStore.getState();
    expect(s.step).toBe("rooms");
    expect(s.selectedRooms).toEqual([]);
    // Dates and guest info survive so re-picking the room is one tap.
    expect(s.checkIn).not.toBeNull();
    expect(s.guestInfo.email).toBe("mario@example.com");
  });

  it("keeps 'dates' when that's where the guest left off", () => {
    seedStorage({ step: "dates" });
    useBookingStore.getState().restore();
    expect(useBookingStore.getState().step).toBe("dates");
  });

  it("falls back to 'dates' when no check-in was persisted", () => {
    seedStorage({ step: "guest-info", checkIn: null, checkOut: null });
    useBookingStore.getState().restore();
    expect(useBookingStore.getState().step).toBe("dates");
  });

  it("expires state older than 30 minutes", () => {
    seedStorage({ savedAt: Date.now() - 31 * 60 * 1000 });
    const restored = useBookingStore.getState().restore();
    expect(restored).toBe(false);
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });
});

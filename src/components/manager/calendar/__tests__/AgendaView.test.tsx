import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi, beforeAll } from "vitest";
import { AgendaView, dayTag } from "../AgendaView";

// jsdom doesn't implement window.matchMedia — stub it so any DS child mounts cleanly.
beforeAll(() => {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
});

describe("dayTag", () => {
  it("arrival on check-in day", () =>
    expect(dayTag("2026-07-01", "2026-07-01", "2026-07-03")).toBe("arrival"));
  it("departure on check-out day", () =>
    expect(dayTag("2026-07-03", "2026-07-01", "2026-07-03")).toBe("departure"));
  it("stay in between", () =>
    expect(dayTag("2026-07-02", "2026-07-01", "2026-07-03")).toBe("stay"));
});

describe("AgendaView", () => {
  // Shapes match the real Booking/Room types in src/app/manager/calendar/page.tsx
  const rooms = [
    { id: "r1", name: "Camera Rosa", emoji: "🌹", photos: [], price: 90 },
  ];
  const bookings = [
    {
      id: "b1",
      room_id: "r1",
      check_in: "2026-07-01",
      check_out: "2026-07-03",
      status: "confirmed",
      guests: { name: "Mario Rossi" },
    },
  ];
  // Three consecutive days the booking spans (half-open [check_in, check_out)).
  const days = [
    new Date("2026-07-01T00:00:00"),
    new Date("2026-07-02T00:00:00"),
    new Date("2026-07-03T00:00:00"),
  ];

  it("renders guest name and at least one tag label", () => {
    render(
      <AgendaView
        days={days}
        bookings={bookings}
        rooms={rooms}
        onOpenBooking={() => {}}
        locale="en"
      />
    );
    expect(screen.getAllByText("Mario Rossi").length).toBeGreaterThan(0);
    // Arrival tag appears on the 2026-07-01 section.
    expect(screen.getAllByText("Arrival").length).toBeGreaterThan(0);
  });

  it("fires onOpenBooking with the booking when a card is tapped", () => {
    const onOpenBooking = vi.fn();
    render(
      <AgendaView
        days={days}
        bookings={bookings}
        rooms={rooms}
        onOpenBooking={onOpenBooking}
        locale="en"
      />
    );
    fireEvent.click(screen.getAllByText("Mario Rossi")[0]);
    expect(onOpenBooking).toHaveBeenCalledWith(bookings[0]);
  });

  it("renders the empty state when no day has bookings", () => {
    render(
      <AgendaView
        days={days}
        bookings={[]}
        rooms={rooms}
        onOpenBooking={() => {}}
        locale="en"
      />
    );
    expect(screen.getByText("No bookings this week")).toBeInTheDocument();
  });
});
